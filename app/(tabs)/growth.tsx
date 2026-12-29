import { View } from 'react-native';
import { kindOf, STAGE_NAMES, stageOf, stageSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { levelForXp, xpForLevel } from '@/domain/progress';
import { STAGE_FROM_LEVEL, STAGE_ORDER } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { radius, space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/** The art grows with the stage. The stage the dragon is in is drawn bigger. */
const ART_HEIGHT = { egg: 76, sootling: 86, scorchet: 94, cindrake: 98, highwyrm: 104 } as const;
const HERE = 1.35;

/** All stages. Future stages are only a shadow. */
export default function Growth() {
  const colors = useColors();
  const styles = useStyles();
  const { current } = useClutch();
  const kind = current?.kind ?? 'ember';
  const xp = current?.xp ?? 0;
  const here = current ? stageOf(current) : 'egg';
  const hereIndex = STAGE_ORDER.indexOf(here);
  const level = levelForXp(xp);

  return (
    <Screen scroll edges={['top']} style={styles.list}>
      <T variant="title" accessibilityRole="header" style={styles.title}>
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
          <View
            key={stage}
            accessible
            accessibilityState={{ selected: isHere }}
            style={[styles.row, isHere && [styles.here, { backgroundColor: colors[kindOf(kind).tile] }]]}
          >
            <View style={styles.art}>
              <Sprite
                sprite={stageSprite(kind, stage, current?.sex ?? null)}
                maxWidth={124}
                maxHeight={ART_HEIGHT[stage] * (isHere ? HERE : 1)}
                tint={future ? colors.shadow : undefined}
              />
            </View>
            <View style={styles.text}>
              <T variant="heading" style={isHere && styles.hereName}>
                {STAGE_NAMES[stage]}
              </T>
              <T variant="label">{t.growth.levels(from, nextFrom)}</T>
              <T variant="small" style={isHere && styles.hereText}>
                {detail}
              </T>
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { gap: 2 },
  title: { marginHorizontal: 4, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 108, borderRadius: radius.tile, paddingHorizontal: 14 },
  here: { minHeight: 148, paddingVertical: 8 },
  art: { width: 124, alignItems: 'center' },
  text: { flex: 1, gap: 1 },
  hereName: { fontSize: 26, lineHeight: 30 },
  hereText: { color: colors.ink },
}));
