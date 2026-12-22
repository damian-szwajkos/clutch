import { router } from 'expo-router';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { eggIcon, kindOf, lookSprite } from '@/content/dragons';
import { t } from '@/content/texts';
import { allSessions } from '@/db/repo';
import { levelForXp } from '@/domain/progress';
import { levelProgress } from '@/domain/rules';
import { useClutch } from '@/state/ClutchProvider';
import { colors, space } from '@/theme';
import { PixelBox } from '@/ui/PixelBox';
import { PixelButton } from '@/ui/PixelButton';
import { XpBar } from '@/ui/ProgressBlocks';
import { Screen } from '@/ui/Screen';
import { Sprite } from '@/ui/Sprite';
import { T } from '@/ui/Text';

/** Every session as tab-separated text, for the two-week user test. */
async function exportSessions(say: (s: string) => void) {
  const rows = await allSessions();
  if (!rows.length) return say(t.dragons.exportEmpty);
  const header = 'session_id\tdragon\tkind\tplanned_min\tstarted_at_utc\tutc_offset_min\tended_at_utc\toutcome\txp\tfocus_min\tpaused_s';
  const lines = rows.map((r) =>
    [
      r.id,
      r.dragon_name ?? '',
      r.kind,
      r.planned_minutes,
      new Date(r.started_at).toISOString(),
      r.utc_offset_min,
      new Date(r.ended_at).toISOString(),
      r.outcome,
      r.xp_awarded,
      r.focus_minutes,
      Math.round(r.paused_ms / 1000),
    ].join('\t'),
  );
  await Share.share({ title: 'clutch-sessions.tsv', message: [header, ...lines].join('\n') });
}

export default function Dragons() {
  const { dragons, current, scan, say, setCurrent } = useClutch();

  return (
    <Screen scroll edges={['top']}>
      <T variant="pixel44" accessibilityRole="header">
        {t.dragons.title}
      </T>
      {dragons.map((d) => {
        const selected = d.id === current?.id;
        const type = t.custom.types[d.sessionType ?? 'anything'];
        return (
          <Pressable
            key={d.id}
            onPress={() => router.push({ pathname: '/custom/[id]', params: { id: d.id } })}
            onLongPress={() => setCurrent(d.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <PixelBox background={selected ? colors.yellow : colors.white} style={styles.row}>
              <View style={styles.art}>
                <Sprite sprite={lookSprite(d)} maxWidth={64} maxHeight={60} />
              </View>
              <View style={styles.text}>
                <T variant="pixel29">{d.name ?? t.dragons.unnamedEgg(kindOf(d.kind).name)}</T>
                <T variant="label">{t.dragons.level(levelForXp(d.xp))}</T>
                <T variant="small">{t.dragons.rowMeta(type, d.defaultMinutes)}</T>
                <XpBar fraction={levelProgress(d.xp).fraction} style={styles.bar} />
              </View>
            </PixelBox>
          </Pressable>
        );
      })}
      <T variant="small">{t.dragons.help}</T>

      <View style={styles.another}>
        <View style={styles.eggs}>
          <Sprite sprite={eggIcon('moss')} maxHeight={40} maxWidth={34} />
          <Sprite sprite={eggIcon('ember')} maxHeight={40} maxWidth={34} />
        </View>
        <T style={styles.flex}>
          <T variant="textBold">{t.dragons.another} </T>
          {t.dragons.anotherBody}
        </T>
      </View>
      <PixelButton
        label={t.dragons.connect}
        onPress={() => (Platform.OS === 'ios' ? scan() : say(t.dragons.connectHint))}
      />
      <PixelButton variant="quiet" small label={t.backup.open} onPress={() => router.push('/backup')} />
      <PixelButton variant="quiet" small label={t.dragons.export} onPress={() => exportSessions(say)} />
      <PixelButton variant="quiet" small label={t.setup.title} onPress={() => router.push('/setup')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m },
  art: { width: 64, alignItems: 'center' },
  text: { flex: 1, gap: 2 },
  bar: { height: 14, borderWidth: 2, marginTop: 4 },
  another: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  eggs: { flexDirection: 'row', gap: 4 },
});
