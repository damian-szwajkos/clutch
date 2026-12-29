import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { t } from '@/content/texts';
import { useColors } from '@/ui/theme';
import { IconButton } from './IconButton';
import { T } from './Text';

/** Title of a page that opens over the tabs, with a way back. */
export function Header({ title }: { title: string }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <IconButton icon="back" background={colors.soft} label={t.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <T variant="title" accessibilityRole="header" style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  title: { flex: 1 },
});
