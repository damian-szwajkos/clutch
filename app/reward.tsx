import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dragonName, kindOf, lookSprite, whoOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { getDragon, markSessionsSeen, unseenSessions, xpBeforeSessions, type Dragon, type SessionRow } from '@/db/repo';
import { levelForXp } from '@/domain/progress';
import { celebrationFor, levelProgress, type Celebration } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { ProgressBar } from '@/ui/Progress';
import { Sheet } from '@/ui/Sheet';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

type Summary = {
  dragon: Dragon;
  sessions: SessionRow[];
  minutes: number;
  xp: number;
  before: number;
  after: number;
  celebration: Celebration;
};

async function loadSummary(): Promise<Summary | null> {
  const unseen = await unseenSessions();
  if (!unseen.length) return null;
  const dragonId = unseen[0].dragon_id;
  const sessions = unseen.filter((s) => s.dragon_id === dragonId);
  const dragon = await getDragon(dragonId);
  if (!dragon) {
    await markSessionsSeen(sessions.map((s) => s.id));
    return loadSummary();
  }
  const xp = sessions.reduce((n, s) => n + s.xp_awarded, 0);
  const before = await xpBeforeSessions(dragonId, sessions[0].ended_at);
  const after = before + xp;
  return { dragon, sessions, minutes: xp / 10, xp, before, after, celebration: celebrationFor(before, after) };
}

export default function Reward() {
  const colors = useColors();
  const styles = useStyles();
  const { refresh } = useClutch();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [summary, setSummary] = useState<Summary | null | undefined>(undefined);

  useEffect(() => {
    loadSummary().then(setSummary);
  }, []);

  useEffect(() => {
    if (summary === null) router.replace('/');
  }, [summary]);

  if (!summary) return <View style={styles.fill} />;

  const { dragon, celebration } = summary;
  // Before the reveal, show the look from before the session.
  const shown = lookSprite({ ...dragon, xp: celebration.kind === 'none' ? summary.after : summary.before, sex: celebration.kind === 'hatch' ? null : dragon.sex });
  const lp = levelProgress(summary.after);
  // Until the reveal it is still "the egg".
  const name = (celebration.kind === 'hatch' ? null : dragonName(dragon)) ?? 'the egg';
  const last = summary.sessions.at(-1)!;

  const leave = async (next: () => void) => {
    await markSessionsSeen(summary.sessions.map((s) => s.id));
    await refresh();
    next();
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors[kindOf(dragon.kind).tile] }]}>
      <View style={[styles.art, { paddingTop: insets.top }]}>
        <Sprite sprite={shown} scale={20} maxHeight={Math.min(300, height * 0.34)} maxWidth={width * 0.75} alive />
      </View>
      <Sheet style={{ paddingBottom: insets.bottom + space.s }}>
        <T variant="title" accessibilityRole="header">
          {t.reward.title(summary.minutes)}
        </T>
        <Tile style={styles.xp} accessible>
          <T variant="headline">+{t.common.xp(summary.xp)}</T>
          <T variant="label">{t.reward.xpFor(name)}</T>
        </Tile>
        <View style={styles.between}>
          <T variant="heading">{t.reward.level(levelForXp(summary.after))}</T>
          <T variant="small">{t.nest.xpOf(lp.into, lp.span)}</T>
        </View>
        <ProgressBar fraction={lp.fraction} />
        {last.outcome === 'interrupted' ? <T variant="small">{t.reward.interrupted}</T> : null}
        {last.outcome === 'ended_early' ? <T variant="small">{t.reward.endedEarly}</T> : null}
        {celebration.kind !== 'none' ? <T variant="textBold">{t.reward.glowing(celebration.kind === 'hatch' ? t.common.theEgg : whoOf(dragon))}</T> : null}
        {celebration.kind === 'hatch' ? (
          <Button
            label={t.reward.lookCloser}
            onPress={() => leave(() => router.replace({ pathname: '/hatch', params: { id: dragon.id } }))}
          />
        ) : celebration.kind === 'evolve' ? (
          <Button
            label={t.reward.lookCloser}
            onPress={() =>
              leave(() => router.replace({ pathname: '/evolve', params: { id: dragon.id, stage: celebration.stage } }))
            }
          />
        ) : (
          <Button label={t.reward.backToNest} onPress={() => leave(() => loadSummary().then(setSummary))} />
        )}
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: { flex: 1, backgroundColor: colors.surface },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: space.xl },
  xp: { gap: 2, paddingVertical: space.m },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
}));
