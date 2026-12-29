import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClutch } from '@/state/ClutchProvider';
import { useColors } from '@/ui/theme';
import { T } from './Text';
import { Tile } from './Tile';

/** Short messages: a busy dragon, a tag Clutch doesn't know, a hint. */
export function NoticeBanner() {
  const colors = useColors();
  const { notice, clearNotice } = useClutch();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(clearNotice, 5_000);
    return () => clearTimeout(id);
  }, [notice, clearNotice]);
  if (!notice) return null;
  return (
    <Pressable
      onPress={clearNotice}
      style={[styles.wrap, { top: insets.top + 8 }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Tile background={colors.sky} style={styles.box}>
        <T variant="textBold">{notice.text}</T>
      </Tile>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, zIndex: 100 },
  box: { paddingHorizontal: 20, paddingVertical: 14 },
});
