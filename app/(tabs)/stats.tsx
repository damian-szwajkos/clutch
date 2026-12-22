import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { eggIcon, kindOf } from '@/content/dragons';
import { fmtMinutes, t } from '@/content/texts';
import { statSessions } from '@/db/repo';
import { isHatched } from '@/domain/rules';
import { OUTCOMES } from '@/domain/outcome';
import { dayToDate, localDay, minutesByDragon, totals, weekMinutes, weekStart, type StatSession } from '@/domain/stats';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { Bars } from '@/ui/Bars';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { XpBar } from '@/ui/ProgressBlocks';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

const fmtDay = (day: number) => dayToDate(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const WEEK = 7;

/** Focus in numbers, from the sessions on this phone. Works without internet. */
export default function Stats() {
  const { dragons } = useClutch();
  const [all, setAll] = useState<StatSession[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [picked, setPicked] = useState<string | null>(null);
  const [weeksBack, setWeeksBack] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setNow(Date.now());
      void statSessions().then((rows) => alive && setAll(rows));
      return () => {
        alive = false;
      };
    }, []),
  );

  const dragonId = dragons.some((d) => d.id === picked) ? picked : null;
  const sessions = useMemo(() => (all ?? []).filter((s) => !dragonId || s.dragonId === dragonId), [all, dragonId]);
  const sums = useMemo(() => totals(sessions), [sessions]);
  const perDragon = useMemo(() => minutesByDragon(all ?? []), [all]);

  if (!all) return <Screen edges={['top']}>{null}</Screen>;

  const today = localDay(now, -new Date(now).getTimezoneOffset());
  const thisWeek = weekStart(today);
  const monday = thisWeek - weeksBack * WEEK;
  const week = weekMinutes(sessions, monday);
  const weekBefore = sum(weekMinutes(sessions, monday - WEEK));
  const weekName = weeksBack === 0 ? t.stats.thisWeek : weeksBack === 1 ? t.stats.lastWeek : `${fmtDay(monday)} \u2013 ${fmtDay(monday + 6)}`;
  const nameOf = (d: (typeof dragons)[number]) => d.name ?? t.dragons.unnamedEgg(kindOf(d.kind).name);
  const ranked = [...dragons].sort((a, b) => (perDragon.get(b.id) ?? 0) - (perDragon.get(a.id) ?? 0));
  const mostFocus = Math.max(1, ...perDragon.values());

  return (
    <Screen scroll edges={['top']}>
      <T variant="pixel44" accessibilityRole="header">
        {t.stats.title}
      </T>

      {dragons.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filter} contentContainerStyle={styles.filterRow}>
          <PixelButton small variant={dragonId ? 'quiet' : 'primary'} label={t.stats.all} onPress={() => setPicked(null)} />
          {dragons.map((d) => (
            <PixelButton
              key={d.id}
              small
              variant={d.id === dragonId ? 'primary' : 'quiet'}
              label={nameOf(d)}
              onPress={() => setPicked(d.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      {sums.sessions === 0 ? (
        <Card title={t.stats.empty}>
          <T>{t.stats.emptyBody}</T>
        </Card>
      ) : (
        <>
          <Card title={t.stats.week}>
            <View style={styles.weekRow}>
              <PixelButton
                small
                variant="quiet"
                label="<"
                accessibilityLabel={t.stats.earlier}
                disabled={sums.firstWeek === null || monday <= sums.firstWeek}
                onPress={() => setWeeksBack((n) => n + 1)}
              />
              <View style={styles.weekText}>
                <T variant="label">{weekName}</T>
                <T variant="pixel34">{fmtMinutes(sum(week))}</T>
              </View>
              <PixelButton
                small
                variant="quiet"
                label=">"
                accessibilityLabel={t.stats.later}
                disabled={weeksBack === 0}
                onPress={() => setWeeksBack((n) => n - 1)}
              />
            </View>
            <Bars
              values={week}
              labels={t.stats.days}
              showValues
              highlight={monday === thisWeek ? today - monday : null}
              accessibilityLabel={week.map((m, i) => `${t.stats.days[i]} ${fmtMinutes(m)}`).join(', ')}
            />
            <T variant="small">{t.stats.weekBefore(fmtMinutes(weekBefore))}</T>
          </Card>

          <Card title={t.stats.hours}>
            <T>{sums.bestHour === null ? t.stats.noHours : t.stats.bestHour(sums.bestHour)}</T>
            <Bars
              values={sums.hours}
              labels={sums.hours.map((_, h) => (h % 6 === 0 ? `${h}:00` : ''))}
              gap={2}
              height={72}
              accessibilityLabel={sums.hours.flatMap((m, h) => (m ? [`${h}:00 ${fmtMinutes(m)}`] : [])).join(', ')}
            />
            <T variant="small">{t.stats.hoursNote}</T>
          </Card>

          <Card title={t.stats.sessions}>
            {OUTCOMES.map((o) => (
              <Line key={o} label={t.stats.outcomes[o]} value={String(sums.outcomes[o])} />
            ))}
            <Line label={t.stats.paused} value={fmtMinutes(sums.pausedMinutes)} />
          </Card>

          <Card title={t.stats.records}>
            <Line label={t.stats.total} value={fmtMinutes(sums.minutes)} />
            <Line label={t.stats.longest} value={fmtMinutes(sums.longestSession)} />
            {sums.bestDay ? (
              <Line label={`${t.stats.bestDay}, ${fmtDay(sums.bestDay.day)}`} value={fmtMinutes(sums.bestDay.minutes)} />
            ) : null}
          </Card>
        </>
      )}

      {dragonId || !dragons.length ? null : (
        <Card title={t.stats.dragons}>
          <T>{t.stats.dragonCount(dragons.length, dragons.filter((d) => isHatched(d.xp)).length)}</T>
          {ranked.map((d) => (
            <View key={d.id} style={styles.dragon}>
              <Sprite sprite={eggIcon(d.kind)} maxWidth={24} maxHeight={30} />
              <View style={styles.flex}>
                <Line label={nameOf(d)} value={fmtMinutes(perDragon.get(d.id) ?? 0)} />
                <XpBar fraction={(perDragon.get(d.id) ?? 0) / mostFocus} style={styles.dragonBar} />
              </View>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <PixelBox background={colors.white} style={styles.card}>
      <T variant="pixel29" accessibilityRole="header">
        {title}
      </T>
      {children}
    </PixelBox>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line} accessible>
      <T style={styles.flex}>{label}</T>
      <T variant="textBold">{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  filter: { flexGrow: 0, marginHorizontal: -20 },
  filterRow: { gap: space.s, paddingHorizontal: 20 },
  card: { padding: space.m, gap: space.s },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  weekText: { flex: 1, alignItems: 'center' },
  line: { flexDirection: 'row', gap: space.s },
  dragon: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  dragonBar: { height: 12, borderWidth: 2, marginTop: 4 },
});
