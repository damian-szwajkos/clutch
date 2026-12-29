import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { radius, space } from '@/theme';
import { makeStyles } from '@/ui/theme';

/** The white part that slides over a picture, with round corners at the top. */
export function Sheet({ style, ...rest }: Omit<ViewProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View {...rest} style={[styles.sheet, style]} />;
}

const useStyles = makeStyles((colors) => ({
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    marginTop: -radius.sheet,
    paddingHorizontal: space.l,
    paddingTop: space.l,
    gap: 14,
  },
}));
