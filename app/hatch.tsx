import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { defaultNameFor, hatchingSprite, kindOf, nameFromInput } from '@/content/dragons';
import { t } from '@/content/texts';
import { updateDragon } from '@/db/repo';
import { NAME_MAX_LENGTH } from '@/domain/naming';
import { HATCH_XP } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { space } from '@/theme';
import { makeStyles, useColors } from '@/ui/theme';
import { Button } from '@/ui/Button';
import { Confetti } from '@/ui/Confetti';
import { Field } from '@/ui/Field';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/**
 * Level 5. The surprise is said in words, because babies look the same.
 * A name is optional: without one the dragon gets the default name.
 */
export default function Hatch() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dragons, refresh } = useClutch();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The keyboard leaves less room, so the egg follows the space it gets.
  const [room, setRoom] = useState(0);
  const dragon = dragons.find((d) => d.id === id);
  const [name, setName] = useState('');
  const saving = useRef(false);

  if (!dragon || !dragon.sex) return <View style={styles.fill} />;

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      await updateDragon(dragon.id, { name: nameFromInput(name, dragon, dragons) });
      await refresh();
      router.replace('/');
    } finally {
      saving.current = false;
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.fill, { backgroundColor: colors[kindOf(dragon.kind).tile] }]} behavior="padding">
      <Confetti />
      <View style={[styles.art, { marginTop: insets.top }]} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
        {room > 40 ? <Sprite sprite={hatchingSprite(dragon.kind)} scale={20} maxHeight={room - space.m} maxWidth={width * 0.84} alive /> : null}
      </View>
      <View style={[styles.body, { paddingBottom: insets.bottom + space.s }]}>
        <T variant="hero" accessibilityRole="header">
          {t.hatch.title}
        </T>
        <T variant="textBold">{t.hatch.body(dragon.sex, HATCH_XP / 10)}</T>
        <View style={styles.name}>
          <T variant="textBold">{t.hatch.nameLabel}</T>
          <Field
            value={name}
            onChangeText={setName}
            placeholder={defaultNameFor(dragon, dragons)}
            maxLength={NAME_MAX_LENGTH}
            background={colors.surface}
            onSubmitEditing={save}
            accessibilityLabel={t.hatch.nameLabel}
          />
          <T variant="small" style={styles.hint}>
            {t.hatch.nameHint(dragon.sex, defaultNameFor(dragon, dragons))}
          </T>
        </View>
        <Button variant="dark" label={t.hatch.sayHello} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  fill: { flex: 1, backgroundColor: colors.surface },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space.l, paddingTop: space.s, gap: 12 },
  name: { gap: 6 },
  hint: { color: colors.ink },
}));
