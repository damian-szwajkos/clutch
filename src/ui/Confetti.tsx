import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from '@/ui/theme';

/** x and radius in points for a 390 wide phone, y from the top of the art. */
const DOTS: readonly [x: number, y: number, r: number, teal?: 1][] = [
  [48, 96, 13, 1],
  [338, 84, 20],
  [300, 150, 8, 1],
  [76, 176, 8],
  [30, 300, 17],
  [362, 270, 13, 1],
  [350, 410, 9],
  [38, 430, 10, 1],
  [196, 64, 8],
];

/** Dots behind a dragon on the screens that celebrate. Decoration only. */
export function Confetti() {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const s = width / 390;
  // On a low phone the lowest dots would sit behind the text.
  const dots = DOTS.filter(([, y]) => y * s < height * 0.52);
  return (
    <View style={styles.dots} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={width} height={460 * s}>
      {dots.map(([x, y, r, teal]) => (
        <Circle key={`${x}-${y}`} cx={x * s} cy={y * s} r={r * s} fill={teal ? colors.teal : colors.white} />
      ))}
    </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ dots: { position: 'absolute', top: 0, left: 0 } });
