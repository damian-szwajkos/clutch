import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Platform, Switch, View } from 'react-native';
import ClutchNative, { type LaunchableApp } from 'clutch-native';
import { t } from '@/content/texts';
import { blockListApps, setBlockListApps } from '@/db/repo';
import { DEFAULT_BLOCK_LIST_ID } from '@/db/schema';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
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
  const { setupDone } = useClutch();
  const [count, setCount] = useState(() => ClutchNative.pickedCount(listId));
  if (ClutchNative.isFreeBuild()) {
    return (
      <Screen scroll scan={setupDone}>
        <T variant="title">{t.blockList.title}</T>
        <T>{t.freeBuild.noBlocking}</T>
        <Button variant="quiet" small label={t.common.done} onPress={() => router.back()} />
      </Screen>
    );
  }
  return (
    <Screen scroll scan={setupDone}>
      <T variant="title">{t.blockList.title}</T>
      <T>{t.blockList.iosBody}</T>
      <T variant="textBold">{t.blockList.iosCount(count)}</T>
      <Button label={t.blockList.iosPick} onPress={async () => setCount(await ClutchNative.pickApps(listId))} />
      <Button variant="quiet" small label={t.common.done} onPress={() => router.back()} />
    </Screen>
  );
}

function AndroidList({ listId }: { listId: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { setupDone } = useClutch();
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
    <Screen style={styles.pad} scan={setupDone}>
      <T variant="title">{t.blockList.title}</T>
      <Field value={query} onChangeText={setQuery} placeholder={t.blockList.search} accessibilityLabel={t.blockList.search} />
      <T variant="small">{t.blockList.never}</T>
      {apps === null ? (
        <ActivityIndicator color={colors.teal} />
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
                trackColor={{ true: colors.teal, false: colors.track }}
                thumbColor={colors.white}
                accessibilityLabel={item.label}
              />
            </View>
          )}
        />
      )}
      <Button label={t.common.done} onPress={() => router.back()} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  pad: { padding: space.l, gap: space.s },
  flex: { flex: 1 },
  list: { flex: 1 },
  icon: { width: 40, height: 40, borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: space.m, borderBottomWidth: 2, borderBottomColor: colors.soft },
}));
