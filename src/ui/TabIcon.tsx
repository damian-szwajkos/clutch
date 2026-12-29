import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { makeStyles, useColors } from '@/ui/theme';

const PATHS = {
  nest: ['M12 3c-3.6 0-6 5-6 9a6 6 0 0 0 12 0c0-4-2.4-9-6-9z', 'M3 20h18'],
  /** A flame. */
  dragons: ['M12.500 2.500c.6 3.700 5.500 5.700 5.500 11.300a6 6 0 0 1-12 0c0-2.500 1.200-4.300 2.600-5.600.2 1.600.9 2.600 1.900 3C10.200 8 10.800 4.700 12.500 2.500z'],
  growth: ['M4 20v-5h5v-5h5V5h6', 'M17 2l3 3-3 3'],
  stats: ['M5 20v-6', 'M12 20V9', 'M19 20V4'],
} as const;

export type TabIconName = keyof typeof PATHS;

/** The open tab has a dark pill behind its icon. */
export function TabIcon({ name, focused }: { name: TabIconName; focused: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.pill, focused && styles.focused]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        {PATHS[name].map((d) => (
          <Path key={d} d={d} stroke={focused ? colors.surface : colors.muted} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: { width: 60, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  focused: { backgroundColor: colors.ink },
}));
