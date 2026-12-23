import { StyleSheet } from 'react-native';
import { colors, radius, TOUCH } from '../theme/theme';
import { Press, type PressProps } from './Press';
import { Txt } from './Txt';

type Kind = 'white' | 'quiet' | 'kept' | 'text';
export type ButtonProps = Omit<PressProps, 'children'> & { title: string; kind?: Kind; small?: boolean; danger?: boolean };

const TEXT_COLOR = { white: 'onWhite', quiet: 'textPrimary', kept: 'onKept', text: 'textPrimary' } as const;

export function Button({ title, kind = 'white', small, danger, style, ...rest }: ButtonProps) {
  return (
    <Press {...rest} style={[styles.button, small && styles.small, styles[kind], style]}>
      <Txt kind="headline" color={danger ? 'danger' : TEXT_COLOR[kind]} maxFontSizeMultiplier={1.6} style={styles.title}>
        {title}
      </Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 50, paddingHorizontal: 20, paddingVertical: 8, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: TOUCH, paddingHorizontal: 17 },
  white: { backgroundColor: colors.white },
  quiet: { backgroundColor: colors.surfaceRaised },
  kept: { backgroundColor: colors.kept },
  text: {},
  title: { textAlign: 'center' },
});
