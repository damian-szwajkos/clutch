import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/theme';

type Props = {
  count: number;
  filled: number;
  fill?: string;
  empty?: string;
  border?: string;
  height?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** A row of blocks, e.g. the egg's four steps, the countdown, or focus minutes. */
export function ProgressBlocks({
  count,
  filled,
  fill = colors.orange,
  empty = colors.white,
  border = colors.ink,
  height = 14,
  gap = 6,
  style,
  accessibilityLabel,
}: Props) {
  return (
    <View
      style={[styles.row, { gap }, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: count, now: Math.min(filled, count) }}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[styles.block, { height, borderColor: border, backgroundColor: i < filled ? fill : empty }]}
        />
      ))}
    </View>
  );
}

/** A continuous bar with an ink outline, for XP inside a level. */
export function XpBar({ fraction, fill = colors.teal, style }: { fraction: number; fill?: string; style?: StyleProp<ViewStyle> }) {
  const pct = Math.max(0, Math.min(1, fraction)) * 100;
  return (
    <View style={[styles.bar, style]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <View style={{ width: `${pct}%`, backgroundColor: fill, height: '100%' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  block: { flex: 1, borderWidth: 2 },
  bar: { height: 22, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.white, overflow: 'hidden' },
});
