import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { labelOf, lookSprite } from '@/content/dragons';
import { fmtMinutes, t } from '@/content/texts';
import { statSessions } from '@/db/repo';
import { isHatched } from '@/domain/rules';
import { OUTCOMES } from '@/domain/outcome';
import { dayToDate, localDay, minutesByDragon, totals, weekMinutes, weekStart, type StatSession } from '@/domain/stats';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Bars } from '@/ui/Bars';
import { Choice } from '@/ui/Choice';
import { ProgressBar } from '@/ui/Progress';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

const fmtDay = (day: number) => dayToDate(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const WEEK = 7;

/** Focus in numbers, from the sessions on this phone. Works without internet. */
export default function Stats() {
  const colors = useColors();
  const styles = useStyles();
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
  const ranked = [...dragons].sort((a, b) => (perDragon.get(b.id) ?? 0) - (perDragon.get(a.id) ?? 0));
  const mostFocus = Math.max(1, ...perDragon.values());

  return (
    <Screen scroll edges={['top']}>
      <T variant="title" accessibilityRole="header" style={styles.title}>
        {t.stats.title}
      </T>

      {dragons.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filter} contentContainerStyle={styles.filterRow}>
          <Choice label={t.stats.all} selected={!dragonId} onPress={() => setPicked(null)} />
          {dragons.map((d) => (
            <Choice key={d.id} label={labelOf(d)} selected={d.id === dragonId} onPress={() => setPicked(d.id)} />
          ))}
        </ScrollView>
      ) : null}

      {sums.sessions === 0 ? (
        <Card title={t.stats.empty}>
          <T>{t.stats.emptyBody}</T>
        </Card>
      ) : (
        <>
          <Tile background={colors.tealTile} style={styles.week}>
            <View style={styles.weekRow}>
              <View style={styles.flex}>
                <T variant="label" style={styles.white}>
                  {weekName}
                </T>
                <T variant="title" style={styles.white}>
                  {fmtMinutes(sum(week))}
                </T>
              </View>
              <Arrow
                sign="‹"
                label={t.stats.earlier}
                disabled={sums.firstWeek === null || monday <= sums.firstWeek}
                onPress={() => setWeeksBack((n) => n + 1)}
              />
              <Arrow sign="›" label={t.stats.later} disabled={weeksBack === 0} onPress={() => setWeeksBack((n) => n - 1)} />
            </View>
            <Bars
              onDark
              values={week}
              labels={t.stats.days}
              showValues
              highlight={monday === thisWeek ? today - monday : null}
              accessibilityLabel={week.map((m, i) => `${t.stats.days[i]} ${fmtMinutes(m)}`).join(', ')}
            />
            <T variant="small" style={styles.white}>
              {t.stats.weekBefore(fmtMinutes(weekBefore))}
            </T>
          </Tile>

          <View style={styles.pair}>
            <Tile background={colors.apricot} style={styles.fact} accessible>
              <T variant="label">{t.stats.bestHour}</T>
              <T variant="heading">{sums.bestHour === null ? t.stats.noHours : t.stats.bestHourValue(sums.bestHour)}</T>
            </Tile>
            <Tile background={colors.sky} style={styles.fact} accessible>
              <T variant="label">{t.stats.finished}</T>
              <T variant="heading">{t.stats.finishedValue(sums.outcomes.completed, sums.sessions)}</T>
            </Tile>
          </View>

          <Card title={t.stats.hours}>
            <Bars
              values={sums.hours}
              labels={sums.hours.map((_, h) => (h % 6 === 0 ? `${h}:00` : ''))}
              gap={2}
              height={72}
              accessibilityLabel={sums.hours.flatMap((m, h) => (m ? [`${h}:00 ${fmtMinutes(m)}`] : [])).join(', ')}
            />
            <T variant="small">{t.stats.hoursNote}</T>
          </Card>
        </>
      )}

      {dragonId || !dragons.length ? null : (
        <Card title={t.stats.dragons}>
          {ranked.map((d) => (
            <View key={d.id} style={styles.dragon}>
              <View style={styles.dragonArt}>
                <Sprite sprite={lookSprite(d)} maxWidth={36} maxHeight={34} />
              </View>
              <View style={styles.dragonText}>
                <Line label={labelOf(d)} value={fmtMinutes(perDragon.get(d.id) ?? 0)} />
                <ProgressBar fraction={(perDragon.get(d.id) ?? 0) / mostFocus} height={8} />
              </View>
            </View>
          ))}
          <T variant="small">{t.stats.dragonCount(dragons.length, dragons.filter((d) => isHatched(d.xp)).length)}</T>
        </Card>
      )}

      {sums.sessions === 0 ? null : (
        <>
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
    </Screen>
  );
}

/** Round button on the dark week tile. */
function Arrow({ sign, label, disabled, onPress }: { sign: string; label: string; disabled: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.arrow, disabled && styles.arrowOff, pressed && styles.arrowPressed]}
    >
      <T variant="heading" style={styles.arrowSign}>
        {sign}
      </T>
    </Pressable>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Tile>
      <T variant="heading" accessibilityRole="header">
        {title}
      </T>
      {children}
    </Tile>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.line} accessible>
      <T style={styles.flex}>{label}</T>
      <T variant="textBold">{value}</T>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  white: { color: colors.white },
  title: { marginHorizontal: 4, marginBottom: 6 },
  filter: { flexGrow: 0, marginHorizontal: -20 },
  filterRow: { gap: space.s, paddingHorizontal: 20 },
  week: { gap: 14 },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  arrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  arrowOff: { opacity: 0.35 },
  arrowPressed: { opacity: 0.8 },
  arrowSign: { fontSize: 26, lineHeight: 28 },
  pair: { flexDirection: 'row', gap: 12 },
  fact: { flex: 1, gap: 2, paddingVertical: 18 },
  line: { flexDirection: 'row', gap: space.s },
  dragon: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dragonArt: { width: 36, alignItems: 'center' },
  dragonText: { flex: 1, gap: 4 },
}));
