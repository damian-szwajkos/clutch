import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STAGE_NAMES, stageSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import type { Stage } from '@/domain/progress';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelButton } from '@/ui/PixelButton';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

const RAYS = 12;

/** Levels 10, 15 and 30. Level 5 uses Hatch. */
export default function Evolve() {
  const { id, stage } = useLocalSearchParams<{ id: string; stage: Stage }>();
  const { dragons } = useClutch();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dragon = dragons.find((d) => d.id === id);
  if (!dragon || !stage) return <View style={styles.fill} />;
  const name = dragon.name ?? '';
  const size = width * 1.6;

  return (
    <View style={styles.fill}>
      <View style={[styles.burst, { paddingTop: insets.top }]}>
        {Array.from({ length: RAYS }, (_, i) => (
          <View
            key={i}
            style={[
              styles.ray,
              {
                width: size,
                height: size / RAYS,
                transform: [{ rotate: `${(180 / RAYS) * i}deg` }],
                backgroundColor: i % 2 ? colors.orange : colors.ink,
              },
            ]}
          />
        ))}
        <View style={[styles.sun, { width: width * 0.7, height: width * 0.7 }]} />
        <Sprite sprite={stageSprite(dragon.kind, stage, dragon.sex)} maxHeight={260} maxWidth={width * 0.8} bob />
      </View>
      <View style={[styles.body, { paddingBottom: insets.bottom + space.m }]}>
        <T variant="pixel44" style={styles.white} accessibilityRole="header">
          {t.evolve.title(name, STAGE_NAMES[stage])}
        </T>
        <View style={styles.fillSpace} />
        <PixelButton label={t.evolve.meet(name)} onPress={() => router.replace('/')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ink },
  fillSpace: { flex: 1 },
  burst: { flex: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.ink },
  ray: { position: 'absolute' },
  sun: { position: 'absolute', backgroundColor: colors.yellow },
  body: { flex: 2, padding: space.l, gap: space.m, borderTopWidth: 3, borderTopColor: colors.yellow },
  white: { color: colors.white },
});
