import { router } from 'expo-router';
import { Platform, Pressable, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { kindOf, labelOf, lookSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { allSessions, type Dragon } from '@/db/repo';
import { levelForXp } from '@/domain/progress';
import { levelProgress } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { colors } from '@/theme';
import { Button } from '@/ui/Button';
import { ProgressBar } from '@/ui/Progress';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

/** Every session as tab-separated text, for the two-week user test. */
async function exportSessions(say: (s: string) => void) {
  const rows = await allSessions();
  if (!rows.length) return say(t.dragons.exportEmpty);
  const header = 'session_id\tdragon\tkind\tplanned_min\tstarted_at_utc\tutc_offset_min\tended_at_utc\toutcome\txp\tfocus_min\tpaused_s';
  const lines = rows.map((r) =>
    [
      r.id,
      r.dragon_name ?? '',
      r.kind,
      r.planned_minutes,
      new Date(r.started_at).toISOString(),
      r.utc_offset_min,
      new Date(r.ended_at).toISOString(),
      r.outcome,
      r.xp_awarded,
      r.focus_minutes,
      Math.round(r.paused_ms / 1000),
    ].join('\t'),
  );
  await Share.share({ title: 'clutch-sessions.tsv', message: [header, ...lines].join('\n') });
}

export default function Dragons() {
  const { dragons, current, scan, say, setCurrent } = useClutch();
  // The one in the nest comes first, on a big tile.
  const others = dragons.filter((d) => d.id !== current?.id);

  const tileProps = (d: Dragon) => ({
    dragon: d,
    onPress: () => router.push({ pathname: '/custom/[id]', params: { id: d.id } }),
    onLongPress: () => setCurrent(d.id),
  });

  return (
    <Screen scroll edges={['top']}>
      <T variant="title" accessibilityRole="header" style={styles.title}>
        {t.dragons.title}
      </T>
      {current ? <BigTile {...tileProps(current)} /> : null}
      <View style={styles.grid}>
        {others.map((d) => (
          <SmallTile key={d.id} {...tileProps(d)} />
        ))}
      </View>
      {dragons.length ? (
        <T variant="small" style={styles.note}>
          {t.dragons.help}
        </T>
      ) : null}

      <Button label={t.dragons.connect} onPress={() => (Platform.OS === 'ios' ? scan() : say(t.dragons.connectHint))} />
      <T variant="small" style={styles.note}>
        {t.dragons.another} {t.dragons.anotherBody}
      </T>
      <Button variant="quiet" small label={t.backup.open} onPress={() => router.push('/backup')} />
      <Button variant="quiet" small label={t.dragons.export} onPress={() => exportSessions(say)} />
      <Button variant="quiet" small label={t.setup.title} onPress={() => router.push('/setup')} />
    </Screen>
  );
}

type TileProps = { dragon: Dragon; onPress: () => void; onLongPress: () => void };

const a11yLabel = (d: Dragon) => `${labelOf(d)}, ${t.dragons.level(levelForXp(d.xp))}`;

function BigTile({ dragon: d, onPress, onLongPress }: TileProps) {
  const { width } = useWindowDimensions();
  const type = t.custom.types[d.sessionType ?? 'anything'];
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityState={{ selected: true }} accessibilityLabel={a11yLabel(d)}>
      <Tile background={kindOf(d.kind).tile} style={styles.big}>
        <View style={styles.bigText}>
          <T variant="headline" numberOfLines={2} adjustsFontSizeToFit>
            {labelOf(d)}
          </T>
          <T variant="label">{t.dragons.level(levelForXp(d.xp))}</T>
          <T variant="small" style={styles.ink}>
            {t.dragons.rowMeta(type, d.defaultMinutes)}
          </T>
          <View style={styles.flex} />
          <ProgressBar fraction={levelProgress(d.xp).fraction} height={14} track={colors.white} />
        </View>
        <View style={styles.bigArt}>
          <Sprite sprite={lookSprite(d)} scale={20} maxWidth={(width - 40) * 0.56} maxHeight={208} />
        </View>
      </Tile>
    </Pressable>
  );
}

function SmallTile({ dragon: d, onPress, onLongPress }: TileProps) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={a11yLabel(d)} style={styles.cell}>
      <Tile background={kindOf(d.kind).tile} style={styles.small}>
        <T variant="heading" numberOfLines={1} adjustsFontSizeToFit>
          {labelOf(d)}
        </T>
        <T variant="label">{t.dragons.level(levelForXp(d.xp))}</T>
        <View style={styles.smallArt}>
          <Sprite sprite={lookSprite(d)} scale={20} maxWidth={132} maxHeight={116} />
        </View>
        <ProgressBar fraction={levelProgress(d.xp).fraction} height={10} track={colors.white} />
      </Tile>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  ink: { color: colors.ink },
  title: { marginHorizontal: 4, marginBottom: 6 },
  note: { marginHorizontal: 4 },
  big: { height: 236, flexDirection: 'row', gap: 0, paddingRight: 8 },
  bigText: { flex: 1, gap: 2 },
  bigArt: { alignItems: 'center', justifyContent: 'flex-end' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '48%', flexGrow: 1, maxWidth: '50%' },
  small: { height: 226, padding: 18, gap: 0 },
  smallArt: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 },
});
