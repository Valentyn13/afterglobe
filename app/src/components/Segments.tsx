import { StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme/theme';
import { Press } from './Press';
import { Txt } from './Txt';

type Props<Id extends string> = { options: { id: Id; title: string }[]; selected: Id; onSelect: (id: Id) => void; /** Said before each option, when a screen has the same options twice. */ label?: string };

/** Year / Month / Dates, and Places / Dates. */
export function Segments<Id extends string>({ options, selected, onSelect, label }: Props<Id>) {
  return (
    <View accessibilityRole="tablist" style={styles.track}>
      {options.map(({ id, title }) => (
        <Press
          key={id}
          accessibilityRole="tab"
          accessibilityLabel={label && `${label}: ${title}`}
          accessibilityState={{ selected: id === selected }}
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={() => onSelect(id)}
          style={[styles.segment, id === selected && styles.selected]}>
          <Txt kind="footnoteStrong" color={id === selected ? 'textPrimary' : 'textSecondary'} maxFontSizeMultiplier={options.length > 3 ? 1.3 : 1.6} numberOfLines={1}>
            {title}
          </Txt>
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', minHeight: 36, padding: 2, borderRadius: radius.round, backgroundColor: colors.surfaceRaised },
  segment: { flex: 1, minHeight: 32, paddingHorizontal: 4, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.selectedSegment },
});
