import { Redirect, Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { eggIcon, stageSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { useClutch } from '@/state/ClutchProvider';
import { colors, fonts } from '@/theme';
import { Sprite } from '@/ui/Sprite';

/** Nest, Dragons and Growth from the brief, and Stats, which the owner added. */
export default function TabsLayout() {
  const { tap, current } = useClutch();
  // Never show the colour scene while a session runs.
  if (tap.kind === 'running') return <Redirect href="/focus" />;
  const kind = current?.kind ?? 'ember';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveBackgroundColor: colors.yellow,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.ink,
        tabBarStyle: styles.bar,
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: styles.item,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t.tabs.nest, tabBarIcon: () => <Icon sprite={eggIcon(kind)} /> }}
      />
      <Tabs.Screen
        name="dragons"
        options={{
          title: t.tabs.dragons,
          tabBarIcon: () => (
            <View style={styles.pair}>
              <Icon sprite={eggIcon('moss')} small />
              <Icon sprite={eggIcon('ember')} small />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="growth"
        options={{ title: t.tabs.growth, tabBarIcon: () => <Icon sprite={stageSprite(kind, 'sootling', 'm')} /> }}
      />
      <Tabs.Screen name="stats" options={{ title: t.tabs.stats, tabBarIcon: () => <BarsIcon /> }} />
    </Tabs>
  );
}

function Icon({ sprite, small }: { sprite: ReturnType<typeof eggIcon>; small?: boolean }) {
  return <Sprite sprite={sprite} maxHeight={small ? 20 : 26} maxWidth={small ? 16 : 30} />;
}

function BarsIcon() {
  return (
    <View style={styles.bars}>
      {[10, 18, 26].map((height) => (
        <View key={height} style={[styles.iconBar, { height }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 3, borderTopColor: colors.ink, backgroundColor: colors.white },
  item: { paddingTop: 6 },
  label: { fontFamily: fonts.bodyBold, fontSize: 14 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 26 },
  iconBar: { width: 8, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.teal },
  pair: { flexDirection: 'row', gap: 2 },
});
