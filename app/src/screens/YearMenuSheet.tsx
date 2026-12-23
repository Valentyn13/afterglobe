import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { AnswerRow } from '../components/Answer';
import { BottomSheet } from '../components/Sheet';
import { useLibrary } from '../data/library';
import { globeView } from '../globe/view';
import { text } from '../text';

/** Only the years that have something on the globe. */
export function YearMenuSheet() {
  const { goBack } = useNavigation();
  const { dots } = useLibrary();
  const { year: selected } = globeView.use();
  const years = [...new Set(dots.flatMap(dot => dot.year ?? []))].sort((a, b) => b - a);
  const choose = (year: number | null) => () => {
    globeView.set({ year });
    goBack();
  };
  return (
    <BottomSheet title={text.yearMenu.title} onClose={goBack}>
      <View accessibilityRole="radiogroup" style={styles.years}>
        <AnswerRow title={text.yearMenu.all} selected={selected == null} onPress={choose(null)} />
        {years.map(year => <AnswerRow key={year} title={String(year)} selected={selected === year} onPress={choose(year)} />)}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ years: { gap: 8, paddingTop: 8 } });
