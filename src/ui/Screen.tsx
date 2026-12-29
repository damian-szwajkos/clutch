import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useColors } from '@/ui/theme';

type Props = PropsWithChildren<{
  background?: string;
  scroll?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
}>;

export function Screen({ children, background, scroll, edges = ['top', 'bottom'], style }: Props) {
  const colors = useColors();
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: background ?? colors.surface }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.pad, style]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pad: { padding: 20, gap: 12 },
});
