import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Image, Modal, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ClutchNative, { type ActiveSession } from 'clutch-native';
import { sprite, spriteNames } from '@/content/artPack';
import { lookSprite, stageOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { xpForSession } from '@/domain/progress';
import { focusBlocks } from '@/domain/rules';
import { canConfirmEnd, canPause, focusLeftMs, isPaused } from '@/domain/session';
import { nextTestSpeed } from '@/domain/devtools';
import { setTestSpeed, useTestSpeed } from '@/session/dev';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { ProgressBlocks } from '@/ui/ProgressBlocks';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

const pad = (n: number) => String(n).padStart(2, '0');

/** A quiet night: dark sky, pale text and the dragon, nothing else. */
export default function Focus() {
  const { tap, dragons, dispatch, sync, scan } = useClutch();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const speed = useTestSpeed();
  const [now, setNow] = useState(Date.now());
  const [session, setSession] = useState<ActiveSession | null>(() => ClutchNative.getActiveSession());
  const [blockingOff, setBlockingOff] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  // Re-check the native session and the blocker every few seconds.
  useEffect(() => {
    const check = () => {
      setSession(ClutchNative.getActiveSession());
      sync();
      ClutchNative.getPermissions()
        .then((p) => setBlockingOff(p.platform === 'android' ? !(p.usageAccess && p.overlay) : !p.screenTime))
        .catch(() => {});
    };
    check();
    const id = setInterval(check, 5_000);
    return () => clearInterval(id);
  }, [sync]);

  // Back does nothing during a session: the egg ends it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  if (tap.kind !== 'running' && !session) return <Redirect href="/" />;
  const dragonId = session?.dragonId ?? (tap.kind === 'running' ? tap.dragonId : null);
  const dragon = dragons.find((d) => d.id === dragonId);
  if (!dragon || !session) return <View style={styles.fill} />;

  // The tap state is synced more often than `session` when the test speed is on.
  const endsAt = tap.kind === 'running' ? tap.endsAt : session.endsAt;
  const paused = isPaused(tap, now);
  const pausedUntil = tap.kind === 'running' ? tap.pausedUntil : null;
  const left = focusLeftMs({ endsAt, pausedUntil }, now);
  const elapsed = Math.max(0, session.plannedMinutes * 60_000 - left);
  const blocks = focusBlocks(session.plannedMinutes);
  const filled = Math.floor(elapsed / 60_000 / blocks.minutesPerBlock);
  const xp = xpForSession(elapsed, session.plannedMinutes);
  const isEgg = stageOf(dragon) === 'egg';
  const minutes = Math.floor(left / 60_000);
  const seconds = Math.floor((left % 60_000) / 1000);

  const asking = tap.kind === 'running' && tap.endAvailableAt !== null;
  const pauseReady = canPause(tap, now);
  const pauseMinutes = tap.kind === 'running' ? Math.floor(tap.pauseLeftMs / 60_000) : 0;
  const pauseSeconds = paused ? Math.ceil((pausedUntil! - now) / 1000) : 0;
  const endReady = canConfirmEnd(tap, now);
  const waitSeconds = tap.kind === 'running' && tap.endAvailableAt ? Math.ceil((tap.endAvailableAt - now) / 1000) : 0;

  return (
    <View style={[styles.fill, { paddingTop: insets.top + space.m }]}>
      <Image source={sprite(spriteNames.sceneFocus).source} style={styles.sky} resizeMode="cover" />
      <View style={styles.pad}>
        <T variant="pixel29" style={styles.ink}>
          {paused ? t.focus.pausedTitle(dragon.name ?? 'The egg') : isEgg ? t.focus.titleEgg : t.focus.titleDragon(dragon.name ?? '')}
        </T>
        <T variant="timer" accessibilityLabel={`${minutes} minutes ${seconds} seconds left`}>
          {pad(minutes)}:{pad(seconds)}
        </T>
        <ProgressBlocks
          count={blocks.count}
          filled={filled}
          fill={colors.focusInk}
          empty={colors.focusSky}
          border={colors.focusInk}
          height={16}
          gap={2}
        />
        <T variant="label" style={styles.ink}>
          {t.focus.soFar(xp, blocks.minutesPerBlock)}
        </T>
        {paused ? (
          <T variant="textBold" style={styles.ink} accessibilityLiveRegion="polite">
            {t.focus.pausedBody(`${Math.floor(pauseSeconds / 60)}:${pad(pauseSeconds % 60)}`)}
          </T>
        ) : null}
        {blockingOff ? (
          <T variant="textBold" style={styles.ink}>
            {t.focus.blockingOff}
          </T>
        ) : null}
      </View>

      <View style={styles.stage}>
        <Sprite sprite={lookSprite(dragon)} maxHeight={200} maxWidth={width * 0.7} bob={!paused} />
      </View>

      <View style={[styles.pad, styles.bottom, { paddingBottom: insets.bottom + space.m }]}>
        {paused ? null : (
          <T variant="small" style={styles.ink}>
            {t.focus.needToStop}
          </T>
        )}
        {Platform.OS === 'ios' ? <PixelButton variant="focus" small label={paused ? t.focus.continueButton : t.tap.scanButton} onPress={scan} /> : null}
        {__DEV__ ? (
          <View style={styles.devRow}>
            <PixelButton
              variant="focus"
              small
              style={styles.flex}
              label={t.focus.devSpeed(speed)}
              onPress={() => setTestSpeed(nextTestSpeed(speed))}
            />
            <PixelButton variant="focus" small style={styles.flex} label={t.focus.devSkipEnd} onPress={() => ClutchNative.debugFinish('completed')} />
            <PixelButton variant="focus" small style={styles.flex} label={t.focus.devPanel} onPress={() => router.push('/dev')} />
          </View>
        ) : null}
      </View>

      <Modal visible={asking} transparent animationType="fade" onRequestClose={() => dispatch({ type: 'dismissEnd' })}>
        <View style={styles.scrim}>
          <PixelBox background={colors.focusSky} borderColor={colors.focusInk} style={styles.dialog}>
            <T variant="pixel34" style={styles.ink}>
              {t.focus.endTitle}
            </T>
            <PixelButton
              variant="focus"
              disabled={!pauseReady}
              label={t.focus.pauseButton(pauseMinutes)}
              onPress={() => dispatch({ type: 'pause', at: Date.now() })}
            />
            {pauseReady ? null : (
              <T variant="small" style={styles.ink}>
                {t.focus.pauseUsed}
              </T>
            )}
            <T style={styles.ink}>{t.focus.endBody}</T>
            <PixelButton
              variant="focus"
              disabled={!endReady}
              label={endReady ? t.focus.endButton : t.focus.endWait(Math.max(0, waitSeconds))}
              onPress={() => dispatch({ type: 'confirmEnd', at: Date.now() })}
            />
            <PixelButton variant="quiet" small label={t.focus.keepGoing} onPress={() => dispatch({ type: 'dismissEnd' })} />
          </PixelBox>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.focusSky },
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.l, gap: space.s },
  ink: { color: colors.focusInk },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: space.l },
  sky: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  bottom: { borderTopWidth: 3, borderTopColor: colors.focusInk, paddingTop: space.m, backgroundColor: colors.focusSky },
  devRow: { flexDirection: 'row', gap: space.s },
  scrim: { flex: 1, backgroundColor: 'rgba(5,20,27,0.7)', justifyContent: 'center', padding: space.l },
  dialog: { padding: space.l, gap: space.m },
});
