import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { kindOf, labelOf, lookSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import type { Dragon } from '@/db/repo';
import { levelForXp } from '@/domain/progress';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { Sprite } from './Sprite';
import { T } from './Text';
import { Tile } from './Tile';

type Props = {
  visible: boolean;
  dragons: readonly Dragon[];
  currentId: string | null;
  onPick: (id: string) => void;
  onClose: () => void;
};

/** Every egg and dragon, to choose the one in the nest. */
export function DragonPicker({ visible, dragons, currentId, onPick, onClose }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <Sheet style={{ paddingBottom: insets.bottom + space.m }}>
          <T variant="headline" accessibilityRole="header">
            {t.nest.pickTitle}
          </T>
          <ScrollView style={{ maxHeight: height * 0.5, flexGrow: 0 }} contentContainerStyle={styles.grid}>
            {dragons.map((d) => {
              const here = d.id === currentId;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => onPick(d.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: here }}
                  accessibilityLabel={`${labelOf(d)}, ${t.dragons.level(levelForXp(d.xp))}`}
                  style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
                >
                  <Tile background={colors[kindOf(d.kind).tile]} style={styles.tile}>
                    <View style={styles.art}>
                      <Sprite sprite={lookSprite(d)} scale={20} maxWidth={84} maxHeight={76} />
                    </View>
                    <T variant="label" numberOfLines={1} style={styles.center}>
                      {labelOf(d)}
                    </T>
                    <T variant="small" numberOfLines={1} style={[styles.center, styles.ink]}>
                      {here ? t.dragons.current : t.dragons.level(levelForXp(d.xp))}
                    </T>
                  </Tile>
                </Pressable>
              );
            })}
          </ScrollView>
          <Button variant="plain" small label={t.common.cancel} onPress={onClose} />
        </Sheet>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  scrim: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '31%' },
  pressed: { opacity: 0.8 },
  tile: { paddingHorizontal: 8, paddingVertical: 12, gap: 0 },
  art: { height: 80, alignItems: 'center', justifyContent: 'flex-end', marginBottom: 6 },
  center: { textAlign: 'center' },
  ink: { color: colors.ink },
}));
