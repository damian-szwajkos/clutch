import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import ClutchNative, { type NativePermissions, type PermissionKey } from 'clutch-native';
import { t } from '@/content/texts';
import { blockListApps } from '@/db/repo';
import { DEFAULT_BLOCK_LIST_ID } from '@/db/schema';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

type StepKey = keyof typeof t.setup.steps;
type Step = { key: StepKey; done: boolean; act: () => void | Promise<void> };

/** One step per permission, in plain words, with a check mark once it is granted. Then the apps to block. */
export default function Setup() {
  const styles = useStyles();
  const { completeSetup, setupDone } = useClutch();
  const [perms, setPerms] = useState<NativePermissions | null>(null);
  const [appCount, setAppCount] = useState(0);

  const reload = useCallback(async () => {
    setPerms(await ClutchNative.getPermissions());
    setAppCount(
      Platform.OS === 'ios'
        ? ClutchNative.pickedCount(DEFAULT_BLOCK_LIST_ID)
        : (await blockListApps(DEFAULT_BLOCK_LIST_ID)).length,
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  // Coming back from Android settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void reload());
    return () => sub.remove();
  }, [reload]);

  if (!perms) return <Screen />;

  const open = (which: PermissionKey) => () => ClutchNative.openPermissionSettings(which);
  const request = (which: 'notifications' | 'screenTime') => async () => {
    const ok = await ClutchNative.requestPermission(which);
    if (!ok) ClutchNative.openPermissionSettings(which);
    await reload();
  };
  const pickApps = () => router.push({ pathname: '/block-list', params: { listId: DEFAULT_BLOCK_LIST_ID } });

  const steps: Step[] =
    ClutchNative.isFreeBuild()
      ? [{ key: 'notifications', done: perms.notifications, act: request('notifications') }]
      : Platform.OS === 'ios'
      ? [
          { key: 'screenTime', done: perms.screenTime, act: request('screenTime') },
          { key: 'notifications', done: perms.notifications, act: request('notifications') },
          { key: 'apps', done: appCount > 0, act: pickApps },
        ]
      : [
          { key: 'nfc', done: perms.nfcOn, act: open('nfc') },
          ...(perms.tagLaunch ? [] : [{ key: 'tagLaunch' as const, done: false, act: open('tagLaunch') }]),
          { key: 'notifications', done: perms.notifications, act: request('notifications') },
          { key: 'usageAccess', done: perms.usageAccess, act: open('usageAccess') },
          { key: 'overlay', done: perms.overlay, act: open('overlay') },
          { key: 'apps', done: appCount > 0, act: pickApps },
        ];

  const allDone = steps.every((s) => s.done);

  return (
    <Screen scroll scan={setupDone}>
      <T variant="title" accessibilityRole="header">
        {t.setup.title}
      </T>
      <T>{t.setup.intro}</T>
      {steps.map((s, i) => (
        <Tile key={s.key}>
          <View style={styles.row}>
            <View style={[styles.check, s.done && styles.checkDone]} accessibilityLabel={s.done ? 'done' : 'to do'}>
              <T variant="heading" style={s.done && styles.onTeal}>{s.done ? '\u2713' : String(i + 1)}</T>
            </View>
            <View style={styles.flex}>
              <T variant="textBold">{t.setup.steps[s.key].title}</T>
              <T variant="small">{t.setup.steps[s.key].body}</T>
            </View>
          </View>
          {!s.done || s.key === 'apps' ? (
            <Button
              small
              variant={s.done ? 'light' : 'primary'}
              label={s.key === 'apps' ? t.blockList.title : t.setup.allow}
              onPress={s.act}
            />
          ) : null}
        </Tile>
      ))}
      <T variant="small">{ClutchNative.isFreeBuild() ? t.freeBuild.setup : t.setup.awake}</T>
      <Button label={t.setup.finish} onPress={completeSetup} disabled={!allDone} />
      {!allDone ? <Button small variant="quiet" label={t.setup.later} onPress={completeSetup} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', gap: space.m, alignItems: 'center' },
  check: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  checkDone: { backgroundColor: colors.tealTile },
  onTeal: { color: colors.white },
}));
