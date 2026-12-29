import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, Image, Modal, Platform, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ClutchNative, { type ActiveSession } from 'clutch-native';
import { sprite, spriteNames } from '@/content/artPack';
import { lookSprite, stageOf, whoOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { xpForSession } from '@/domain/progress';
import { canConfirmEnd, canPause, focusLeftMs, isPaused } from '@/domain/session';
import { nextTestSpeed } from '@/domain/devtools';
import { setTestSpeed, useTestSpeed } from '@/session/dev';
import { useClutch } from '@/state/ClutchProvider';
import { fonts, space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { Ring } from '@/ui/Progress';
import { Sheet } from '@/ui/Sheet';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

const pad = (n: number) => String(n).padStart(2, '0');

/** A quiet night: a dark sky, one ring with the time and the dragon, nothing else. */
export default function Focus() {
  const colors = useColors();
  const styles = useStyles();
  const { tap, dragons, dispatch, sync, scan } = useClutch();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const speed = useTestSpeed();
  const [now, setNow] = useState(Date.now());
  const [session, setSession] = useState<ActiveSession | null>(() => ClutchNative.getActiveSession());
  const [blockingOff, setBlockingOff] = useState(false);
  const [stage, setStage] = useState(0);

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

  const ring = Math.min(300, width * 0.77, height * 0.355);

  return (
    <View style={[styles.fill, { paddingTop: insets.top + space.s }]}>
      <StatusBar style="light" />
      <Image source={sprite(spriteNames.sceneFocus).source} style={styles.sky} resizeMode="cover" />
      <View style={styles.top}>
        <T variant="headline" style={styles.title} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
          {paused ? t.focus.pausedTitle(whoOf(dragon)) : isEgg ? t.focus.titleEgg : t.focus.titleDragon(whoOf(dragon))}
        </T>
        <Ring size={ring} stroke={ring * 0.053} fraction={elapsed / (session.plannedMinutes * 60_000)} track={colors.nightSoft}>
          <Text
            style={[styles.timer, { fontSize: ring * 0.29, lineHeight: ring * 0.32 }]}
            allowFontScaling={false}
            accessibilityLabel={`${minutes} minutes ${seconds} seconds left`}
          >
            {pad(minutes)}:{pad(seconds)}
          </Text>
          <T variant="label" style={styles.white}>
            {t.focus.soFar(xp)}
          </T>
        </Ring>
        {paused ? (
          <T variant="textBold" style={[styles.white, styles.center]} accessibilityLiveRegion="polite">
            {t.focus.pausedBody(`${Math.floor(pauseSeconds / 60)}:${pad(pauseSeconds % 60)}`)}
          </T>
        ) : null}
        {blockingOff ? (
          <T variant="textBold" style={[styles.white, styles.center]}>
            {ClutchNative.isFreeBuild() ? t.freeBuild.focus : t.focus.blockingOff}
          </T>
        ) : null}
      </View>

      <View style={styles.stage} onLayout={(e) => setStage(e.nativeEvent.layout.height)}>
        {stage > 0 ? <Sprite sprite={lookSprite(dragon)} maxHeight={Math.min(226, stage)} maxWidth={width * 0.7} alive={!paused} /> : null}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.s }]}>
        {Platform.OS === 'ios' ? (
          <Button variant="onNight" label={ClutchNative.isFreeBuild() ? t.freeBuild.tap : paused ? t.focus.continueButton : t.focus.scanToStop} onPress={scan} />
        ) : paused ? null : (
          <T variant="textBold" style={[styles.white, styles.center]}>
            {t.focus.needToStop}
          </T>
        )}
        {__DEV__ ? (
          <View style={styles.devRow}>
            <Button variant="night" small style={styles.dev} label={t.focus.devSpeed(speed)} onPress={() => setTestSpeed(nextTestSpeed(speed))} />
            <Button variant="night" small style={styles.dev} label={t.focus.devSkipEnd} onPress={() => ClutchNative.debugFinish('completed')} />
            <Button variant="night" small style={styles.dev} label={t.focus.devPanel} onPress={() => router.push('/dev')} />
          </View>
        ) : null}
      </View>

      <Modal visible={asking} transparent animationType="fade" onRequestClose={() => dispatch({ type: 'dismissEnd' })}>
        <View style={styles.scrim}>
          <Sheet style={[styles.dialog, { paddingBottom: insets.bottom + space.m }]}>
            <T variant="headline" accessibilityRole="header">
              {t.focus.endTitle}
            </T>
            <T style={styles.dialogText}>
              {pauseReady ? t.focus.pauseBody : t.focus.pauseUsed} {t.focus.endBody}
            </T>
            <Button disabled={!pauseReady} label={t.focus.pauseButton(pauseMinutes)} onPress={() => dispatch({ type: 'pause', at: Date.now() })} />
            <Button
              variant="dark"
              disabled={!endReady}
              label={endReady ? t.focus.endButton : t.focus.endWait(Math.max(0, waitSeconds))}
              onPress={() => dispatch({ type: 'confirmEnd', at: Date.now() })}
            />
            <Button variant="plain" small label={t.focus.keepGoing} onPress={() => dispatch({ type: 'dismissEnd' })} />
          </Sheet>
        </View>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: { flex: 1, backgroundColor: colors.night },
  white: { color: colors.white },
  center: { textAlign: 'center' },
  sky: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  top: { alignItems: 'center', paddingHorizontal: space.l, gap: space.m },
  title: { color: colors.white, fontSize: 26, lineHeight: 30 },
  timer: { fontFamily: fonts.title, color: colors.white, fontVariant: ['tabular-nums'] },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', marginVertical: space.m },
  bottom: { paddingHorizontal: space.l, gap: space.s },
  devRow: { flexDirection: 'row', gap: space.s },
  dev: { flex: 1, paddingHorizontal: 8 },
  scrim: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' },
  dialog: { gap: 12 },
  dialogText: { color: colors.muted, marginBottom: 6 },
}));
