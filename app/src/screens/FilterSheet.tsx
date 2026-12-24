import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { AnswerRow } from '../components/Answer';
import { Button } from '../components/Button';
import { BottomSheet } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { useLibrary } from '../data/library';
import { formatTrip } from '../data/trips';
import { globeView, showTrip } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';

const words = text.filter;

/** Everything, one trip or one year. Only the years that have something on the globe. */
export function FilterSheet({ navigation: { goBack, replace } }: NativeStackScreenProps<RootParams, 'Filter'>) {
  const { dots, trips } = useLibrary();
  const { year: selected, trip: chosen } = globeView.use();
  const years = [...new Set(dots.flatMap(dot => dot.year ?? []))].sort((a, b) => b - a);
  const choose = (year: number | null) => () => {
    globeView.set({ year, trip: null });
    goBack();
  };
  return (
    <BottomSheet title={words.title} onClose={goBack}>
      <View accessibilityRole="radiogroup" style={styles.rows}>
        <AnswerRow title={words.all} selected={selected == null && chosen == null} onPress={choose(null)} />
        <Txt accessibilityRole="header" kind="footnoteStrong" color="textSecondary" style={styles.heading}>{words.trips}</Txt>
        {trips.map(trip => (
          <AnswerRow key={trip.id} title={trip.name} note={formatTrip(trip)} selected={chosen === trip.id} onPress={() => {
            showTrip(trip);
            goBack();
          }} />
        ))}
        <Button kind="quiet" title={text.trips.start} onPress={() => replace('EditTrip', {})} />
        {years.length > 0 && <Txt accessibilityRole="header" kind="footnoteStrong" color="textSecondary" style={styles.heading}>{words.years}</Txt>}
        {years.map(year => <AnswerRow key={year} title={String(year)} selected={selected === year} onPress={choose(year)} />)}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ rows: { gap: 8, paddingTop: 8 }, heading: { marginTop: 12, marginLeft: 4 } });
