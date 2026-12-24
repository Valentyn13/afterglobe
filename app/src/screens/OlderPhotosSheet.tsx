import { useNavigation } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Progress } from '../components/Messages';
import { Press } from '../components/Press';
import { RoundButton } from '../components/RoundButton';
import { Segments } from '../components/Segments';
import { BottomSheet } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { dateOf, formatPeriod } from '../data/dates';
import { useLibrary } from '../data/library';
import { changeAccess, chooseMorePhotos, photoStatus, stopPeriod, withoutParts, type Range } from '../data/photos';
import { AddedNotice } from '../globe/AddedNotice';
import { addOlder } from '../globe/addOlder';
import { globeView } from '../globe/view';
import { text } from '../text';
import { colors } from '../theme/theme';

const words = text.olderPhotos;
type By = keyof typeof words.by;
const BY = (Object.keys(words.by) as By[]).map(id => ({ id, title: words.by[id] }));
const YEARS = 12;

const yearOf = (year: number): Range => ({ from: dateOf(year), until: dateOf(year + 1) });
const monthOf = (year: number, month: number): Range => ({ from: dateOf(year, month), until: dateOf(year, month + 1) });

type PickerProps = { chosen: Range | null; onChoose: (range: Range | null) => void; isAdded: (range: Range) => boolean };

export function OlderPhotosSheet() {
  const { goBack } = useNavigation();
  const { access } = photoStatus.use();
  if (access === 'limited') return <MorePhotos body={words.someAccess} button={text.someAccess.button} onPress={() => chooseMorePhotos().then(goBack, console.warn)} />;
  if (access === 'none') return <MorePhotos body={text.noAccess.body} button={text.noAccess.button} onPress={() => { changeAccess().catch(console.warn); }} />;
  return <ChoosePeriod />;
}

/** The app can't read a whole period without access to all photos. */
function MorePhotos({ body, button, onPress }: { body: string; button: string; onPress: () => void }) {
  const { goBack } = useNavigation();
  return <BottomSheet title={text.addOlder} body={body} onClose={goBack} footer={<Button title={button} onPress={onPress} />} />;
}

function ChoosePeriod() {
  const { goBack } = useNavigation();
  const { periods, areas } = useLibrary();
  const { placing, reading } = photoStatus.use();
  const { added } = globeView.use();
  const [by, setBy] = useState<By>('year');
  const [chosen, setChosen] = useState<Range | null>(null);

  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const isAdded = (range: Range) => !withoutParts(range, periods).length;
  const already = !!chosen && isAdded(chosen);
  const add = async () => {
    if (!chosen) return;
    const range = chosen;
    setChosen(null);
    if ((await addOlder(range)) && open.current) {
      // The user waited for it, so show it. When the sheet is closed, the globe stays where the user left it.
      globeView.set({ goTo: range });
      goBack();
    }
  };
  const Picker = PICKERS[by];
  return (
    <BottomSheet
      title={words.title}
      body={words.body}
      onClose={goBack}
      footer={
        placing ? (
          <View style={styles.placing}>
            <Progress title={text.globe.placing} done={reading?.done ?? 0} total={reading?.total ?? 0} quiet={areas.length > 0} />
            <Button small kind="quiet" title={words.stop} onPress={stopPeriod} />
          </View>
        ) : (
          <Button title={already ? words.already : chosen ? words.add(formatPeriod(chosen.from, chosen.until)) : words.choose[by]} disabled={!chosen || already} onPress={add} />
        )
      }>
      <Segments options={BY} selected={by} onSelect={id => { setBy(id); setChosen(null); }} />
      {added && !added.placed && <AddedNotice />}
      <Picker chosen={chosen} onChoose={setChosen} isAdded={isAdded} />
    </BottomSheet>
  );
}

const PICKERS: Record<By, React.ComponentType<PickerProps>> = { year: Years, month: Months, dates: Dates };

function Years({ chosen, onChoose, isAdded }: PickerProps) {
  const [amount, setAmount] = useState(YEARS);
  const now = new Date().getFullYear();
  return (
    <View style={styles.picker}>
      <Tiles>
        {Array.from({ length: amount }, (_, i) => yearOf(now - i)).map(year => (
          <Tile key={year.from} tall title={formatPeriod(year.from, year.until)} selected={chosen?.from === year.from} added={isAdded(year)} onPress={() => onChoose(year)} />
        ))}
      </Tiles>
      <Button small kind="text" title={words.earlier} onPress={() => setAmount(amount + YEARS)} />
    </View>
  );
}

