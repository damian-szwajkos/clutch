import { Redirect, Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/content/texts';
import { useClutch } from '@/state/ClutchProvider';
import { fonts } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { BAR_HEIGHT, ScanTab } from '@/ui/ScanTab';
import { TabIcon, type TabIconName } from '@/ui/TabIcon';

const icon = (name: TabIconName) =>
  function Icon({ focused }: { focused: boolean }) {
    return <TabIcon name={name} focused={focused} />;
  };

/** Nest, Dragons and Growth from the brief, and Stats, which the owner added. Scan in the middle is a button, not a tab. */
export default function TabsLayout() {
  const colors = useColors();
  const styles = useStyles();
  const { tap } = useClutch();
  const insets = useSafeAreaInsets();
  // Never show the colour scene while a session runs.
  if (tap.kind === 'running') return <Redirect href="/focus" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: [styles.bar, { height: BAR_HEIGHT + insets.bottom }],
        tabBarLabelStyle: styles.label,
        tabBarIconStyle: styles.icon,
        tabBarItemStyle: styles.item,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.tabs.nest, tabBarIcon: icon('nest') }} />
      <Tabs.Screen name="dragons" options={{ title: t.tabs.dragons, tabBarIcon: icon('dragons') }} />
      <Tabs.Screen name="scan" options={{ title: t.tabs.scan, tabBarButton: () => <ScanTab /> }} />
      <Tabs.Screen name="growth" options={{ title: t.tabs.growth, tabBarIcon: icon('growth') }} />
      <Tabs.Screen name="stats" options={{ title: t.tabs.stats, tabBarIcon: icon('stats') }} />
    </Tabs>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: { borderTopWidth: 0, elevation: 0, shadowOpacity: 0, backgroundColor: colors.surface },
  item: { paddingTop: 5 },
  icon: { width: 60, height: 34 },
  label: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18 },
}));
