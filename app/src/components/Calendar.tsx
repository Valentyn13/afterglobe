import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dateOf, formatPeriod } from '../data/dates';
import type { Range } from '../data/photos';
import { text } from '../text';
import { colors } from '../theme/theme';
import { Press } from './Press';
import { RoundButton } from './RoundButton';
import { Txt } from './Txt';

const words = text.olderPhotos;
export const monthOf = (year: number, month: number): Range => ({ from: dateOf(year, month), until: dateOf(year, month + 1) });

type Props = { chosen: Range | null; onTap: (day: Range) => void; isAdded?: (day: Range) => boolean; /** The month it opens at. */ start?: number };

/** The days of one month. Days in the future can't be chosen. */
export function Calendar({ chosen, onTap, isAdded = () => false, start }: Props) {
  const now = new Date();
  const [shown, setShown] = useState(() => {
    const first = new Date(start ?? now);
    return { year: first.getFullYear(), month: first.getMonth() };
  });
  const { from, until } = monthOf(shown.year, shown.month);
  // Monday is the first day of the week.
  const empty = (new Date(from).getDay() + 6) % 7;
  const days = new Date(until - 1).getDate();
  const turn = (step: number) => {
    const next = new Date(dateOf(shown.year, shown.month + step));
    setShown({ year: next.getFullYear(), month: next.getMonth() });
  };
  return (
    <View style={styles.calendar}>
      <Turn title={formatPeriod(from, until)} by="month" last={until > now.getTime()} onTurn={turn} />
      <View>
        <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.week}>
          {text.dates.weekdays.map(name => <Txt key={name} kind="small" color="textSecondary" maxFontSizeMultiplier={1.4} style={styles.weekday}>{name}</Txt>)}
        </View>
        <View style={styles.week}>
          {Array.from({ length: empty }, (_, i) => <View key={`empty ${i}`} style={styles.day} />)}
          {Array.from({ length: days }, (_, i) => {
            const day = { from: dateOf(shown.year, shown.month, i + 1), until: dateOf(shown.year, shown.month, i + 2) };
            return <Day key={i} name={i + 1} day={day} chosen={chosen} future={day.from > now.getTime()} added={isAdded(day)} onPress={() => onTap(day)} />;
          })}
        </View>
      </View>
    </View>
  );
}

function Day({ name, day, chosen, future, added, onPress }: { name: number; day: Range; chosen: Range | null; future: boolean; added: boolean; onPress: () => void }) {
  const starts = chosen?.from === day.from;
  const ends = chosen?.until === day.until;
  const inside = !!chosen && day.from >= chosen.from && day.until <= chosen.until;
  const title = `${formatPeriod(day.from, day.until)} ${new Date(day.from).getFullYear()}`;
  return (
    <Press accessibilityLabel={added ? words.alreadyAdded(title) : title} accessibilityState={{ selected: inside }} disabled={future} onPress={onPress} style={styles.day}>
      {inside && !(starts && ends) && <View style={[styles.between, starts && styles.fromMiddle, ends && styles.toMiddle]} />}
      {(starts || ends) && <View style={styles.end} />}
      <Txt kind={starts || ends ? 'headline' : 'body'} color={starts || ends ? 'onWhite' : added ? 'quietIcon' : 'textPrimary'} maxFontSizeMultiplier={1.3}>{name}</Txt>
    </Press>
  );
}

/** The arrows above the months and days. `last`: there is nothing later, because it would be in the future. */
export function Turn({ title, by, last, onTurn }: { title: string; by: 'year' | 'month'; last: boolean; onTurn: (step: number) => void }) {
  return (
    <View style={styles.turn}>
      <RoundButton icon="back" label={words.previous[by]} onPress={() => onTurn(-1)} />
      <Txt accessibilityLiveRegion="polite" kind="headline" style={styles.turnTitle}>{title}</Txt>
      <RoundButton icon="forward" label={words.next[by]} disabled={last} onPress={() => onTurn(1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: 8 },
  turn: { flexDirection: 'row', alignItems: 'center' },
  turnTitle: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', marginBottom: 4 },
  day: { width: `${100 / 7}%`, height: 38, alignItems: 'center', justifyContent: 'center' },
  end: { position: 'absolute', top: 2, alignSelf: 'center', width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white },
  between: { position: 'absolute', top: 2, bottom: 2, left: 0, right: 0, backgroundColor: colors.selectedTab },
  fromMiddle: { left: '50%' },
  toMiddle: { right: '50%' },
});
