import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../theme/theme';
import { Icon } from './Icon';

/** White means selected. Amber means kept. */
export function Tick({ state, style }: { state: 'empty' | 'selected' | 'kept'; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.tick, styles[state], style]}>
      {state !== 'empty' && <Icon name="tick" size={15} stroke={3} color={state === 'kept' ? 'onKept' : 'background'} />}
    </View>
  );
}

const styles = StyleSheet.create({
  tick: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: colors.emptyTick, borderWidth: 1.5, borderColor: colors.emptyTickEdge },
  selected: { backgroundColor: colors.white },
  kept: { backgroundColor: colors.kept },
});
