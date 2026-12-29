import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useColors } from '@/ui/theme';
import { ScanBar, SCAN_OVERHANG } from './ScanTab';

type Props = PropsWithChildren<{
  background?: string;
  scroll?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  /** For pages over the tabs: Scan at the bottom, as in the menu. A function runs before the scan. */
  scan?: boolean | (() => Promise<void>);
}>;

export function Screen({ children, background, scroll, scan, edges = scan ? ['top'] : ['top', 'bottom'], style }: Props) {
  const colors = useColors();
  // Above the menu or the scan bar: the last line can always scroll clear of the round button.
  const clear = edges.includes('bottom') ? null : { paddingBottom: SCAN_OVERHANG + 12 };
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: background ?? colors.surface }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.pad, style, clear]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, style, clear]}>{children}</View>
      )}
      {scan ? <ScanBar before={scan === true ? undefined : scan} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pad: { padding: 20, gap: 12 },
});
