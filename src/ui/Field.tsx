import { TextInput, type TextInputProps } from 'react-native';
import { fonts } from '@/theme';
import { makeStyles, useColors, useTheme } from '@/ui/theme';

/** A round text field. */
export function Field({ background, style, ...rest }: TextInputProps & { background?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { theme } = useTheme();
  return (
    <TextInput
      keyboardAppearance={theme}
      placeholderTextColor={colors.muted}
      selectionColor={colors.orange}
      autoCorrect={false}
      returnKeyType="done"
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[styles.field, { backgroundColor: background ?? colors.soft }, style]}
    />
  );
}

const useStyles = makeStyles((colors) => ({
  field: { minHeight: 60, borderRadius: 30, paddingHorizontal: 24, fontFamily: fonts.heading, fontSize: 22, color: colors.ink },
}));