function Months({ chosen, onChoose, isAdded }: PickerProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  return (
    <View style={styles.picker}>
      <Turn title={String(year)} by="year" last={year === now.getFullYear()} onTurn={step => setYear(year + step)} />
      <Tiles>
        {text.dates.months.map((name, i) => {
          const month = monthOf(year, i);
          return (
            <Tile key={name} title={name.slice(0, 3)} label={formatPeriod(month.from, month.until)} selected={chosen?.from === month.from} future={month.from > now.getTime()} added={isAdded(month)} onPress={() => onChoose(month)} />
          );
        })}
      </Tiles>
    </View>
  );
}

function Dates({ chosen, onChoose, isAdded }: PickerProps) {
  const now = new Date();
  const [shown, setShown] = useState({ year: now.getFullYear(), month: now.getMonth() });
  // The first tap sets one day, and the second one the other end.
  const [first, setFirst] = useState<Range | null>(null);
  const { from, until } = monthOf(shown.year, shown.month);
  // Monday is the first day of the week.
  const empty = (new Date(from).getDay() + 6) % 7;
  const days = new Date(until - 1).getDate();

  const tap = (day: Range) => {
    onChoose(first ? { from: Math.min(first.from, day.from), until: Math.max(first.until, day.until) } : day);
    setFirst(first ? null : day);
  };
  const turn = (step: number) => {
    const next = new Date(dateOf(shown.year, shown.month + step));
    setShown({ year: next.getFullYear(), month: next.getMonth() });
  };
  return (
    <View style={styles.picker}>
      <Turn title={formatPeriod(from, until)} by="month" last={until > now.getTime()} onTurn={turn} />
      <View>
        <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.week}>
          {text.dates.weekdays.map(name => <Txt key={name} kind="small" color="textSecondary" maxFontSizeMultiplier={1.4} style={styles.weekday}>{name}</Txt>)}
        </View>
        <View style={styles.week}>
          {Array.from({ length: empty }, (_, i) => <View key={`empty ${i}`} style={styles.day} />)}
          {Array.from({ length: days }, (_, i) => {
            const day = { from: dateOf(shown.year, shown.month, i + 1), until: dateOf(shown.year, shown.month, i + 2) };
            return <Day key={i} name={i + 1} day={day} chosen={chosen} future={day.from > now.getTime()} added={isAdded(day)} onPress={() => tap(day)} />;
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
function Turn({ title, by, last, onTurn }: { title: string; by: 'year' | 'month'; last: boolean; onTurn: (step: number) => void }) {
  return (
    <View style={styles.turn}>
      <RoundButton icon="back" label={words.previous[by]} onPress={() => onTurn(-1)} />
      <Txt accessibilityLiveRegion="polite" kind="headline" style={styles.turnTitle}>{title}</Txt>
      <RoundButton icon="forward" label={words.next[by]} disabled={last} onPress={() => onTurn(1)} />
    </View>
  );
}

const Tiles = ({ children }: { children: React.ReactNode }) => <View accessibilityRole="radiogroup" style={styles.tiles}>{children}</View>;

type TileProps = { title: string; label?: string; tall?: boolean; selected: boolean; added: boolean; future?: boolean; onPress: () => void };

function Tile({ title, label = title, tall, selected, added, future, onPress }: TileProps) {
  return (
    <Press
      accessibilityRole="radio"
      accessibilityLabel={added ? words.alreadyAdded(label) : label}
      accessibilityState={{ checked: selected }}
      disabled={added || future}
      onPress={onPress}
      style={[styles.tile, tall && styles.tall, selected && styles.selected]}>
      {added && !future && <Icon name="tick" size={16} />}
      <Txt kind={selected ? 'headline' : 'body'} maxFontSizeMultiplier={1.5}>{title}</Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  picker: { gap: 8 },
  // Three in a row: a little less than a third, and the gaps fill the rest.
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '30%', flexGrow: 1, minHeight: 45, borderRadius: 14, borderWidth: 2, borderColor: colors.surfaceRaised, backgroundColor: colors.surfaceRaised, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  tall: { minHeight: 58 },
  selected: { borderColor: colors.white },
  turn: { flexDirection: 'row', alignItems: 'center' },
  turnTitle: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', marginBottom: 4 },
  day: { width: `${100 / 7}%`, height: 38, alignItems: 'center', justifyContent: 'center' },
  end: { position: 'absolute', top: 2, alignSelf: 'center', width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white },
  between: { position: 'absolute', top: 2, bottom: 2, left: 0, right: 0, backgroundColor: colors.selectedTab },
  fromMiddle: { left: '50%' },
  toMiddle: { right: '50%' },
  placing: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
