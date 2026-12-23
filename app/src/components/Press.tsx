import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export type PressProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

/** Everything that can be tapped, so it all looks the same when pressed or turned off. */
export function Press({ style, disabled, accessibilityState, ...rest }: PressProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      style={({ pressed }) => [style, pressed && styles.pressed, disabled && styles.disabled]}
    />
  );
}

const styles = StyleSheet.create({ pressed: { opacity: 0.65 }, disabled: { opacity: 0.45 } });
