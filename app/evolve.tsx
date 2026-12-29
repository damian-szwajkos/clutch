import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { kindOf, STAGE_NAMES, stageSprite, whoOf } from '@/content/dragons';
import { t } from '@/content/texts';
import type { Stage } from '@/domain/progress';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { Confetti } from '@/ui/Confetti';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/** Levels 10, 15 and 30. Level 5 uses Hatch. */
export default function Evolve() {
  const colors = useColors();
  const styles = useStyles();
  const { id, stage } = useLocalSearchParams<{ id: string; stage: Stage }>();
  const { dragons } = useClutch();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [room, setRoom] = useState(0);
  const dragon = dragons.find((d) => d.id === id);
  if (!dragon || !stage) return <View style={styles.fill} />;
  const name = whoOf(dragon);

  return (
    <View style={[styles.fill, { backgroundColor: colors[kindOf(dragon.kind).tile] }]}>
      <Confetti />
      <View style={[styles.art, { marginTop: insets.top }]} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
        {room > 0 ? (
          <Sprite sprite={stageSprite(dragon.kind, stage, dragon.sex)} scale={20} maxHeight={room - 2 * space.l} maxWidth={width * 0.86} alive />
        ) : null}
      </View>
      <View style={[styles.body, { paddingBottom: insets.bottom + space.s }]}>
        <T variant="title" accessibilityRole="header">
          {t.evolve.title(name, STAGE_NAMES[stage])}
        </T>
        <Button variant="dark" label={t.evolve.meet(name)} onPress={() => router.replace('/')} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: { flex: 1, backgroundColor: colors.surface },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space.l, gap: space.l },
}));
