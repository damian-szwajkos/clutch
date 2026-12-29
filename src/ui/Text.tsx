import { Text, type TextProps } from 'react-native';
import { type as typeScale } from '@/theme';
import { useColors } from '@/ui/theme';

type Variant = keyof typeof typeScale;

/** Text in one of the theme's sizes: Gabarito for titles, Figtree for the rest. */
export function T({ variant = 'text', style, ...rest }: TextProps & { variant?: Variant }) {
  const colors = useColors();
  return <Text {...rest} style={[typeScale[variant], { color: variant === 'small' ? colors.muted : colors.ink }, style]} maxFontSizeMultiplier={1.4} />;
}
