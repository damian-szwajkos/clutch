import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, Switch, View } from 'react-native';
import ClutchNative from 'clutch-native';
import { defaultNameFor, dragonName, kindOf, labelOf, lookSprite, nameFromInput } from '@/content/dragons';
import { focusTypeName, t } from '@/content/texts';
import { addFocusType, blockListApps, effectiveBlockListId, ensureOwnBlockList, removeFocusType, setBlockListApps, updateDragon } from '@/db/repo';
import { encodeEggPayload } from '@/domain/egg';
import { FOCUS_TYPE_MAX_LENGTH, focusTypeFromInput, isBuiltInType, sameFocusType } from '@/domain/focusTypes';
import { NAME_MAX_LENGTH } from '@/domain/naming';
import { levelForXp } from '@/domain/progress';
import { SESSION_LENGTHS, SESSION_TYPES } from '@/domain/rules';
import { shortcutLink, useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { Field } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

/** Optional settings per dragon. Everything has a default, so this screen is never required. */
export default function Custom() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dragons, focusTypes, refresh, setCurrent, shortcutKey } = useClutch();
  const dragon = dragons.find((d) => d.id === id);

  const [name, setName] = useState(dragon?.name ?? '');
  const [type, setType] = useState<string>(dragon?.sessionType ?? 'anything');
  /** What is typed for a new type; null while the field is closed. */
  const [newType, setNewType] = useState<string | null>(null);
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
  const hatchedName = dragonName(dragon);
  const fallback = defaultNameFor(dragon, dragons);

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

  /** Add what was typed, choose it, and close the field. Gives back the chosen type. */
  const addType = async (): Promise<string> => {
    const found = focusTypeFromInput(newType ?? '', focusTypes, t.custom.types);
    setNewType(null);
    if (!found) return type;
    setType(found.type);
    if (found.isNew) {
      await addFocusType(found.type);
      await refresh();
    }
    return found.type;
  };

  const removeType = () => {
    const remove = async () => {
      setType('anything');
      await removeFocusType(type);
      await refresh();
    };
    const others = dragons.filter((d) => d.id !== dragon.id && d.sessionType && sameFocusType(d.sessionType, type));
    if (!others.length) return void remove();
    Alert.alert(t.custom.removeTypeTitle(type), t.custom.removeTypeBody(others.map(labelOf).join(', ')), [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.custom.remove, style: 'destructive', onPress: remove },
    ]);
  };

  const store = async () => {
    // Typed but not added yet: Save means that too.
    const chosen = await addType();
    await updateDragon(dragon.id, {
      // An egg has no name yet; it is asked for when it hatches.
      name: hatchedName ? nameFromInput(name, dragon, dragons) : undefined,
      sessionType: chosen,
      defaultMinutes: minutes,
    });
    await refresh();
  };

  const save = async () => {
    await store();
    router.back();
  };

  /** Keeps what was changed here, like Save. Scanning does the same, so the session uses it. */
  const showInNest = async () => {
    await store();
    await setCurrent(dragon.id);
    router.navigate('/');
  };

  return (
    <Screen scroll scan={store}>
      <Pressable
        onPress={showInNest}
        accessibilityRole="button"
        accessibilityLabel={`${labelOf(dragon)}, ${t.dragons.level(levelForXp(dragon.xp))}`}
        accessibilityHint={t.custom.showInNest}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Tile background={colors[kindOf(dragon.kind).tile]} style={styles.head}>
          <View style={styles.flex}>
            <T variant="headline" numberOfLines={2} adjustsFontSizeToFit accessibilityRole="header">
              {labelOf(dragon)}
            </T>
            <T variant="label">{t.dragons.level(levelForXp(dragon.xp))}</T>
            <View style={styles.nestPill}>
              <T variant="label">{t.custom.showInNest}</T>
            </View>
          </View>
          <Sprite sprite={lookSprite(dragon)} scale={20} maxWidth={140} maxHeight={120} />
        </Tile>
      </Pressable>

      {hatchedName ? (
        <>
          <T variant="heading" style={styles.section}>
            {t.custom.name}
          </T>
          <Field
            value={name}
            onChangeText={setName}
            placeholder={fallback}
            maxLength={NAME_MAX_LENGTH}
            accessibilityLabel={t.custom.name}
          />
          <T variant="small">{t.custom.nameHint(fallback)}</T>
        </>
      ) : null}

      <T variant="heading" style={styles.section}>
        {t.custom.trainsFor(hatchedName)}
      </T>
      <View style={styles.chips}>
        {[...SESSION_TYPES, ...focusTypes].map((s) => (
          <Choice key={s} label={focusTypeName(s)} selected={sameFocusType(type, s)} onPress={() => setType(s)} />
        ))}
        {newType === null ? (
          <Button small variant="quiet" label={t.custom.addType} accessibilityLabel={t.custom.addTypeLabel} onPress={() => setNewType('')} />
        ) : null}
      </View>
      {newType !== null ? (
        <View style={styles.between}>
          <Field
            autoFocus
            value={newType}
            onChangeText={setNewType}
            onSubmitEditing={addType}
            placeholder={t.custom.typePlaceholder}
            maxLength={FOCUS_TYPE_MAX_LENGTH}
            accessibilityLabel={t.custom.addTypeLabel}
            style={styles.typeField}
          />
          <Button
            small
            variant={newType.trim() ? 'primary' : 'quiet'}
            label={newType.trim() ? t.custom.add : t.common.cancel}
            onPress={addType}
          />
        </View>
      ) : !isBuiltInType(type) ? (
        <Button small variant="plain" label={t.custom.removeType(type)} onPress={removeType} style={styles.remove} />
      ) : null}

      <T variant="heading" style={styles.section}>
        {t.custom.focusTime(hatchedName)}
      </T>
      <View style={styles.chips}>
        {SESSION_LENGTHS.map((m) => (
          <Choice key={m} label={t.common.minutes(m)} selected={minutes === m} onPress={() => setMinutes(m)} />
        ))}
      </View>

      <Tile>
        <View style={styles.between}>
          <T variant="heading">{t.custom.blockList}</T>
          <T variant="small">{ownList ? t.custom.ownList(listCount) : t.custom.sameAsDefault}</T>
        </View>
        <View style={styles.between}>
          <T style={styles.flex}>{t.custom.useOwnList}</T>
          <Switch
            value={ownList}
            onValueChange={toggleOwnList}
            trackColor={{ true: colors.teal, false: colors.track }}
            thumbColor={colors.white}
            accessibilityLabel={t.custom.useOwnList}
          />
        </View>
        {ownList ? (
          <Button
            small
            variant="light"
            label={t.custom.editList}
            onPress={() => router.push({ pathname: '/block-list', params: { listId: effectiveBlockListId(dragon) } })}
          />
        ) : null}
      </Tile>

      <T variant="small">{t.custom.summary(hatchedName ?? 'it', minutes)}</T>

      {Platform.OS === 'ios' && shortcutKey ? (
        <Tile>
          <T variant="heading">{t.custom.shortcutTitle}</T>
          <T variant="small">{t.custom.shortcutBody}</T>
          <Button
            small
            variant="light"
            label={copied ? t.custom.copied : t.custom.copyLink}
            onPress={async () => {
              await Clipboard.setStringAsync(shortcutLink(encodeEggPayload(dragon.kind, dragon.eggId), shortcutKey));
              setCopied(true);
            }}
          />
        </Tile>
      ) : null}

      <Button label={t.common.save} onPress={save} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center' },
  pressed: { opacity: 0.85 },
  nestPill: { alignSelf: 'flex-start', marginTop: 12, minHeight: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: colors.surface },
  section: { marginTop: space.s },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  typeField: { flex: 1, minWidth: 0 },
  remove: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.s },
}));
