import { Redirect, router, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ClutchNative, { type NativePermissions } from 'clutch-native';
import { kindOf, STAGE_NAMES, stageOf } from '@/content/dragons';
import { fmtMinutes, focusTypeName, t } from '@/content/texts';
import { statSessions, type Dragon } from '@/db/repo';
import { cracksForXp, levelForXp } from '@/domain/progress';
import {
  eggProgress,
  HATCH_LEVEL,
  HATCH_XP,
  isHatched,
  levelProgress,
  minutesToNextLevel,
  minutesToNextStage,
  nextStage,
  STAGE_FROM_LEVEL,
} from '@/domain/rules';
import { localDay, weekMinutes, weekStart } from '@/domain/stats';
import { useDaytime } from '@/session/useDaytime';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { DragonPicker } from '@/ui/DragonPicker';
import { IconButton } from '@/ui/IconButton';
import { PageDots } from '@/ui/PageDots';
import { ProgressBar, Steps } from '@/ui/Progress';
import { NestScene, skyTheme } from '@/ui/Scene';
import { SCAN_OVERHANG } from '@/ui/ScanTab';
import { Sheet } from '@/ui/Sheet';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

/** Room under the picture for the panel and the tab bar. The egg tells a story, so it needs more. */
const DRAGON_PANEL = 372;
const EGG_PANEL = 424;

/** Focus minutes since Monday, over all dragons. */
async function minutesThisWeek(now = Date.now()) {
  const monday = weekStart(localDay(now, -new Date(now).getTimezoneOffset()));
  return weekMinutes(await statSessions(), monday).reduce((a, b) => a + b, 0);
}

export default function Nest() {
  const colors = useColors();
  const styles = useStyles();
  const { dragons, current, scan, begin, setCurrent } = useClutch();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const at = useDaytime();
  const [perms, setPerms] = useState<NativePermissions | null>(null);

  const [picking, setPicking] = useState(false);
  const [weekly, setWeekly] = useState<number | null>(null);

  // `dragons` is loaded again after every session, so the week follows it.
  useFocusEffect(
    useCallback(() => {
      ClutchNative.getPermissions().then(setPerms).catch(() => {});
      minutesThisWeek().then(setWeekly).catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dragons]),
  );

  // Just hatched: Hatch says hello and offers a name first.
  if (current && isHatched(current.xp) && !current.name) {
    return <Redirect href={{ pathname: '/hatch', params: { id: current.id } }} />;
  }

  const isEgg = !current || stageOf(current) === 'egg';
  // A brand-new egg shows "Start the first session" instead of the scan button.
  const firstSession = !!current && isEgg && current.xp === 0;
  // What a tap on this dragon's egg starts.
  const focus = current ? t.dragons.rowMeta(focusTypeName(current.sessionType), current.defaultMinutes) : undefined;
  const index = Math.max(0, dragons.findIndex((d) => d.id === current?.id));
  // With an egg among them the picture keeps the egg's height, so it doesn't jump during a swipe.
  const anyEgg = isEgg || dragons.some((d) => stageOf(d) === 'egg');

  return (
    <ScrollView style={styles.fill} contentContainerStyle={{ paddingBottom: SCAN_OVERHANG }} bounces={false}>
      {/* The clock and battery lie on the sky, not on the theme. */}
      {focused ? <StatusBar style={skyTheme(at) === 'dark' ? 'light' : 'dark'} /> : null}
      <NestScene
        at={at}
        dragons={dragons}
        index={index}
        onIndexChange={(i) => void setCurrent(dragons[i].id)}
        onHold={() => setPicking(true)}
        panel={anyEgg ? EGG_PANEL : DRAGON_PANEL}
        footer={dragons.length > 1 ? <PageDots count={dragons.length} index={index} onPress={() => setPicking(true)} /> : null}
        overlay={
          <View style={[styles.header, { paddingTop: insets.top + space.s }]} pointerEvents="box-none">
            <View style={styles.headerText} pointerEvents="none">
              {current ? <Title dragon={current} /> : <T variant="title">{t.nest.noDragons}</T>}
            </View>
            <IconButton icon="settings" label={t.settings.title} onPress={() => router.push('/settings')} />
          </View>
        }
      />

      <Sheet>
        <PermissionHint perms={perms} />
        {!current ? <T>{ClutchNative.isFreeBuild() ? t.freeBuild.noDragons : t.nest.noDragonsBody}</T> : isEgg ? <EggPanel dragon={current} /> : <DragonPanel dragon={current} />}
        {current && !firstSession ? (
          <View style={styles.tiles}>
            <Fact background={colors[kindOf(current.kind).tile]} label={isEgg ? t.nest.toHatch : t.nest.toNextLevel} minutes={isEgg ? minutesToNextStage(current.xp)! : minutesToNextLevel(current.xp)} />
            <Fact background={current.kind === 'frost' ? colors.soft : colors.sky} label={t.nest.thisWeek} minutes={weekly} />
          </View>
        ) : null}
        {Platform.OS === 'android' && current && !firstSession ? <T variant="small">{t.nest.tapToStart}</T> : null}
        {firstSession ? (
          <Button label={t.nest.startFirst} detail={focus} onPress={() => begin(current.id)} />
        ) : (
          <Button label={!ClutchNative.isFreeBuild() ? t.tap.scanButton : current ? t.freeBuild.tap : t.freeBuild.openPanel} detail={focus} onPress={scan} accessibilityHint={ClutchNative.isFreeBuild() ? undefined : t.tap.hintBody} />
        )}
      </Sheet>
      <DragonPicker
        visible={picking}
        dragons={dragons}
        currentId={current?.id ?? null}
        onPick={(id) => {
          setPicking(false);
          void setCurrent(id);
        }}
        onClose={() => setPicking(false)}
      />
    </ScrollView>
  );
}

function Title({ dragon }: { dragon: Dragon }) {
  const styles = useStyles();
  const level = levelForXp(dragon.xp);
  const stage = stageOf(dragon);
  const isEgg = stage === 'egg';
  return (
    <>
      <T variant="hero" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} accessibilityRole="header">
        {isEgg ? t.nest.eggTitle(cracksForXp(dragon.xp)) : dragon.name}
      </T>
      <T variant="label" style={styles.subtitle}>
        {isEgg ? t.nest.eggSubtitle(kindOf(dragon.kind).name, level) : t.nest.dragonSubtitle(STAGE_NAMES[stage], level)}
      </T>
    </>
  );
}

