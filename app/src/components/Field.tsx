import type { ComponentRef, ReactNode, Ref } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { colors, radius, TOUCH, type } from '../theme/theme';
import { Icon, type IconName } from './Icon';

export type TypeIn = ComponentRef<typeof TextInput>;
type Props = Omit<TextInputProps, 'style'> & { label: string; icon?: IconName; ref?: Ref<TypeIn>; children?: ReactNode; style?: StyleProp<ViewStyle> };

/** One line to type in. Its children stand at the end, for example a button to empty it. */
export function Field({ label, icon, ref, children, style, ...rest }: Props) {
  return (
    <View style={[styles.field, style]}>
      {icon && <Icon name={icon} color="textSecondary" />}
      <TextInput
        {...rest}
        ref={ref}
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.6}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.white}
        cursorColor={colors.white}
        keyboardAppearance="dark"
        underlineColorAndroid="transparent"
        // On its side, an Android phone would cover the whole app with its own field.
        disableFullscreenUI
        style={styles.input}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: TOUCH + 4, paddingLeft: 16, gap: 10, borderRadius: radius.round, backgroundColor: colors.surfaceRaised, flexDirection: 'row', alignItems: 'center' },
  // A line height moves the text on an iPhone.
  input: { ...type.body, lineHeight: undefined, flex: 1, minHeight: TOUCH, paddingVertical: 0, paddingRight: 16, color: colors.textPrimary },
});
