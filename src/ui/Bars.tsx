import { StyleSheet, View } from 'react-native';
import { useColors } from '@/ui/theme';
import { T } from './Text';

type Props = {
  values: readonly number[];
  /** One per bar; an empty string leaves the bar without a label. */
  labels: readonly string[];
  /** The number above each bar that isn't zero. */
  showValues?: boolean;
  /** The bar that is marked, such as today. */
  highlight?: number | null;
  height?: number;
  gap?: number;
  /** White bars, for a dark tile. */
  onDark?: boolean;
  accessibilityLabel: string;
};

/** A small bar chart in one colour, starting at zero. The tallest bar fills the height. */
export function Bars({ values, labels, showValues, highlight = null, height = 118, gap = 6, onDark, accessibilityLabel }: Props) {
  const colors = useColors();
  const max = Math.max(1, ...values);
  const text = { color: onDark ? colors.white : colors.muted };
  const bar = onDark ? colors.white : colors.teal;
  const none = onDark ? 'rgba(255,255,255,0.22)' : colors.track;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={[styles.plot, { gap }]}>
        {values.map((v, i) => (
          <View key={i} style={styles.column}>
            {showValues && v > 0 ? (
              <T variant="label" numberOfLines={1} style={text}>
                {v}
              </T>
            ) : null}
            <View
              style={[
                styles.bar,
                v > 0
                  ? { height: Math.max(8, Math.round((v / max) * height)), backgroundColor: i === highlight ? colors.orange : bar }
                  : { height: 6, backgroundColor: none },
                values.length > 7 && styles.thin,
              ]}
            />
          </View>
        ))}
      </View>
      <View style={[styles.labels, { gap }]}>
        {labels.map((label, i) => (
          <View key={i} style={styles.label}>
            {label ? (
              <View style={styles.labelText}>
                <T variant={i === highlight ? 'textBold' : 'small'} numberOfLines={1} style={[styles.labelSize, text]}>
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
  plot: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, alignItems: 'center', gap: 4 },
  bar: { width: '100%', maxWidth: 30, borderRadius: 10 },
  thin: { borderRadius: 4 },
  labels: { flexDirection: 'row', marginTop: 6 },
  label: { flex: 1, alignItems: 'center' },
  labelSize: { fontSize: 14, lineHeight: 19 },
  /** Wider than its bar, so an hour label isn't cut. */
  labelText: { width: 44, alignItems: 'center' },
});
