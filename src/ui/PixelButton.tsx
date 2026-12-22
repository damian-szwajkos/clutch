import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, pixel } from '@/theme';

type Variant = 'primary' | 'lcd' | 'focus' | 'quiet';

const PALETTE: Record<Variant, { face: string; strip: string; text: string; border: string }> = {
  primary: { face: colors.orange, strip: colors.orangeDark, text: colors.ink, border: colors.ink },
  lcd: { face: colors.lcdInk, strip: colors.lcdInk, text: colors.lcd, border: colors.lcdInk },
  focus: { face: colors.focusInk, strip: colors.lcdMid, text: colors.focusSky, border: colors.focusSky },
  quiet: { face: colors.white, strip: colors.grey, text: colors.ink, border: colors.ink },
};

type Props = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  variant?: Variant;
  style?: StyleProp<ViewStyle>;
  /** Smaller text for secondary buttons. */
  small?: boolean;
  accessibilityHint?: string;
  /** When the label is only a sign, such as an arrow. */
  accessibilityLabel?: string;
};

/**
 * Orange with ink text and a 5 px darker strip along the bottom. When
 * pressed it moves down 3 px and the strip shrinks. At least 56 high.
 */
export function PixelButton({ label, onPress, disabled, variant = 'primary', style, small, accessibilityHint, accessibilityLabel }: Props) {
  const p = PALETTE[variant];
  const b = pixel.border;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={[{ minHeight: small ? 44 : pixel.buttonMinHeight, opacity: disabled ? 0.5 : 1 }, style]}
    >
      {({ pressed }) => {
        const strip = pressed ? pixel.buttonStrip - pixel.buttonPress : pixel.buttonStrip;
        return (
          <View style={[styles.outer, { paddingTop: pressed ? pixel.buttonPress : 0 }]}>
            <View style={[styles.border, { backgroundColor: p.border, padding: b }]}>
              <View style={[styles.face, { backgroundColor: p.face, minHeight: (small ? 44 : pixel.buttonMinHeight) - 2 * b - pixel.buttonStrip }]}>
                <Text style={[styles.label, { color: p.text, fontSize: small ? 20 : 29 }]} numberOfLines={1}>
                  {label}
                </Text>
              </View>
              <View style={{ height: strip, backgroundColor: p.strip }} />
            </View>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  border: { flex: 1 },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  label: { fontFamily: fonts.pixel, lineHeight: 32, textAlign: 'center' },
});
