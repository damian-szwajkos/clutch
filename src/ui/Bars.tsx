import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';
import { T } from './Text';

type Props = {
  values: readonly number[];
  /** One per bar; an empty string leaves the bar without a label. */
  labels: readonly string[];
  /** The number above each bar that isn't zero. */
  showValues?: boolean;
  /** Bar whose label is marked, such as today. */
  highlight?: number | null;
  height?: number;
  gap?: number;
  accessibilityLabel: string;
};

/** A small bar chart in one colour, starting at zero. The tallest bar fills the height. */
export function Bars({ values, labels, showValues, highlight = null, height = 120, gap = 8, accessibilityLabel }: Props) {
  const max = Math.max(1, ...values);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={[styles.plot, { gap }]}>
        {values.map((v, i) => (
          <View key={i} style={styles.column}>
            {showValues && v > 0 ? (
              <T variant="small" numberOfLines={1}>
                {v}
              </T>
            ) : null}
            {v > 0 ? <View style={[styles.bar, { height: Math.max(3, Math.round((v / max) * height)) }]} /> : null}
          </View>
        ))}
      </View>
      <View style={[styles.labels, { gap }]}>
        {labels.map((label, i) => (
          <View key={i} style={[styles.label, i === highlight && styles.marked]}>
            {label ? (
              <View style={styles.labelText}>
                <T variant="small" numberOfLines={1}>
                  {label}
                </T>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 3, borderBottomColor: colors.ink, paddingTop: 4 },
  column: { flex: 1, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 32, backgroundColor: colors.teal },
  labels: { flexDirection: 'row', marginTop: 4, height: 20 },
  label: { flex: 1, alignItems: 'center' },
  marked: { backgroundColor: colors.yellow },
  /** Wider than its bar, so an hour label isn't cut. */
  labelText: { width: 44, alignItems: 'center' },
});
