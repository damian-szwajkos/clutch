import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { radius } from '@/theme';
import { makeStyles } from '@/ui/theme';
import { T } from './Text';

type Props = {
  label: string;
  /** Second line, smaller. */
  detail?: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** One of several options. The chosen one is dark. */
export function Choice({ label, detail, selected, onPress, accessibilityLabel, style }: Props) {
  const styles = useStyles();
  const ink = selected && styles.onInk;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[detail ? styles.big : styles.chip, selected && styles.selected, style]}
    >
      <T variant={detail ? 'heading' : 'label'} style={ink} numberOfLines={1}>
        {label}
      </T>
      {detail ? (
        <T variant="small" style={selected ? styles.onInk : styles.detail}>
          {detail}
        </T>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  big: { minHeight: 72, borderRadius: radius.choice, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  selected: { backgroundColor: colors.ink },
  onInk: { color: colors.surface },
  detail: { color: colors.ink },
}));
