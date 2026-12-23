import { StyleSheet, Text, type TextProps } from 'react-native';
import { colors, type } from '../theme/theme';

type Props = TextProps & { kind?: keyof typeof type; color?: keyof typeof colors };

/** All text in the app. It grows with the phone's text size, unless maxFontSizeMultiplier limits it. */
export function Txt({ kind = 'body', color = 'textPrimary', style, ...rest }: Props) {
  return <Text {...rest} style={[styles.text, type[kind], { color: colors[color] }, style]} />;
}

// Android adds space above and below text, which the designs do not have.
const styles = StyleSheet.create({ text: { includeFontPadding: false } });
