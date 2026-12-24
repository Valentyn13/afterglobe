import { StyleSheet } from 'react-native';
import { colors, radius, TOUCH } from '../theme/theme';
import { Icon, type IconName } from './Icon';
import { Press, type PressProps } from './Press';
import { Txt } from './Txt';
import { useRoom } from './useRoom';

type Props = Omit<PressProps, 'children'> & { icon: IconName; title: string };

/** A glass button with an icon and a word, over the globe. */
export function Pill({ icon, title, style, ...rest }: Props) {
  // Three of these must fit next to each other on a phone that is 360 wide.
  const narrow = useRoom().width < 385;
  return (
    <Press {...rest} style={[styles.pill, narrow && styles.narrow, style]}>
      <Icon name={icon} size={18} />
      <Txt kind="footnoteStrong" maxFontSizeMultiplier={1.6} numberOfLines={1} style={styles.title}>
        {title}
      </Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: TOUCH,
    paddingHorizontal: 14,
    gap: 8,
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: colors.glassEdge,
    backgroundColor: colors.glass,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flexShrink: 1 },
  narrow: { paddingHorizontal: 8, gap: 6 },
});