function Fact({ label, minutes, background }: { label: string; minutes: number | null; background: string }) {
  const styles = useStyles();
  return (
    <Tile background={background} style={styles.fact} accessible>
      <T variant="small" style={styles.factLabel}>
        {label}
      </T>
      <T variant="heading">{minutes === null ? '' : fmtMinutes(minutes)}</T>
    </Tile>
  );
}

function EggPanel({ dragon }: { dragon: Dragon }) {
  const styles = useStyles();
  const p = eggProgress(dragon.xp);
  const sessionsLeft = Math.max(1, Math.ceil((HATCH_XP - dragon.xp) / 250));
  const story = t.nest.eggStory(p.cracks, sessionsLeft);
  const bold = t.nest.eggStoryBold(p.cracks);
  return (
    <>
      <View style={styles.between}>
        <T variant="heading">{t.nest.eggXp(p.xp, p.of)}</T>
        <T variant="small">{t.nest.hatchesAt(HATCH_LEVEL)}</T>
      </View>
      <Steps count={4} filled={Math.floor(dragon.xp / 250)} accessibilityLabel={t.nest.eggXp(p.xp, p.of)} />
      <T>
        <T variant="textBold">{bold}</T>
        {story.slice(bold.length)}
      </T>
      {dragon.xp === 0 ? <T variant="small">{ClutchNative.isFreeBuild() ? t.freeBuild.firstTapNote : t.nest.firstTapNote}</T> : null}
    </>
  );
}

function DragonPanel({ dragon }: { dragon: Dragon }) {
  const styles = useStyles();
  const lp = levelProgress(dragon.xp);
  const next = nextStage(stageOf(dragon));
  return (
    <>
      <View style={styles.between}>
        <T variant="heading">{t.nest.xpOf(lp.into, lp.span)}</T>
        <T variant="small">{next ? t.nest.evolvesAt(STAGE_FROM_LEVEL[next]) : t.nest.topStage}</T>
      </View>
      <ProgressBar fraction={lp.fraction} />
    </>
  );
}

/** NFC off, no NFC, or tags not allowed to open Clutch: a short hint with a way to fix it. */
function PermissionHint({ perms }: { perms: NativePermissions | null }) {
  const styles = useStyles();
  if (!perms) return null;
  let text: string | null = null;
  let which: 'nfc' | 'tagLaunch' | null = null;
  if (ClutchNative.isFreeBuild()) return null;
  if (!perms.nfcAvailable) text = t.tap.nfcMissing;
  else if (!perms.nfcOn) ((text = t.tap.nfcOff), (which = 'nfc'));
  else if (!perms.tagLaunch) ((text = t.tap.tagLaunchOff), (which = 'tagLaunch'));
  if (!text) return null;
  return (
    <Tile style={styles.hint}>
      <T variant="textBold">{text}</T>
      {which && Platform.OS === 'android' ? (
        <Button small variant="dark" label={t.common.openSettings} onPress={() => ClutchNative.openPermissionSettings(which!)} />
      ) : null}
    </Tile>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.l, gap: space.s },
  headerText: { flex: 1 },
  subtitle: { fontSize: 17, lineHeight: 22 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  tiles: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, borderRadius: 20, paddingHorizontal: space.m, paddingVertical: 11, gap: 1 },
  factLabel: { color: colors.ink },
  hint: { padding: space.m },
}));
