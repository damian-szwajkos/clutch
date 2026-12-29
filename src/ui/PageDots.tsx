import { Pressable, View } from 'react-native';
import { t } from '@/content/texts';
import { makeStyles } from '@/ui/theme';
import { T } from './Text';

/** More than this is a number, because dots would be too many to count. */
const MAX_DOTS = 8;

type Props = { count: number; index: number; onPress: () => void };

/** Shows that there are more dragons to swipe to. A press opens the picker. */
export function PageDots({ count, index, onPress }: Props) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={t.nest.pickTitle}
      accessibilityValue={{ text: t.nest.position(index + 1, count) }}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      {count <= MAX_DOTS ? (
        Array.from({ length: count }, (_, i) => <View key={i} style={[styles.dot, i === index && styles.here]} />)
      ) : (
        <T variant="label">{t.nest.position(index + 1, count)}</T>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: { minHeight: 28, borderRadius: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surface },
  pressed: { opacity: 0.8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.shadow },
  here: { width: 20, backgroundColor: colors.ink },
}));
