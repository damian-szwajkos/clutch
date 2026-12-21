import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lookSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { getDragon, markSessionsSeen, unseenSessions, xpBeforeSessions, type Dragon, type SessionRow } from '@/db/repo';
import { levelForXp } from '@/domain/progress';
import { celebrationFor, levelProgress, type Celebration } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { XpBar } from '@/ui/ProgressBlocks';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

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
  const { refresh } = useClutch();
  const insets = useSafeAreaInsets();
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
  const name = dragon.name ?? 'the egg';
  const last = summary.sessions.at(-1)!;

  const leave = async (next: () => void) => {
    await markSessionsSeen(summary.sessions.map((s) => s.id));
    await refresh();
    next();
  };

  return (
    <View style={styles.fill}>
      <View style={[styles.top, { paddingTop: insets.top + space.l }]}>
        <Sprite sprite={shown} maxHeight={190} maxWidth={260} bob />
      </View>
      <View style={[styles.body, { paddingBottom: insets.bottom + space.m }]}>
        <T variant="pixel44">{t.reward.title(summary.minutes)}</T>
        <View style={styles.cards}>
          <PixelBox style={styles.card}>
            <T variant="pixel34">+{t.common.xp(summary.xp)}</T>
            <T variant="small">{t.reward.xpFor(name)}</T>
          </PixelBox>
        </View>
        <View style={styles.between}>
          <T variant="label">{t.nest.xpOf(lp.into, lp.span)}</T>
          <T variant="label">{t.reward.level(levelForXp(summary.after))}</T>
        </View>
        <XpBar fraction={lp.fraction} fill={colors.orange} />
        {last.outcome === 'interrupted' ? <T variant="small">{t.reward.interrupted}</T> : null}
        {last.outcome === 'ended_early' ? <T variant="small">{t.reward.endedEarly}</T> : null}
        {celebration.kind !== 'none' ? (
          <T variant="textBold" style={styles.center}>
            {t.reward.glowing(dragon.name ?? 'The egg')}
          </T>
        ) : null}
        <View style={styles.fillSpace} />
        {celebration.kind === 'hatch' ? (
          <PixelButton
            label={t.reward.lookCloser}
            onPress={() => leave(() => router.replace({ pathname: '/hatch', params: { id: dragon.id } }))}
          />
        ) : celebration.kind === 'evolve' ? (
          <PixelButton
            label={t.reward.lookCloser}
            onPress={() =>
              leave(() => router.replace({ pathname: '/evolve', params: { id: dragon.id, stage: celebration.stage } }))
            }
          />
        ) : (
          <PixelButton label={t.reward.backToNest} onPress={() => leave(() => loadSummary().then(setSummary))} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  fillSpace: { flex: 1 },
  top: { backgroundColor: colors.yellow, alignItems: 'center', paddingBottom: space.l, borderBottomWidth: 3, borderBottomColor: colors.ink },
  body: { flex: 1, padding: space.l, gap: space.m },
  cards: { flexDirection: 'row', gap: space.s },
  card: { flex: 1, padding: space.m },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  center: { textAlign: 'center' },
});
