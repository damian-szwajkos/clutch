import ClutchNative from 'clutch-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { t } from '@/content/texts';
import { useClutch } from '@/state/ClutchProvider';
import { fonts } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';

/** Height of the bottom menu, without the safe area under it. */
export const BAR_HEIGHT = 66;
/** The round button, and the edge in the page's colour around it. */
const SIZE = 68;
const RING = 5;
/** How far the button stands out above the menu. Pages leave this much free under their last line. */
export const SCAN_OVERHANG = 36;

/** An egg between the corners of a scanner. */
const ICON = [
  'M12 6.500c-2.300 0-3.900 3.200-3.900 5.900a3.900 3.900 0 0 0 7.800 0c0-2.700-1.600-5.900-3.900-5.900z',
  'M3 7.500V5a2 2 0 0 1 2-2h2.500',
  'M16.500 3H19a2 2 0 0 1 2 2v2.500',
  'M21 16.500V19a2 2 0 0 1-2 2h-2.500',
  'M7.500 21H5a2 2 0 0 1-2-2v-2.500',
];

/** One scan at a time: a second one would close the scan sheet of the first. */
let scanning = false;

/** "Scan" in the middle of the bottom menu. It is an action, not a tab. `before` runs first, for example to keep edits. */
export function ScanTab({ before }: { before?: () => Promise<void> }) {
  const colors = useColors();
  const styles = useStyles();
  const { scan } = useClutch();
  const press = async () => {
    if (scanning) return;
    scanning = true;
    try {
      await before?.();
      await scan();
    } finally {
      scanning = false;
    }
  };
  const free = ClutchNative.isFreeBuild();
  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={free ? t.freeBuild.tap : t.tap.scanButton}
      accessibilityHint={free ? undefined : t.tap.hintBody}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <View style={styles.round}>
        <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
          {ICON.map((d) => (
            <Path key={d} d={d} stroke={colors.onAccent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      </View>
      <Text style={styles.label} numberOfLines={1} allowFontScaling={false}>
        {t.tabs.scan}
      </Text>
    </Pressable>
  );
}

/** The bottom of pages that open over the tabs: only "Scan", in the same place as in the menu. */
export function ScanBar({ before }: { before?: () => Promise<void> }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { height: BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}>
      <ScanTab before={before} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  // The label lines up with the tabs in app/(tabs)/_layout.tsx: 5 above a 34 high icon, twice in the menu.
  item: { alignSelf: 'center', alignItems: 'center', marginTop: -SCAN_OVERHANG - 5 },
  round: {
    width: SIZE + 2 * RING,
    height: SIZE + 2 * RING,
    borderRadius: SIZE / 2 + RING,
    borderWidth: RING,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orange,
  },
  pressed: { opacity: 0.8 },
  label: { marginTop: 2, fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18, color: colors.ink },
  bar: { paddingTop: 5, backgroundColor: colors.surface },
}));
