import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { colors, radius, space } from '@/theme';

/** The white part that slides over a picture, with round corners at the top. */
export function Sheet({ style, ...rest }: Omit<ViewProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return <View {...rest} style={[styles.sheet, style]} />;
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    marginTop: -radius.sheet,
    paddingHorizontal: space.l,
    paddingTop: space.l,
    gap: 14,
  },
});
