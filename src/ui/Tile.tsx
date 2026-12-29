import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { radius } from '@/theme';
import { useColors } from '@/ui/theme';

type Props = Omit<ViewProps, 'style'> & { style?: StyleProp<ViewStyle>; background?: string };

/** A rounded block of colour. No border and no shadow. */
export function Tile({ style, background, ...rest }: Props) {
  const colors = useColors();
  return <View {...rest} style={[styles.tile, { backgroundColor: background ?? colors.soft }, style]} />;
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.tile, padding: 20, gap: 12, overflow: 'hidden' },
});
