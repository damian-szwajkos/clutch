import { Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useColors } from '@/ui/theme';

const TEETH = 8;

/** A gear around the middle of a 24 by 24 icon. */
const GEAR = `${Array.from({ length: TEETH }, (_, i) =>
  [
    [7, -0.3],
    [9.8, -0.17],
    [9.8, 0.17],
    [7, 0.3],
  ].map(([r, turn]) => {
    const a = ((i + turn) / TEETH) * 2 * Math.PI;
    return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
  }),
)
  .flat()
  .map((p, i) => (i ? `L${p}` : `M${p}`))
  .join('')}z`;

const PATHS = { settings: GEAR, back: 'M15 5l-7 7 7 7' } as const;

type Props = { icon: keyof typeof PATHS; label: string; onPress: () => void; background?: string };

/** A round button with only an icon. `label` is what VoiceOver and TalkBack say. */
export function IconButton({ icon, label, onPress, background }: Props) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.round, { backgroundColor: background ?? colors.surface }, pressed && styles.pressed]}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d={PATHS[icon]} stroke={colors.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        {icon === 'settings' ? <Circle cx={12} cy={12} r={2.8} stroke={colors.ink} strokeWidth={2.2} /> : null}
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
