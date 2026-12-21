import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { KIND_IDS } from '@/content/dragons';
import { t } from '@/content/texts';
import { exportBackup, restoreBackup } from '@/db/backup';
import { getSetting, setSetting } from '@/db/repo';
import { BACKUP_MIME_TYPE, backupFileName, parseBackup, serializeBackup, type Backup } from '@/domain/backup';
import { useClutch } from '@/state/ClutchProvider';
import { colors } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/Text';

const platform = Platform.OS === 'ios' ? 'ios' : 'android';
const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

/**
 * Save everything to a file the user keeps, and merge such a file back in.
 * No account and no server: the file only goes where the user sends it.
 */
export default function BackupScreen() {
  const { refresh, say } = useClutch();
  const [lastAt, setLastAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getSetting('last_backup_at').then((v) => setLastAt(v ? Number(v) : null));
  }, []);

  const save = useCallback(async () => {
    if (!(await Sharing.isAvailableAsync())) return say(t.backup.shareUnavailable);
    setBusy(true);
    const file = new File(Paths.cache, backupFileName(Date.now()));
    try {
      const backup = await exportBackup(platform);
      if (file.exists) file.delete();
      await file.write(serializeBackup(backup));
      await Sharing.shareAsync(file.uri, {
        mimeType: BACKUP_MIME_TYPE,
        UTI: 'public.json',
        dialogTitle: t.backup.save,
      });
      // The share sheet can't say where the file went, so "saved" means "offered".
      await setSetting('last_backup_at', String(backup.exportedAt));
      setLastAt(backup.exportedAt);
      say(t.backup.saved);
    } catch {
      say(t.backup.errors.write);
    } finally {
      setBusy(false);
    }
  }, [say]);

  const apply = useCallback(
    async (backup: Backup) => {
      setBusy(true);
      try {
        const summary = await restoreBackup(backup, platform);
        await refresh();
        say(t.backup.done(summary));
        if (backup.platform !== platform && backup.blockLists.some((l) => l.apps.length)) {
          Alert.alert(t.backup.title, t.backup.otherPhone);
        }
      } catch {
        say(t.backup.errors.invalid);
      } finally {
        setBusy(false);
      }
    },
    [refresh, say],
  );

  const restore = useCallback(async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: [BACKUP_MIME_TYPE, 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets[0]) return;
    let text: string;
    try {
      text = await new File(picked.assets[0].uri).text();
    } catch {
      return say(t.backup.errors.read);
    }
    const parsed = parseBackup(text, KIND_IDS);
    if (!parsed.ok) return say(t.backup.errors[parsed.reason]);
    const b = parsed.backup;
    Alert.alert(t.backup.confirmTitle, t.backup.confirmBody(b.dragons.length, b.sessions.length, fmtDate(b.exportedAt)), [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.backup.confirm, onPress: () => void apply(b) },
    ]);
  }, [apply, say]);

  return (
    <Screen scroll>
      <T variant="pixel44" accessibilityRole="header">
        {t.backup.title}
      </T>
      <T>{t.backup.intro}</T>
      <PixelBox background={colors.white} style={{ padding: 16, gap: 12 }}>
        <T variant="small">{lastAt ? t.backup.last(fmtDate(lastAt)) : t.backup.never}</T>
        <T>{t.backup.saveBody}</T>
        <PixelButton label={t.backup.save} onPress={save} disabled={busy} />
      </PixelBox>
      <PixelBox background={colors.white} style={{ padding: 16, gap: 12 }}>
        <T>{t.backup.restoreBody}</T>
        {platform === 'ios' && <T variant="small">{t.backup.iosApps}</T>}
        <PixelButton variant="lcd" label={t.backup.restore} onPress={restore} disabled={busy} />
      </PixelBox>
    </Screen>
  );
}
