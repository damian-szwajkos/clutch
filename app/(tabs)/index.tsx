import { Link, Redirect, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ClutchNative, { type NativePermissions } from 'clutch-native';
import { eggIcon, kindOf, lookSprite, STAGE_NAMES, stageOf } from '@/content/dragons';
import { t } from '@/content/texts';
import type { Dragon } from '@/db/repo';
import { cracksForXp, levelForXp } from '@/domain/progress';
import { eggProgress, HATCH_LEVEL, HATCH_XP, levelProgress, minutesToNextStage, nextStage, STAGE_FROM_LEVEL } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelButton } from '@/ui/PixelButton';
import { ProgressBlocks, XpBar } from '@/ui/ProgressBlocks';
import { NestScene } from '@/ui/Scene';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

export default function Nest() {
  const { current, scan, begin } = useClutch();
  const insets = useSafeAreaInsets();
  const [perms, setPerms] = useState<NativePermissions | null>(null);

  useFocusEffect(
    useCallback(() => {
      ClutchNative.getPermissions().then(setPerms).catch(() => {});
    }, []),
  );

  // Hatched but not named yet: naming comes first.
  if (current && current.xp >= HATCH_XP && !current.name) {
    return <Redirect href={{ pathname: '/hatch', params: { id: current.id } }} />;
  }

  const isEgg = !current || stageOf(current) === 'egg';
  // A brand-new egg shows "Start the first session" instead of the tap line.
  const firstSession = !!current && isEgg && current.xp === 0;
  const subject = current ? lookSprite(current) : null;

  return (
    <ScrollView style={styles.fill} contentContainerStyle={{ paddingBottom: space.l }} bounces={false}>
      <NestScene
        subject={subject}
        stage={current ? stageOf(current) : 'egg'}
        accessibilityLabel={current ? (current.name ?? t.nest.eggSubtitle(kindOf(current.kind).name, 1)) : undefined}
        overlay={
          <View style={[styles.header, { paddingTop: insets.top + space.m }]}>
            <View style={styles.headerText}>
              {current ? <Title dragon={current} /> : <T variant="pixel44">{t.nest.noDragons}</T>}
            </View>
            {__DEV__ ? (
              <Link href="/dev" asChild>
                <Pressable accessibilityRole="button" hitSlop={12}>
                  <T variant="small">{t.nest.devButton}</T>
                </Pressable>
              </Link>
            ) : null}
          </View>
        }
      />

      <View style={styles.body}>
        <PermissionHint perms={perms} />
        {current ? (
          isEgg ? (
            <EggPanel dragon={current} onStartFirst={() => begin(current.id)} />
          ) : (
            <DragonPanel dragon={current} />
          )
        ) : (
          <T>{t.nest.noDragonsBody}</T>
        )}
        {current && !firstSession ? (
          <View style={styles.tapRow}>
            <Sprite sprite={eggIcon(current.kind)} maxWidth={36} maxHeight={44} />
            <View style={styles.fill}>
              <T variant="textBold">{t.nest.tapToStart}</T>
              {!isEgg ? <T>{t.nest.dragonLine(current.name ?? '', minutesToNextStage(current.xp))}</T> : null}
            </View>
          </View>
        ) : null}
        {firstSession ? null : (
          <PixelButton label={t.tap.scanButton} onPress={scan} accessibilityHint={t.tap.hintBody} />
        )}
      </View>
    </ScrollView>
  );
}

function Title({ dragon }: { dragon: Dragon }) {
  const level = levelForXp(dragon.xp);
  const stage = stageOf(dragon);
  if (stage === 'egg') {
    return (
      <>
        <T variant="pixel44">{t.nest.eggTitle(cracksForXp(dragon.xp))}</T>
        <T variant="label">{t.nest.eggSubtitle(kindOf(dragon.kind).name, level)}</T>
      </>
    );
  }
  return (
    <>
      <T variant="pixel49">{dragon.name}</T>
      <T variant="label">{t.nest.dragonSubtitle(STAGE_NAMES[stage], level)}</T>
    </>
  );
}

function EggPanel({ dragon, onStartFirst }: { dragon: Dragon; onStartFirst: () => void }) {
  const p = eggProgress(dragon.xp);
  const sessionsLeft = Math.max(1, Math.ceil((HATCH_XP - dragon.xp) / 250));
  const story = t.nest.eggStory(p.cracks, sessionsLeft);
  const bold = t.nest.eggStoryBold(p.cracks);
  const firstTime = dragon.xp === 0;
  return (
    <View style={styles.panel}>
      <View style={styles.between}>
        <T variant="label">{t.nest.eggXp(p.xp, p.of)}</T>
        <T variant="label">{t.nest.hatchesAt(HATCH_LEVEL)}</T>
      </View>
      <ProgressBlocks count={4} filled={Math.floor(dragon.xp / 250)} accessibilityLabel={t.nest.eggXp(p.xp, p.of)} />
      <T>
        <T variant="textBold">{bold}</T>
        {story.slice(bold.length)}
      </T>
      {firstTime ? (
        <>
          <T>{t.nest.firstTapNote}</T>
          <PixelButton label={t.nest.startFirst} onPress={onStartFirst} />
        </>
      ) : null}
    </View>
  );
}

function DragonPanel({ dragon }: { dragon: Dragon }) {
  const lp = levelProgress(dragon.xp);
  const next = nextStage(stageOf(dragon));
  return (
    <View style={styles.panel}>
      <View style={styles.between}>
        <T variant="label">{t.nest.xpOf(lp.into, lp.span)}</T>
        <T variant="label">{next ? t.nest.evolvesAt(STAGE_FROM_LEVEL[next]) : t.nest.topStage}</T>
      </View>
      <XpBar fraction={lp.fraction} />
    </View>
  );
}

/** NFC off, no NFC, or tags not allowed to open Clutch: a short hint with a way to fix it. */
function PermissionHint({ perms }: { perms: NativePermissions | null }) {
  if (!perms) return null;
  let text: string | null = null;
  let which: 'nfc' | 'tagLaunch' | null = null;
  if (!perms.nfcAvailable) text = t.tap.nfcMissing;
  else if (!perms.nfcOn) ((text = t.tap.nfcOff), (which = 'nfc'));
  else if (!perms.tagLaunch) ((text = t.tap.tagLaunchOff), (which = 'tagLaunch'));
  if (!text) return null;
  return (
    <View style={styles.hint}>
      <T variant="textBold">{text}</T>
      {which && Platform.OS === 'android' ? (
        <PixelButton small variant="quiet" label={t.common.openSettings} onPress={() => ClutchNative.openPermissionSettings(which!)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.l },
  headerText: { flex: 1, gap: 2 },
  body: { padding: space.l, gap: space.m, borderTopWidth: 3, borderTopColor: colors.ink },
  panel: { gap: space.s },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  tapRow: { flexDirection: 'row', gap: space.m, alignItems: 'center' },
  hint: { gap: space.s, padding: space.m, backgroundColor: colors.yellow, borderWidth: 3, borderColor: colors.ink },
});
