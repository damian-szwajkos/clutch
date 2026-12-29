import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, type Colors } from '@/theme';
import { useColors } from '@/ui/theme';

/**
 * primary: the one main action. dark: main action on a colour. light: secondary on
 * a tile. quiet: secondary on the page. onNight and night: main and secondary
 * action on the night sky. plain: text only.
 */
type Variant = 'primary' | 'dark' | 'light' | 'quiet' | 'night' | 'onNight' | 'plain';

const palette = (colors: Colors): Record<Variant, { face: string; text: string }> => ({
  primary: { face: colors.orange, text: colors.onAccent },
  dark: { face: colors.ink, text: colors.surface },
  light: { face: colors.surface, text: colors.ink },
  quiet: { face: colors.soft, text: colors.ink },
  night: { face: colors.nightSoft, text: colors.white },
  onNight: { face: colors.white, text: colors.onAccent },
  plain: { face: 'transparent', text: colors.ink },
});

type Props = {
  label: string;
  /** A smaller second line. */
  detail?: string;
  onPress?: () => void;
  disabled?: boolean;
  variant?: Variant;
  style?: StyleProp<ViewStyle>;
  /** Lower, with smaller text, for secondary buttons. */
  small?: boolean;
  /** For a choice between buttons. */
  selected?: boolean;
  accessibilityHint?: string;
  /** When the label is only a sign, such as an arrow. */
  accessibilityLabel?: string;
};

/** A pill, 60 high (44 when small). It shrinks a little while pressed. */
export function Button({ label, detail, onPress, disabled, variant = 'primary', style, small, selected, accessibilityHint, accessibilityLabel }: Props) {
  const colors = useColors();
  const p = disabled ? { face: colors.track, text: colors.muted } : palette(colors)[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (detail ? `${label}, ${detail}` : label)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, selected }}
      style={({ pressed }) => [
        styles.pill,
        small ? styles.small : styles.big,
        { backgroundColor: p.face },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.label, small && styles.smallLabel, { color: p.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
      {detail ? (
        <Text style={[styles.detail, { color: p.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.4}>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 60, borderRadius: 30, paddingHorizontal: 24, paddingVertical: 6 },
  small: { minHeight: 44, borderRadius: 22, paddingHorizontal: 18 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  label: { fontFamily: fonts.heading, fontSize: 21, lineHeight: 26, textAlign: 'center' },
  detail: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 19, textAlign: 'center' },
  smallLabel: { fontSize: 17, lineHeight: 22 },
});
