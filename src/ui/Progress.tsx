import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { makeStyles, useColors } from '@/ui/theme';

type StepsProps = { count: number; filled: number; accessibilityLabel?: string };

/** A bar in separate parts, for the egg's four steps to hatching. */
export function Steps({ count, filled, accessibilityLabel }: StepsProps) {
  const styles = useStyles();
  return (
    <View
      style={styles.steps}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: count, now: Math.min(filled, count) }}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.step, i < filled && styles.stepDone]} />
      ))}
    </View>
  );
}

type BarProps = { fraction: number; height?: number; fill?: string; track?: string; style?: StyleProp<ViewStyle> };

/** A round bar, for XP inside a level. */
export function ProgressBar({ fraction, height = 18, fill, track, style }: BarProps) {
  const colors = useColors();
  const pct = Math.max(0, Math.min(1, fraction)) * 100;
  return (
    <View
      style={[{ height, borderRadius: height / 2, backgroundColor: track ?? colors.track, overflow: 'hidden' }, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
    >
      {pct > 0 ? <View style={{ width: `${pct}%`, minWidth: height, height, borderRadius: height / 2, backgroundColor: fill ?? colors.teal }} /> : null}
    </View>
  );
}

type RingProps = {
  size: number;
  stroke: number;
  /** 0 to 1, drawn clockwise from the top. */
  fraction: number;
  track: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** A ring around its children, for the timer and the countdown. */
export function Ring({ size, stroke, fraction, track, children, style }: RingProps) {
  const colors = useColors();
  const styles = useStyles();
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <View style={[styles.ring, { width: size, height: size }, style]}>
      <Svg width={size} height={size} style={styles.ringArt}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {f > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.orange}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={[length * f, length]}
            fill="none"
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, height: 18, borderRadius: 9, backgroundColor: colors.track },
  stepDone: { backgroundColor: colors.teal },
  ring: { alignItems: 'center', justifyContent: 'center' },
  ringArt: { position: 'absolute', top: 0, left: 0, transform: [{ rotate: '-90deg' }] },
}));
