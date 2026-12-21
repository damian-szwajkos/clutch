import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ClutchNative from 'clutch-native';
import { lookSprite, stageOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { blockListApps, effectiveBlockListId } from '@/db/repo';
import { DEFAULT_BLOCK_LIST_ID } from '@/db/schema';
import { COUNTDOWN_SECONDS, SESSION_LENGTHS } from '@/domain/rules';
import { countdownRemainingMs } from '@/domain/session';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { ProgressBlocks } from '@/ui/ProgressBlocks';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

export default function Start() {
  const { tap, dragons, dispatch } = useClutch();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now());
  const [listCount, setListCount] = useState<number | null>(null);

  const dragon = tap.kind === 'countdown' ? dragons.find((d) => d.id === tap.dragonId) : undefined;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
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
  const listName = (dragon.blockListId ?? DEFAULT_BLOCK_LIST_ID) === DEFAULT_BLOCK_LIST_ID ? t.blockList.defaultName : dragon.name ?? '';

  return (
    <View style={styles.fill}>
      <View style={[styles.top, { paddingTop: insets.top + space.m }]}>
        <Sprite sprite={lookSprite(dragon)} maxHeight={150} maxWidth={220} bob={stageOf(dragon) !== 'egg'} />
      </View>
      <View style={[styles.body, { paddingBottom: insets.bottom + space.m }]}>
        <T variant="pixel34" accessibilityLiveRegion="polite">
          {t.start.title(tap.minutes, seconds)}
        </T>
        <ProgressBlocks count={COUNTDOWN_SECONDS} filled={seconds} height={12} />

        <View style={styles.grid}>
          {SESSION_LENGTHS.map((m) => {
            const selected = m === tap.minutes;
            return (
              <Pressable
                key={m}
                style={styles.cell}
                onPress={() => dispatch({ type: 'chooseLength', minutes: m, at: Date.now() })}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${m} minutes, ${t.start.lengthXp(m)}`}
              >
                <PixelBox background={selected ? colors.yellow : colors.white} style={styles.cellBox}>
                  <T variant="pixel29">{t.common.minutes(m)}</T>
                  <T variant="small">{t.start.lengthXp(m)}</T>
                </PixelBox>
              </Pressable>
            );
          })}
        </View>

        <PixelBox style={styles.rows}>
          <View style={styles.row}>
            <T variant="label">{t.start.blockList}</T>
            <T variant="small">{listCount === null ? '' : t.start.blockListValue(listName, listCount)}</T>
          </View>
          <View style={[styles.row, styles.rowLine]}>
            <T variant="label">{t.start.stillGetsThrough}</T>
            <T variant="small">{t.start.stillGetsThroughValue}</T>
          </View>
        </PixelBox>

        <T variant="small">{t.start.note}</T>
        <View style={styles.fill} />
        <PixelButton label={t.start.startNow} onPress={() => dispatch({ type: 'startNow', at: Date.now() })} />
        <Pressable
          onPress={() => dispatch({ type: 'cancelCountdown' })}
          accessibilityRole="button"
          style={styles.cancel}
        >
          <T variant="textBold">{t.start.cancel}</T>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  top: { backgroundColor: colors.sky, alignItems: 'center', paddingBottom: space.m, borderBottomWidth: 3, borderBottomColor: colors.ink },
  body: { flex: 1, padding: space.l, gap: space.m },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  cell: { width: '48%', flexGrow: 1 },
  cellBox: { paddingHorizontal: 12, paddingVertical: 8 },
  rows: { paddingHorizontal: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, gap: space.s },
  rowLine: { borderTopWidth: 2, borderTopColor: colors.paper },
  cancel: { alignItems: 'center', paddingVertical: 8 },
});
