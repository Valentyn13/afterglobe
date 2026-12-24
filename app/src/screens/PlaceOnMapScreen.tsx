import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Notice, Progress } from '../components/Messages';
import { PhotoImage } from '../components/PhotoImage';
import { PlacePicker, STREETS, UnderMap, useBesideMap, type Picker } from '../components/PlacePicker';
import { Press } from '../components/Press';
import { Header, useHeaderSpace } from '../components/Screen';
import { Count } from '../components/RoundButton';
import { SideBySide } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { isMadeUp, useKeep } from '../components/useKeep';
import { useRoom } from '../components/useRoom';
import { areaAt, type Area, type Place } from '../data/areas';
import { dayOf } from '../data/dates';
import { pictureOf, refreshLibrary, useItems, useLibrary, type Item } from '../data/library';
import { thatFit, tooLong } from '../data/limits';
import { clearPlace, setPlace, undoPlace, type Before } from '../data/placing';
import { suggest } from '../data/suggest';
import { townAt } from '../data/towns';
import { globeView, widerFor } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { colors, markShade, radius, TOUCH } from '../theme/theme';

const words = text.placeOnMap;
const PIN = 56;
/** Without any idea where it was, the map shows a large part of the Earth. */
const ANYWHERE = { lat: 40, lng: 15, zoom: 1.5 };

type Done = { items: Item[]; town: string; townId: string; before: Before | null; area?: Area };

/** The user chooses where photos were taken, or gives them another place. Nothing gets a place before they confirm it. */
export function PlaceOnMapScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'PlaceOnMap'>) {
  const items = useItems(route.params.items);
  const { dots, areas } = useLibrary();
  const picker = useRef<Picker>(null);
  const headerSpace = useHeaderSpace();
  const { insets } = useRoom();
  const { sideways, layout, panel } = useBesideMap(0.36, 280);
  const [first] = useState<Item | undefined>(items[0]);
  const placing = first?.lat == null;
  const suggestions = useMemo(() => (placing ? suggest(items, dots) : []), [placing, items, dots]);
  const [start] = useState(() => {
    if (first?.lat != null) return { lat: first.lat, lng: first.lng!, zoom: STREETS };
    return suggestions[0] ? { ...suggestions[0], zoom: STREETS } : ANYWHERE;
  });
  // Null while the map shows no place in particular.
  const [at, setAt] = useState<Place | null>(start === ANYWHERE ? null : start);
  const [moved, setMoved] = useState(false);
  const [moving, setMoving] = useState(false);
  const [searching, setSearching] = useState(false);
  // On its side, the phone has room for the keyboard and the towns, and for nothing else.
  const onlySearch = sideways && searching;
  const top = onlySearch ? insets.top : headerSpace;
  const [state, setState] = useState<'choosing' | 'saving' | 'failed'>('choosing');
  const [done, setDone] = useState<Done | null>(null);

  const town = at && townAt(at.lat, at.lng);
  const area = at && areaAt(areas, at);
  const manyDays = new Set(items.map(({ takenAt }) => takenAt != null && dayOf(takenAt))).size > 1;
  const madeUp = items.some(isMadeUp);
  const ids = () => items.map(item => item.id);

  const run = async (change: () => Promise<unknown>) => {
    setState('saving');
    try {
      await change();
    } catch (error) {
      console.warn('The place could not be saved', error);
      setState('failed');
    }
  };
  /** Exactly the place whose name is on the screen. */
  const save = (place: Place) =>
    run(async () => {
      const { id: townId, name } = townAt(place.lat, place.lng);
      const inside = areaAt(areas, place);
      const before = await setPlace(ids(), place);
      if (placing || inside) return setDone({ items, town: name, townId, before, area: inside });
      // Someone who only moves something sees it at its new place.
      globeView.set({ ...widerFor(items), goTo: place, landing: null, changed: words.moved(items.length, name) });
      navigation.popTo('Tabs', { screen: 'Globe' });
    });
  const reset = () =>
    run(async () => {
      const inside = await clearPlace(ids());
      if (inside) setDone({ items, town: '', townId: '', before: null, area: inside });
      else navigation.goBack();
    });
  // Only what the user has placed, and only when they all go back to the same kind of place.
  const own = items.every(item => item.located);
  const canReset = !placing && items.length > 0 && items.every(item => item.byHand) && (own || items.every(item => !item.located && !item.cover));

  const picture = items[0] ?? first;
  const n = done?.items.length ?? items.length;
  return (
    <View style={layout}>
      <PlacePicker
        ref={picker}
        top={top}
        searchInHeader
        start={start}
        searching={searching}
        onSearching={setSearching}
        still={!!done}
        onPlace={place => {
          setMoving(!place);
          setMoved(true);
          if (place) setAt(place);
        }}>
        <View style={styles.pin}>
          <View style={[styles.picture, !!picture?.cover && styles.kept]}>{picture && <PhotoImage photo={pictureOf(picture)} style={styles.photo} />}</View>
          {n > 1 && <Count big value={n} style={styles.count} />}
          <View style={styles.stem} />
          <View style={styles.point} />
        </View>
      </PlacePicker>
      {searching ? null : done ? (
        <UnderMap panel={panel} top={top}><AfterPlacing done={done} /></UnderMap>
      ) : (
        <UnderMap
          panel={panel}
          top={top}
          buttons={
            <>
              <Button title={words.button[placing ? 'place' : 'move'](items.length)} disabled={state === 'saving' || !items.length || !at || moving || madeUp} onPress={() => { if (at) save(at); }} />
              {canReset && !madeUp && <Button kind="quiet" title={own ? words.toOwn : words.toUnplaced} disabled={state === 'saving'} onPress={reset} />}
            </>
          }>
          {state === 'failed' && <Notice kind="error" title={words.failed} body={text.olderPhotos.result.failedBody} />}
          {madeUp && <Notice {...text.keep.madeUp} />}
          <View accessibilityLiveRegion="polite" style={styles.where}>
            <Txt accessibilityRole="header" kind="title" numberOfLines={1}>{town?.name ?? words.nowhere}</Txt>
            <Txt kind="footnote" color="textSecondary">{area ? words.inHidden(area.name) : suggestions.length && !moved ? words.suggested(manyDays) : `${words.hint} ${words.note}`}</Txt>
          </View>
          {(suggestions.length > 1 || (suggestions.length > 0 && moved)) && (
            <View style={styles.suggestions}>
              <Txt kind="footnote" color="textSecondary">{words.sameDay(manyDays)}</Txt>
              {suggestions.map(one => (
                <Press key={one.id} accessibilityLabel={words.goTo(one.town)} onPress={() => picker.current?.goTo(one, STREETS)} style={styles.suggestion}>
                  <Txt kind="footnoteStrong" numberOfLines={1}>{one.town}</Txt>
                </Press>
              ))}
            </View>
          )}
        </UnderMap>
      )}
      {!onlySearch && <Header over title={words.title[placing ? 'place' : 'move']} onBack={navigation.goBack} cancel={done ? 'close' : true} panel={sideways ? panel : 0} />}
    </View>
  );
}

