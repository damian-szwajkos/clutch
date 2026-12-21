import * as Crypto from 'expo-crypto';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import ClutchNative from 'clutch-native';
import { KINDS, kindOf } from '@/content/dragons';
import { t } from '@/content/texts';
import { resetDatabase } from '@/db/client';
import { getSetting, setSetting } from '@/db/repo';
import { encodeEggPayload, newEggId } from '@/domain/egg';
import { writeEgg } from '@/nfc/eggTag';
import { devAddMinutes } from '@/session/dev';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/Text';

/** Developer builds only: write stickers, fake taps, force the surprise, fill minutes. */
export default function Dev() {
  const { dragons, current, handlePayload, refresh, say } = useClutch();
  const [log, setLog] = useState(() => ClutchNative.hello());
  const [forced, setForced] = useState<string | null>(null);

  useEffect(() => {
    getSetting('force_sex').then(setForced);
  }, []);

  if (!__DEV__) return <Redirect href="/" />;

  const write = async (kind: string) => {
    const payload = encodeEggPayload(kind, newEggId(Crypto.getRandomBytes(8)));
    try {
      const bytes = await writeEgg(payload);
      setLog(t.dev.written(payload, bytes));
    } catch (e) {
      setLog(String(e instanceof Error ? e.message : e));
    }
  };

  const setSex = async (value: 'm' | 'f' | null) => {
    await setSetting('force_sex', value);
    setForced(value);
  };

  return (
    <Screen scroll>
      <T variant="pixel44">{t.dev.title}</T>
      <PixelBox style={styles.box}>
        <T variant="small">{log}</T>
      </PixelBox>

      {KINDS.map((k) => (
        <PixelButton key={k.id} small variant={k.ships ? 'primary' : 'quiet'} label={t.dev.write(k.name)} onPress={() => write(k.id)} />
      ))}

      {dragons.map((d) => (
        <PixelButton
          key={d.id}
          small
          variant="quiet"
          label={t.dev.fakeTap(d.name ?? `${kindOf(d.kind).name} ${d.eggId}`)}
          onPress={() => handlePayload(encodeEggPayload(d.kind, d.eggId))}
        />
      ))}
      <PixelButton
        small
        variant="quiet"
        label={t.dev.fakeNewEgg}
        onPress={() => handlePayload(encodeEggPayload('ember', newEggId(Crypto.getRandomBytes(8))))}
      />

      <T variant="label">{t.dev.forceSex}</T>
      <View style={styles.row}>
        {(['m', 'f', null] as const).map((v) => (
          <PixelButton
            key={String(v)}
            small
            variant={forced === v ? 'primary' : 'quiet'}
            style={styles.flex}
            label={v ?? 'random'}
            onPress={() => setSex(v)}
          />
        ))}
      </View>

      {current ? (
        <View style={styles.row}>
          {[25, 100].map((m) => (
            <PixelButton
              key={m}
              small
              variant="quiet"
              style={styles.flex}
              label={t.dev.addXp(m * 10)}
              onPress={async () => {
                await devAddMinutes(current.id, m);
                await refresh();
                say(t.dev.addXp(m * 10));
              }}
            />
          ))}
        </View>
      ) : null}

      <PixelButton
        small
        variant="quiet"
        label={t.dev.reset}
        onPress={async () => {
          await resetDatabase();
          await refresh();
          say(t.dev.reset);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.m, backgroundColor: colors.white },
  row: { flexDirection: 'row', gap: space.s },
  flex: { flex: 1 },
});
