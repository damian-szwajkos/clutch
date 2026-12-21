import { Text, type TextProps } from 'react-native';
import { type as typeScale } from '@/theme';

type Variant = keyof typeof typeScale;

/** Text in one of the brief's sizes: Jersey 10 for titles, Onest for the rest. */
export function T({ variant = 'text', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[typeScale[variant], style]} maxFontSizeMultiplier={1.4} />;
}
