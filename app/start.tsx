import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ClutchNative from 'clutch-native';
import { dragonName, kindOf, lookSprite, stageOf, whoOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { blockListApps, effectiveBlockListId } from '@/db/repo';
import { DEFAULT_BLOCK_LIST_ID } from '@/db/schema';
import { COUNTDOWN_SECONDS, SESSION_LENGTHS } from '@/domain/rules';
import { countdownRemainingMs } from '@/domain/session';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { Ring } from '@/ui/Progress';
import { Sheet } from '@/ui/Sheet';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/** Height of the sheet with everything on it. The dragon gets the rest. */
const SHEET = 500;

export default function Start() {
  const colors = useColors();
  const styles = useStyles();
  const { tap, dragons, dispatch } = useClutch();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  const [listCount, setListCount] = useState<number | null>(null);

  const dragon = tap.kind === 'countdown' ? dragons.find((d) => d.id === tap.dragonId) : undefined;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 50);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!dragon) return;
    const listId = effectiveBlockListId(dragon);
    if (Platform.OS === 'ios') setListCount(ClutchNative.pickedCount(listId));
    else blockListApps(listId).then((a) => setListCount(a.length));
  }, [dragon]);

  if (tap.kind === 'running') return <Redirect href="/focus" />;
  if (tap.kind !== 'countdown' || !dragon) return <Redirect href="/" />;

  const remaining = countdownRemainingMs(tap, now);
  const seconds = Math.ceil(remaining / 1000);
  const ownList = (dragon.blockListId ?? DEFAULT_BLOCK_LIST_ID) !== DEFAULT_BLOCK_LIST_ID;
  const listName = ownList ? (dragonName(dragon) ?? '') : t.blockList.defaultName;
  const art = Math.max(110, Math.min(270, height - SHEET - insets.top - insets.bottom));

  return (
    <View style={[styles.fill, { backgroundColor: colors[kindOf(dragon.kind).tile] }]}>
      <View style={styles.top}>
        <Sprite sprite={lookSprite(dragon)} maxHeight={art} maxWidth={width * 0.68} alive={stageOf(dragon) !== 'egg'} style={styles.dragon} />
        <Ring size={92} stroke={8} fraction={remaining / (COUNTDOWN_SECONDS * 1000)} track={colors.apricotLight} style={[styles.count, { top: insets.top + space.s }]}>
          <T variant="title" accessibilityLabel={t.start.startsIn(seconds)} accessibilityLiveRegion="polite">
            {seconds}
          </T>
        </Ring>
      </View>
      <Sheet style={[styles.sheet, { paddingBottom: insets.bottom + space.s }]}>
        <T variant="headline" accessibilityRole="header">
          {t.start.title(whoOf(dragon), tap.minutes)}
        </T>

        <View style={styles.lengths}>
          {SESSION_LENGTHS.map((m) => (
            <Choice
              key={m}
              style={styles.flex}
              label={String(m)}
              detail={t.start.minutesShort}
              selected={m === tap.minutes}
              onPress={() => dispatch({ type: 'chooseLength', minutes: m, at: Date.now() })}
              accessibilityLabel={`${m} minutes, ${t.start.earnValue(m)}`}
            />
          ))}
        </View>

        <View style={styles.rows}>
          <Row label={t.start.blockList} value={ClutchNative.isFreeBuild() ? t.freeBuild.nothing : listCount === null ? '' : t.start.blockListValue(listName, listCount)} />
          <View style={styles.line} />
          <Row label={t.start.stillGetsThrough} value={t.start.stillGetsThroughValue} />
          <View style={styles.line} />
          <Row label={t.start.earn} value={t.start.earnValue(tap.minutes)} />
        </View>

        <View>
          <Button label={t.start.startNow} onPress={() => dispatch({ type: 'startNow', at: Date.now() })} />
          <Button variant="plain" small label={t.start.cancel} onPress={() => dispatch({ type: 'cancelCountdown' })} style={styles.cancel} />
        </View>
      </Sheet>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row} accessible>
      <T variant="textBold">{label}</T>
      <T style={styles.value} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: { flex: 1 },
  flex: { flex: 1 },
  top: { flex: 1, alignItems: 'flex-end', justifyContent: 'flex-end', paddingRight: space.m, paddingBottom: 26 },
  dragon: { marginRight: space.s },
  count: { position: 'absolute', left: space.l, backgroundColor: colors.surface, borderRadius: 46 },
  sheet: { gap: 18, marginTop: 0 },
  lengths: { flexDirection: 'row', gap: space.s },
  rows: { gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.m },
  value: { flexShrink: 1, color: colors.muted },
  line: { height: 2, backgroundColor: colors.soft },
  cancel: { marginTop: 6 },
}));
