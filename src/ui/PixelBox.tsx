import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { colors, pixel } from '@/theme';

type Props = PropsWithChildren<
  Omit<ViewProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  background?: string;
  borderColor?: string;
  /** Border width; the corner pixels (border x border) stay empty. */
  border?: number;
}
>;

/**
 * Pixel border: a solid line on all four sides with the corner pixels
 * missing. No rounded corners, no soft shadows.
 */
export function PixelBox({
  children,
  style,
  background = colors.white,
  borderColor = colors.ink,
  border = pixel.border,
  ...rest
}: Props) {
  const b = border;
  return (
    <View {...rest} style={[{ padding: b }, style]}>
      <View style={[StyleSheet.absoluteFill, { top: b, bottom: b, backgroundColor: background }]} />
      <View style={[StyleSheet.absoluteFill, { left: b, right: b, backgroundColor: background }]} />
      <View style={[styles.edge, { top: 0, left: b, right: b, height: b, backgroundColor: borderColor }]} />
      <View style={[styles.edge, { bottom: 0, left: b, right: b, height: b, backgroundColor: borderColor }]} />
      <View style={[styles.edge, { left: 0, top: b, bottom: b, width: b, backgroundColor: borderColor }]} />
      <View style={[styles.edge, { right: 0, top: b, bottom: b, width: b, backgroundColor: borderColor }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute' },
});