/** The photos have a place now, so the user can keep them. They can also go back. */
function AfterPlacing({ done: { items, town, townId, before, area } }: { done: Done }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { used } = useLibrary();
  const { keep, progress, failed } = useKeep();
  const [kept, setKept] = useState<number[]>([]);
  const undo = before && (
    <Button kind="quiet" title={words.undo} style={styles.half} onPress={async () => {
      try {
        await undoPlace(before);
        // The screen behind this one closes when it has nothing to show, so they must be back first.
        await refreshLibrary();
      } catch (error) {
        console.warn('A place could not be taken back', error);
      }
      navigation.goBack();
    }} />
  );
  if (area) {
    return (
      <>
        <Says {...words.hidden(items.length, area.name)} />
        <SideBySide>
          {undo}
          <Button title={text.olderPhotos.result.ok} onPress={navigation.goBack} style={styles.half} />
        </SideBySide>
      </>
    );
  }
  if (progress) return <View style={styles.progress}><Progress title={text.keep.keeping} {...progress} /></View>;
  if (kept.length) {
    const seeGlobe = () => {
      const landing = items.filter(({ id }) => kept.includes(id));
      globeView.set({ ...widerFor(landing), goTo: { id: kept[0] }, landing: { items: landing, place: town }, changed: null });
      navigation.popTo('Tabs', { screen: 'Globe' });
    };
    return (
      <>
        <Says title={words.kept(kept.length, town)} body={failed.length ? text.keep.failed(failed.length).title : words.keptBody} />
        <Button title={words.seeGlobe} onPress={seeGlobe} />
        <Button kind="quiet" title={words.done} onPress={navigation.goBack} />
      </>
    );
  }
  const canKeep = items.filter(item => !tooLong(item));
  const fits = thatFit(canKeep, used).length === canKeep.length;
  const many = items.length > 1;
  return (
    <>
      {failed.length > 0 && <Notice kind="error" {...text.keep.failed(failed.length)} />}
      <Says title={words.placed(items.length, town)} body={canKeep.length < items.length ? words.noLong : many ? words.keepThem : words.keepIt} />
      {canKeep.length > 0 && fits && <Button kind="kept" title={text.keep.button(many ? canKeep.length : 0)} onPress={() => { keep(canKeep).then(result => setKept(result.kept)); }} />}
      {canKeep.length > 0 && (many || !fits) && (
        <Button kind="quiet" title={words.chooseKeep} onPress={() => navigation.replace('Place', { id: townId, name: town, items: items.map(({ id }) => id), choose: true })} />
      )}
      <SideBySide>
        {undo}
        <Button kind="quiet" title={text.notNow} onPress={navigation.goBack} style={styles.half} />
      </SideBySide>
    </>
  );
}

const Says = ({ title, body }: { title: string; body: string }) => (
  <View accessibilityLiveRegion="polite" style={styles.where}>
    <Txt accessibilityRole="header" kind="title">{title}</Txt>
    <Txt kind="footnote" color="textSecondary">{body}</Txt>
  </View>
);

const STEM = 14;
const POINT = 8;
const styles = StyleSheet.create({
  // The middle of the point is the middle of the map.
  pin: { position: 'absolute', bottom: -POINT / 2, width: PIN, alignItems: 'center' },
  picture: { width: PIN, height: PIN, borderRadius: 14, borderWidth: 2.5, borderColor: colors.white, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
  kept: { borderColor: colors.kept },
  photo: { width: '100%', height: '100%' },
  count: { top: -7, right: -7, alignItems: 'flex-end' },
  stem: { width: 2, height: STEM, backgroundColor: colors.white, boxShadow: markShade },
  point: { width: POINT, height: POINT, borderRadius: POINT / 2, backgroundColor: colors.white, boxShadow: markShade },
  where: { gap: 4 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  suggestion: { minHeight: TOUCH, maxWidth: '100%', paddingHorizontal: 16, borderRadius: radius.round, backgroundColor: colors.surfaceRaised, justifyContent: 'center' },
  half: { flex: 1 },
  progress: { minHeight: 50, justifyContent: 'center' },
});
