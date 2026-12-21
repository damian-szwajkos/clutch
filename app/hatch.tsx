import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hatchingSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { updateDragon } from '@/db/repo';
import { HATCH_XP } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { colors, fonts, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/** Level 5. The surprise is said in words, because babies look the same. */
export default function Hatch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dragons, refresh } = useClutch();
  const insets = useSafeAreaInsets();
  const dragon = dragons.find((d) => d.id === id);
  const [name, setName] = useState('');

  if (!dragon || !dragon.sex) return <View style={styles.fill} />;

  const save = async () => {
    const clean = name.trim();
    if (!clean) return;
    await updateDragon(dragon.id, { name: clean });
    await refresh();
    router.replace('/');
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + space.l }]}>
        <Sprite sprite={hatchingSprite(dragon.kind)} maxHeight={240} maxWidth={260} bob />
      </View>
      <View style={styles.ground} />
      <View style={[styles.body, { paddingBottom: insets.bottom + space.m }]}>
        <T variant="pixel44">{t.hatch.title}</T>
        <T>{t.hatch.body(dragon.sex, HATCH_XP / 10)}</T>
        <T variant="label">{t.hatch.nameLabel}</T>
        <PixelBox style={styles.inputBox}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t.hatch.namePlaceholder}
            placeholderTextColor={colors.grey}
            style={styles.input}
            maxLength={20}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={save}
            accessibilityLabel={t.hatch.nameLabel}
          />
        </PixelBox>
        <T variant="small">{t.hatch.note}</T>
        <View style={styles.fillSpace} />
        <PixelButton label={t.hatch.sayHello} onPress={save} disabled={!name.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  fillSpace: { flex: 1 },
  top: { backgroundColor: colors.sky, alignItems: 'center' },
  ground: { height: 24, backgroundColor: '#4f8058', borderTopWidth: 3, borderTopColor: colors.ink, borderBottomWidth: 3, borderBottomColor: colors.ink },
  body: { flex: 1, padding: space.l, gap: space.s },
  inputBox: { paddingHorizontal: 12 },
  input: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.ink, paddingVertical: 12 },
});
