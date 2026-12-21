import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Platform, StyleSheet, Switch, TextInput, View } from 'react-native';
import ClutchNative, { type LaunchableApp } from 'clutch-native';
import { t } from '@/content/texts';
import { blockListApps, setBlockListApps } from '@/db/repo';
import { DEFAULT_BLOCK_LIST_ID } from '@/db/schema';
import { colors, fonts, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/Text';

/**
 * Android: installed apps with a search field and toggles.
 * iOS: the Screen Time picker (iPhone keeps the list private, even from Clutch).
 */
export default function BlockList() {
  const { listId = DEFAULT_BLOCK_LIST_ID } = useLocalSearchParams<{ listId?: string }>();
  return Platform.OS === 'ios' ? <IosPicker listId={listId} /> : <AndroidList listId={listId} />;
}

function IosPicker({ listId }: { listId: string }) {
  const [count, setCount] = useState(() => ClutchNative.pickedCount(listId));
  return (
    <Screen scroll>
      <T variant="pixel44">{t.blockList.title}</T>
      <T>{t.blockList.iosBody}</T>
      <T variant="textBold">{t.blockList.iosCount(count)}</T>
      <PixelButton label={t.blockList.iosPick} onPress={async () => setCount(await ClutchNative.pickApps(listId))} />
      <PixelButton variant="quiet" small label={t.common.done} onPress={() => router.back()} />
    </Screen>
  );
}

function AndroidList({ listId }: { listId: string }) {
  const [apps, setApps] = useState<LaunchableApp[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');

  useEffect(() => {
    Promise.all([ClutchNative.listLaunchableApps(), blockListApps(listId)]).then(([all, chosen]) => {
      setApps(all);
      setPicked(new Set(chosen));
    });
  }, [listId]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (apps ?? []).filter((a) => !q || a.label.toLowerCase().includes(q) || a.packageName.includes(q));
  }, [apps, query]);

  const toggle = (pkg: string, on: boolean) => {
    const next = new Set(picked);
    if (on) next.add(pkg);
    else next.delete(pkg);
    setPicked(next);
    void setBlockListApps(listId, [...next]);
  };

  return (
    <Screen style={styles.pad}>
      <T variant="pixel44">{t.blockList.title}</T>
      <PixelBox style={styles.search}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t.blockList.search}
          placeholderTextColor={colors.grey}
          style={styles.input}
          accessibilityLabel={t.blockList.search}
        />
      </PixelBox>
      <T variant="small">{t.blockList.never}</T>
      {apps === null ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(a) => a.packageName}
          style={styles.list}
          renderItem={({ item }) => (
            <View style={styles.row}>
              {item.icon ? <Image source={{ uri: item.icon }} style={styles.icon} /> : <View style={styles.icon} />}
              <View style={styles.flex}>
                <T variant="textBold">{item.label}</T>
                <T variant="small">{item.packageName}</T>
              </View>
              <Switch
                value={picked.has(item.packageName)}
                onValueChange={(on) => toggle(item.packageName, on)}
                accessibilityLabel={item.label}
              />
            </View>
          )}
        />
      )}
      <PixelButton label={t.common.done} onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.l, gap: space.s },
  flex: { flex: 1 },
  search: { paddingHorizontal: 12 },
  input: { fontFamily: fonts.body, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  list: { flex: 1 },
  icon: { width: 40, height: 40 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: space.m, borderBottomWidth: 2, borderBottomColor: colors.white },
});
