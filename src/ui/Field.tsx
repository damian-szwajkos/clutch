import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { colors, fonts } from '@/theme';

/** A round text field. */
export function Field({ background = colors.soft, style, ...rest }: TextInputProps & { background?: string }) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      selectionColor={colors.orange}
      autoCorrect={false}
      returnKeyType="done"
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[styles.field, { backgroundColor: background }, style]}
    />
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 60, borderRadius: 30, paddingHorizontal: 24, fontFamily: fonts.heading, fontSize: 22, color: colors.ink },
});
