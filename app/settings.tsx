import { router } from 'expo-router';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { t } from '@/content/texts';
import { allSessions } from '@/db/repo';
import { DEFAULT_BLOCK_LIST_ID } from '@/db/schema';
import { useClutch } from '@/state/ClutchProvider';
import { colors } from '@/theme';
import { Header } from '@/ui/Header';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';

/** Every session as tab-separated text, for the two-week user test. */
async function exportSessions(say: (s: string) => void) {
  const rows = await allSessions();
  if (!rows.length) return say(t.settings.exportEmpty);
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

/** Everything that isn't about one dragon. Opens from the gear on the nest. */
export default function Settings() {
  const { say } = useClutch();
  const rows = t.settings.rows;
  return (
    <Screen scroll>
      <Header title={t.settings.title} />
      <Row {...rows.apps} onPress={() => router.push({ pathname: '/block-list', params: { listId: DEFAULT_BLOCK_LIST_ID } })} />
      <Row {...rows.setup} onPress={() => router.push('/setup')} />
      <Row {...rows.backup} onPress={() => router.push('/backup')} />
      <Row {...rows.sessions} onPress={() => exportSessions(say)} />
      {__DEV__ ? <Row {...rows.dev} background={colors.apricot} onPress={() => router.push('/dev')} /> : null}
    </Screen>
  );
}

type RowProps = { title: string; body: string; background?: string; onPress: () => void };

function Row({ title, body, background, onPress }: RowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={body} style={({ pressed }) => pressed && styles.pressed}>
      <Tile background={background} style={styles.row}>
        <View style={styles.text}>
          <T variant="heading">{title}</T>
          <T variant="small" style={background ? styles.ink : null}>
            {body}
          </T>
        </View>
        <T variant="headline">›</T>
      </Tile>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  text: { flex: 1, gap: 2 },
  ink: { color: colors.ink },
  pressed: { opacity: 0.8 },
});
