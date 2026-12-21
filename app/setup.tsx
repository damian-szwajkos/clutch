import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import ClutchNative, { type NativePermissions, type PermissionKey } from 'clutch-native';
import { t } from '@/content/texts';
import { blockListApps } from '@/db/repo';
import { DEFAULT_BLOCK_LIST_ID } from '@/db/schema';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/Text';

type StepKey = keyof typeof t.setup.steps;
type Step = { key: StepKey; done: boolean; act: () => void | Promise<void> };

/** One step per permission, in plain words, with a check mark once it is granted. Then the apps to block. */
export default function Setup() {
  const { completeSetup } = useClutch();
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
    Platform.OS === 'ios'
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
    <Screen scroll>
      <T variant="pixel44" accessibilityRole="header">
        {t.setup.title}
      </T>
      <T>{t.setup.intro}</T>
      {steps.map((s, i) => (
        <PixelBox key={s.key} background={s.done ? colors.white : colors.white} style={styles.step}>
          <View style={styles.row}>
            <View style={[styles.check, s.done && styles.checkDone]} accessibilityLabel={s.done ? 'done' : 'to do'}>
              <T variant="pixel29">{s.done ? '\u2713' : String(i + 1)}</T>
            </View>
            <View style={styles.flex}>
              <T variant="textBold">{t.setup.steps[s.key].title}</T>
              <T variant="small">{t.setup.steps[s.key].body}</T>
            </View>
          </View>
          {!s.done || s.key === 'apps' ? (
            <PixelButton
              small
              variant={s.done ? 'quiet' : 'primary'}
              label={s.key === 'apps' ? t.blockList.title : t.setup.allow}
              onPress={s.act}
            />
          ) : null}
        </PixelBox>
      ))}
      <T variant="small">{t.setup.awake}</T>
      <PixelButton label={t.setup.finish} onPress={completeSetup} disabled={!allDone} />
      {!allDone ? <PixelButton small variant="quiet" label={t.setup.later} onPress={completeSetup} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  step: { padding: space.m, gap: space.s },
  row: { flexDirection: 'row', gap: space.m, alignItems: 'center' },
  check: { width: 40, height: 40, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  checkDone: { backgroundColor: colors.yellow },
});
