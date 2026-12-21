import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import ClutchNative from 'clutch-native';
import { kindOf, lookSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { blockListApps, effectiveBlockListId, ensureOwnBlockList, setBlockListApps, updateDragon } from '@/db/repo';
import { encodeEggPayload } from '@/domain/egg';
import { levelForXp } from '@/domain/progress';
import { SESSION_LENGTHS, SESSION_TYPES, type SessionType } from '@/domain/rules';
import { shortcutLink, useClutch } from '@/state/ClutchProvider';
import { colors, fonts, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/** Optional settings per dragon. Everything has a default, so this screen is never required. */
export default function Custom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dragons, refresh, setCurrent, shortcutKey } = useClutch();
  const dragon = dragons.find((d) => d.id === id);

  const [name, setName] = useState(dragon?.name ?? '');
  const [type, setType] = useState<SessionType>(dragon?.sessionType ?? 'anything');
  const [minutes, setMinutes] = useState(dragon?.defaultMinutes ?? 25);
  const [ownList, setOwnList] = useState(!!dragon?.blockListId);
  const [listCount, setListCount] = useState(0);
  const [copied, setCopied] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!dragon) return;
      const listId = effectiveBlockListId(dragon);
      if (Platform.OS === 'ios') setListCount(ClutchNative.pickedCount(listId));
      else blockListApps(listId).then((a) => setListCount(a.length));
    }, [dragon]),
  );

  if (!dragon) return <Screen />;
  const label = dragon.name ?? t.dragons.unnamedEgg(kindOf(dragon.kind).name);

  const toggleOwnList = async (on: boolean) => {
    setOwnList(on);
    if (on) {
      const listId = await ensureOwnBlockList(dragon);
      // Start the own list as a copy of the default list.
      if (Platform.OS === 'android' && !(await blockListApps(listId)).length) {
        await setBlockListApps(listId, await blockListApps(effectiveBlockListId({ blockListId: null })));
      }
      await updateDragon(dragon.id, { blockListId: listId });
    } else {
      await updateDragon(dragon.id, { blockListId: null });
    }
    await refresh();
  };

  const save = async () => {
    await updateDragon(dragon.id, {
      name: dragon.name ? name : undefined,
      sessionType: type,
      defaultMinutes: minutes,
    });
    await refresh();
    router.back();
  };

  return (
    <Screen scroll>
      <View style={styles.head}>
        <View style={styles.flex}>
          <T variant="pixel44">{label}</T>
          <T variant="label">{t.dragons.level(levelForXp(dragon.xp))}</T>
        </View>
        <Sprite sprite={lookSprite(dragon)} maxWidth={110} maxHeight={100} />
      </View>

      {dragon.name ? (
        <>
          <T variant="label">{t.custom.name}</T>
          <PixelBox style={styles.inputBox}>
            <TextInput value={name} onChangeText={setName} style={styles.input} maxLength={20} accessibilityLabel={t.custom.name} />
          </PixelBox>
        </>
      ) : null}

      <T variant="label">{t.custom.whatFor(dragon.name ?? 'it')}</T>
      <View style={styles.chips}>
        {SESSION_TYPES.map((s) => (
          <Chip key={s} label={t.custom.types[s]} selected={type === s} onPress={() => setType(s)} />
        ))}
      </View>

      <T variant="label">{t.custom.usualLength}</T>
      <View style={styles.chips}>
        {SESSION_LENGTHS.map((m) => (
          <Chip key={m} label={t.common.minutes(m)} selected={minutes === m} onPress={() => setMinutes(m)} />
        ))}
      </View>

      <PixelBox style={styles.listBox}>
        <View style={styles.between}>
          <T variant="label">{t.custom.blockList}</T>
          <T variant="small">{ownList ? t.custom.ownList(listCount) : t.custom.sameAsDefault}</T>
        </View>
        <View style={styles.between}>
          <T variant="small">{t.custom.useOwnList}</T>
          <Switch value={ownList} onValueChange={toggleOwnList} accessibilityLabel={t.custom.useOwnList} />
        </View>
        {ownList ? (
          <PixelButton
            small
            variant="quiet"
            label={t.custom.editList}
            onPress={() => router.push({ pathname: '/block-list', params: { listId: effectiveBlockListId(dragon) } })}
          />
        ) : null}
      </PixelBox>

      <T variant="small">{t.custom.summary(dragon.name ?? 'it', minutes)}</T>

      {Platform.OS === 'ios' && shortcutKey ? (
        <PixelBox style={styles.listBox}>
          <T variant="label">{t.custom.shortcutTitle}</T>
          <T variant="small">{t.custom.shortcutBody}</T>
          <PixelButton
            small
            variant="quiet"
            label={copied ? t.custom.copied : t.custom.copyLink}
            onPress={async () => {
              await Clipboard.setStringAsync(shortcutLink(encodeEggPayload(dragon.kind, dragon.eggId), shortcutKey));
              setCopied(true);
            }}
          />
        </PixelBox>
      ) : null}

      <PixelButton
        small
        variant="quiet"
        label={t.custom.showInNest}
        onPress={async () => {
          await setCurrent(dragon.id);
          router.navigate('/');
        }}
      />
      <PixelButton label={t.common.save} onPress={save} />
    </Screen>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={label}>
      <PixelBox background={selected ? colors.yellow : colors.white} style={styles.chip}>
        <T variant="label">{label}</T>
      </PixelBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: colors.sky, padding: space.m, borderWidth: 3, borderColor: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { paddingHorizontal: 14, paddingVertical: 10 },
  inputBox: { paddingHorizontal: 12 },
  input: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.ink, paddingVertical: 10 },
  listBox: { padding: space.m, gap: space.s },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.s },
});
