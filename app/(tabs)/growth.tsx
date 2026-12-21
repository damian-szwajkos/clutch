import { StyleSheet, View } from 'react-native';
import { STAGE_NAMES, stageOf, stageSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { levelForXp, xpForLevel } from '@/domain/progress';
import { STAGE_FROM_LEVEL, STAGE_ORDER } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/** All stages. Future stages stay grey. */
export default function Growth() {
  const { current } = useClutch();
  const kind = current?.kind ?? 'ember';
  const xp = current?.xp ?? 0;
  const here = current ? stageOf(current) : 'egg';
  const hereIndex = STAGE_ORDER.indexOf(here);
  const level = levelForXp(xp);

  return (
    <Screen scroll edges={['top']}>
      <T variant="pixel44" accessibilityRole="header">
        {t.growth.title}
      </T>
      {STAGE_ORDER.map((stage, i) => {
        const from = STAGE_FROM_LEVEL[stage];
        const nextFrom = STAGE_ORDER[i + 1] ? STAGE_FROM_LEVEL[STAGE_ORDER[i + 1]] - 1 : null;
        const isHere = i === hereIndex;
        const future = i > hereIndex;
        const minutesToGo = Math.max(0, Math.ceil((xpForLevel(from) - xp) / 10));
        const detail = isHere
          ? stage === 'egg'
            ? t.growth.eggHint
            : t.growth.hereNow(level)
          : future
            ? t.growth.toGo(minutesToGo)
            : t.growth.passed;
        return (
          <PixelBox
            key={stage}
            background={isHere ? colors.yellow : colors.white}
            style={styles.row}
            accessibilityState={{ selected: isHere }}
          >
            <View style={styles.art}>
              <Sprite
                sprite={stageSprite(kind, stage, current?.sex ?? null)}
                maxWidth={64}
                maxHeight={56}
                tint={future ? colors.grey : undefined}
              />
            </View>
            <View style={styles.text}>
              <T variant="pixel29">{STAGE_NAMES[stage]}</T>
              <T variant="label">{t.growth.levels(from, nextFrom)}</T>
              <T variant="small">{detail}</T>
            </View>
          </PixelBox>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m },
  art: { width: 64, alignItems: 'center' },
  text: { flex: 1, gap: 2 },
});
