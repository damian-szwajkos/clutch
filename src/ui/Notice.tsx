import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClutch } from '@/state/ClutchProvider';
import { colors } from '@/theme';
import { PixelBox } from './PixelBox';
import { T } from './Text';

/** Short messages: a busy dragon, a tag Clutch doesn't know, a hint. */
export function NoticeBanner() {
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
      <PixelBox background={colors.yellow} style={styles.box}>
        <T variant="textBold">{notice.text}</T>
      </PixelBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, zIndex: 100 },
  box: { paddingHorizontal: 16, paddingVertical: 12 },
});
