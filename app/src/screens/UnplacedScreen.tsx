import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { EmptyState } from '../components/Messages';
import { PhotoGrid, type Section } from '../components/PhotoGrid';
import { BottomShade, Footer, Header } from '../components/Screen';
import { SideBySide } from '../components/Sheet';
import { useTripChosen } from '../components/tripChosen';
import { Txt } from '../components/Txt';
import { useBack } from '../components/useBack';
import { useRoom } from '../components/useRoom';
import { dayOf, formatDay } from '../data/dates';
import { group, useLibrary, type Item } from '../data/library';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';

const words = text.unplaced;
const NONE: ReadonlySet<number> = new Set();
/** A long video can have a place, too. It only can't be kept. */
const allOn = () => false;
const capital = (day: string) => day[0].toUpperCase() + day.slice(1);

/** Photos and videos without a location, by day. The user selects some and puts them on the map. */
export function UnplacedScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Unplaced'>) {
  const { insets, padding } = useRoom();
  const library = useLibrary();
  const trip = library.trips.find(({ id }) => id === route.params?.trip);
  const unplaced = useMemo(() => (trip ? trip.items.filter(({ lat }) => lat == null) : library.unplaced), [trip, library.unplaced]);
  const heading = trip ? words.in(trip.name) : words.title;
  const [footerHeight, setFooterHeight] = useState(0);
  const [picked, setPicked] = useState<ReadonlySet<number> | null>(null);
  const chosen = useMemo(() => (picked ? unplaced.filter(({ id }) => picked.has(id)) : []), [unplaced, picked]);
  const selecting = !!picked;
  const stop = useCallback(() => setPicked(null), []);
  useBack(selecting, stop);
  useTripChosen(stop);

  const change = useCallback((items: Item[], on: boolean) => {
    setPicked(before => {
      const after = new Set(before);
      for (const { id } of items) {
        if (on) after.add(id);
        else after.delete(id);
      }
      return after;
    });
  }, []);
  const days = useMemo(() => group(unplaced, ({ takenAt }) => (takenAt == null ? '' : String(dayOf(takenAt)))), [unplaced]);
  const sections = useMemo(
    () =>
      days.map(([day, items]): Section => {
        const title = day ? formatDay(Number(day)) : words.noDate;
        const all = !!picked && items.every(({ id }) => picked.has(id));
        return {
          title: capital(title),
          action: { title: all ? words.unselect : words.select(items.length), label: all ? words.unselectLabel(title) : words.selectLabel(items.length, title), onPress: () => change(items, !all) },
          items,
        };
      }),
    [days, picked, change],
  );

  const look = useCallback((item: Item) => navigation.navigate('Viewer', { ids: unplaced.map(({ id }) => id), id: item.id }), [navigation, unplaced]);
  const toggle = useCallback((item: Item) => change([item], !picked?.has(item.id)), [change, picked]);
  const allPicked = chosen.length === unplaced.length;
  if (!unplaced.length) {
    return (
      <View style={styles.screen}>
        <Header title={heading} onBack={navigation.goBack} />
        <EmptyState icon="pin" {...words.empty} />
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <Header
        title={!selecting ? heading : chosen.length ? text.place.selected(chosen.length) : text.place.choosing}
        onBack={selecting ? stop : navigation.goBack}
        cancel={selecting}
        end={
          selecting && <Button small kind="quiet" title={allPicked ? text.place.none : text.place.all} accessibilityLabel={allPicked ? text.place.noneLabel : text.place.allLabel} onPress={() => setPicked(allPicked ? NONE : new Set(unplaced.map(({ id }) => id)))} />
        }
      />
      <PhotoGrid
        below
        sections={sections}
        picked={picked}
        off={allOn}
        onPress={selecting ? toggle : look}
        onLongPress={selecting ? look : toggle}
        bottom={selecting ? footerHeight : insets.bottom + 20}
        header={
          <View style={[styles.facts, padding]}>
            <Txt kind="subheadStrong">{words.count(unplaced.length)}</Txt>
            <Txt kind="footnote" color="textSecondary">{selecting ? words.hintSelecting : words.hint}</Txt>
          </View>
        }
      />
      {selecting ? (
        <Footer bottom={insets.bottom + 16} onHeight={setFooterHeight}>
          <SideBySide>
            {library.trips.length > 0 && <Button kind="quiet" title={text.trips.pick.button} accessibilityLabel={text.trips.pick.label} disabled={!chosen.length} onPress={() => navigation.navigate('ChooseTrip', { items: chosen.map(({ id }) => id) })} style={styles.trip} />}
            <Button title={words.button(chosen.length)} disabled={!chosen.length} onPress={() => navigation.navigate('PlaceOnMap', { items: chosen.map(({ id }) => id) })} style={styles.place} />
          </SideBySide>
        </Footer>
      ) : (
        <BottomShade />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  trip: { flex: 1 },
  place: { flex: 2.4 },
  facts: { paddingTop: 14, paddingBottom: 4, gap: 2 },
});
