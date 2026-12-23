import { StyleSheet, View } from 'react-native';
import { colors, radius, TOUCH } from '../theme/theme';
import { Icon, type IconName } from './Icon';
import { Press, type PressProps } from './Press';
import { Txt } from './Txt';

type Props = Omit<PressProps, 'children' | 'accessibilityLabel'> & { icon: IconName; label: string; glass?: boolean; count?: number };

/** Back, close and other buttons with only an icon. Use `glass` over pictures and the globe. */
export function RoundButton({ icon, label, glass, count = 0, style, ...rest }: Props) {
  return (
    <Press {...rest} accessibilityLabel={label} style={[styles.button, glass ? styles.glass : styles.quiet, style]}>
      <Icon name={icon} />
      {count > 0 && <Count value={count} style={styles.count} />}
    </Press>
  );
}

/** A white number on a button or tab. The button's label must also say it, for screen readers. */
export function Count({ value, style }: { value: number; style?: object }) {
  return (
    <View style={[styles.badge, style]}>
      <Txt kind="small" color="onWhite" maxFontSizeMultiplier={1.3}>
        {value > 999 ? '999+' : value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH, height: TOUCH, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  quiet: { backgroundColor: colors.surfaceRaised },
  glass: { backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassEdge },
  badge: { minWidth: 18, minHeight: 16, paddingHorizontal: 5, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  count: { position: 'absolute', top: -6, right: -6, minHeight: 18 },
});
