import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Modal, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ClutchNative, { type ActiveSession } from 'clutch-native';
import { SCENE, sprite, spriteNames } from '@/content/artPack';
import { lcdSprite, stageOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { xpForSession } from '@/domain/progress';
import { focusBlocks } from '@/domain/rules';
import { canConfirmEnd } from '@/domain/session';
import { devAddMinutes } from '@/session/dev';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { ProgressBlocks } from '@/ui/ProgressBlocks';
import { snapArtScale, Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

const pad = (n: number) => String(n).padStart(2, '0');

/** The quiet green LCD. All colour drops away while a session runs. */
export default function Focus() {
  const { tap, dragons, dispatch, sync, scan, refresh } = useClutch();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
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

  const endsAt = session.endsAt;
  const left = Math.max(0, endsAt - now);
  const elapsed = Math.max(0, session.plannedMinutes * 60_000 - left);
  const blocks = focusBlocks(session.plannedMinutes);
  const filled = Math.floor(elapsed / 60_000 / blocks.minutesPerBlock);
  const xp = xpForSession(elapsed, session.plannedMinutes);
  const isEgg = stageOf(dragon) === 'egg';
  const minutes = Math.floor(left / 60_000);
  const seconds = Math.floor((left % 60_000) / 1000);
  const s = snapArtScale(width / SCENE.width, 'fit');

  const asking = tap.kind === 'running' && tap.endAvailableAt !== null;
  const endReady = canConfirmEnd(tap, now);
  const waitSeconds = tap.kind === 'running' && tap.endAvailableAt ? Math.ceil((tap.endAvailableAt - now) / 1000) : 0;

  return (
    <View style={[styles.fill, { paddingTop: insets.top + space.m }]}>
      <View style={styles.pad}>
        <T variant="pixel29" style={styles.ink}>
          {isEgg ? t.focus.titleEgg : t.focus.titleDragon(dragon.name ?? '')}
        </T>
        <T variant="timer" accessibilityLabel={`${minutes} minutes ${seconds} seconds left`}>
          {pad(minutes)}:{pad(seconds)}
        </T>
        <ProgressBlocks
          count={blocks.count}
          filled={filled}
          fill={colors.lcdInk}
          empty={colors.lcd}
          border={colors.lcdInk}
          height={16}
          gap={2}
        />
        <T variant="label" style={styles.ink}>
          {t.focus.soFar(xp, blocks.minutesPerBlock)}
        </T>
        {blockingOff ? (
          <T variant="textBold" style={styles.ink}>
            {t.focus.blockingOff}
          </T>
        ) : null}
      </View>

      <View style={styles.stage}>
        <Sprite sprite={lcdSprite(dragon)} maxHeight={200} maxWidth={width * 0.7} bob />
        <Sprite sprite={sprite(spriteNames.sceneLcdHills)} scale={s} style={styles.hills} />
      </View>

      <View style={[styles.pad, styles.bottom, { paddingBottom: insets.bottom + space.m }]}>
        <T variant="small" style={styles.ink}>
          {t.focus.needToStop}
        </T>
        {Platform.OS === 'ios' ? <PixelButton variant="lcd" small label={t.tap.scanButton} onPress={scan} /> : null}
        {__DEV__ ? (
          <View style={styles.devRow}>
            {isEgg ? (
              <PixelButton
                variant="lcd"
                small
                style={styles.flex}
                label={t.focus.devSkipAhead}
                onPress={() => devAddMinutes(dragon.id, 50).then(refresh)}
              />
            ) : null}
            <PixelButton variant="lcd" small style={styles.flex} label={t.focus.devSkipEnd} onPress={() => ClutchNative.debugFinishNow()} />
          </View>
        ) : null}
      </View>

      <Modal visible={asking} transparent animationType="fade" onRequestClose={() => dispatch({ type: 'dismissEnd' })}>
        <View style={styles.scrim}>
          <PixelBox background={colors.lcd} borderColor={colors.lcdInk} style={styles.dialog}>
            <T variant="pixel34" style={styles.ink}>
              {t.focus.endTitle}
            </T>
            <T style={styles.ink}>{t.focus.endBody}</T>
            <PixelButton
              variant="lcd"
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
  fill: { flex: 1, backgroundColor: colors.lcd },
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.l, gap: space.s },
  ink: { color: colors.lcdInk },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  hills: { marginTop: -24 },
  bottom: { borderTopWidth: 3, borderTopColor: colors.lcdInk, paddingTop: space.m, backgroundColor: colors.lcd },
  devRow: { flexDirection: 'row', gap: space.s },
  scrim: { flex: 1, backgroundColor: 'rgba(38,52,27,0.6)', justifyContent: 'center', padding: space.l },
  dialog: { padding: space.l, gap: space.m },
});
