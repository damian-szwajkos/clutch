import { router } from 'expo-router';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import ClutchNative from 'clutch-native';
import { kindOf, labelOf, lookSprite } from '@/content/dragons';
import { focusTypeName, t } from '@/content/texts';
import type { Dragon } from '@/db/repo';
import { levelForXp } from '@/domain/progress';
import { levelProgress } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { ProgressBar } from '@/ui/Progress';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

export default function Dragons() {
  const styles = useStyles();
  const { dragons, current, scan, say, setCurrent } = useClutch();
  const connect = () => {
    if (ClutchNative.isFreeBuild()) router.push('/dev');
    else if (Platform.OS === 'ios') void scan();
    else say(t.dragons.connectHint);
  };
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

      <Button label={t.dragons.connect} onPress={connect} />
      <T variant="small" style={styles.note}>
        {t.dragons.another} {t.dragons.anotherBody}
      </T>
    </Screen>
  );
}

type TileProps = { dragon: Dragon; onPress: () => void; onLongPress: () => void };

const a11yLabel = (d: Dragon) => `${labelOf(d)}, ${t.dragons.level(levelForXp(d.xp))}, ${t.dragons.rowMeta(focusTypeName(d.sessionType), d.defaultMinutes)}`;

function BigTile({ dragon: d, onPress, onLongPress }: TileProps) {
  const colors = useColors();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const type = focusTypeName(d.sessionType);
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityState={{ selected: true }} accessibilityLabel={a11yLabel(d)}>
      <Tile background={colors[kindOf(d.kind).tile]} style={styles.big}>
        <View style={styles.bigText}>
          <T variant="headline" numberOfLines={2} adjustsFontSizeToFit>
            {labelOf(d)}
          </T>
          <T variant="label">{t.dragons.level(levelForXp(d.xp))}</T>
          <T variant="small" style={styles.ink}>
            {t.dragons.rowMeta(type, d.defaultMinutes)}
          </T>
          <View style={styles.flex} />
          <ProgressBar fraction={levelProgress(d.xp).fraction} height={14} track={colors.surface} />
        </View>
        <View style={styles.bigArt}>
          <Sprite sprite={lookSprite(d)} scale={20} maxWidth={(width - 40) * 0.56} maxHeight={208} />
        </View>
      </Tile>
    </Pressable>
  );
}

function SmallTile({ dragon: d, onPress, onLongPress }: TileProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={a11yLabel(d)} style={styles.cell}>
      <Tile background={colors[kindOf(d.kind).tile]} style={styles.small}>
        <T variant="heading" numberOfLines={1} adjustsFontSizeToFit>
          {labelOf(d)}
        </T>
        <T variant="label">{t.dragons.level(levelForXp(d.xp))}</T>
        {/* A long focus type of the user's own is cut short, never the time. */}
        <View style={styles.meta}>
          <T variant="small" numberOfLines={1} style={styles.metaType}>
            {focusTypeName(d.sessionType)}
          </T>
          <T variant="small" style={styles.ink}>
            {t.dragons.metaTime(d.defaultMinutes)}
          </T>
        </View>
        <View style={styles.smallArt}>
          <Sprite sprite={lookSprite(d)} scale={20} maxWidth={132} maxHeight={116} />
        </View>
        <ProgressBar fraction={levelProgress(d.xp).fraction} height={10} track={colors.surface} />
      </Tile>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  ink: { color: colors.ink },
  title: { marginHorizontal: 4, marginBottom: 6 },
  note: { marginHorizontal: 4 },
  big: { height: 236, flexDirection: 'row', gap: 0, paddingRight: 8 },
  bigText: { flex: 1, gap: 2 },
  bigArt: { alignItems: 'center', justifyContent: 'flex-end' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '48%', flexGrow: 1, maxWidth: '50%' },
  small: { minHeight: 246, flexGrow: 1, padding: 18, gap: 0 },
  meta: { flexDirection: 'row' },
  metaType: { color: colors.ink, flexShrink: 1 },
  smallArt: { flexGrow: 1, paddingTop: 6, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 },
}));
