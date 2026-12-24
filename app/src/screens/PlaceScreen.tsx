import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { EmptyState, Notice, Progress } from '../components/Messages';
import { PhotoGrid } from '../components/PhotoGrid';
import { BottomShade, Footer, Header, useHeaderSpace } from '../components/Screen';
import { SideBySide } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { useBack } from '../components/useBack';
import { useHoldToKeep } from '../components/useHoldToKeep';
import { isMadeUp } from '../components/useKeep';
import { useRoom } from '../components/useRoom';
import { useTripChosen } from '../components/tripChosen';
import { formatDates, useLibrary, type Item } from '../data/library';
import { tooLong } from '../data/limits';
import { useSettings } from '../data/settings';
import { globeView, widerFor } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';

const words = text.place;
const NONE: ReadonlySet<number> = new Set();
/** Anything can move, also a long video. */
const allOn = () => false;

/**
 * Everything from one place. The ticks show what is kept. A tap opens a photo, and holding it keeps it or takes it
 * off the globe right away, so there is no mode for that. Only moving many at once needs to know which ones first.
 */
export function PlaceScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Place'>) {
  const { id, name, items: ids, choose } = route.params;
  const { insets, padding } = useRoom();
  const { dots, trips } = useLibrary();
  const { showPhonePhotos } = useSettings();
  /** The ones to move. Null when the user is not moving anything. */
  const [picked, setPicked] = useState<ReadonlySet<number> | null>(null);
  const { isKept, change, keepThese, keepEverything, progress, failed, clear, hint, setHint } = useHoldToKeep();
  const top = useHeaderSpace();
  const [footerHeight, setFooterHeight] = useState(0);

  // A group on the globe can hold several towns. Photos that the user moves to another one leave this screen.
  const [towns] = useState(() => {
    const at = new Set(choose ? [] : ids);
    return new Set(dots.filter(item => at.has(item.id)).map(item => item.townId));
  });
  const here = useMemo(() => {
    const only = ids && new Set(ids);
    return dots.filter(item => (only ? only.has(item.id) && (!towns.size || towns.has(item.townId)) : item.townId === id));
  }, [dots, ids, id, towns]);
  // Kept ones come first when the screen opens. After that nothing changes its place, so the user finds a photo where they held it.
  const [first] = useState<ReadonlySet<number>>(() => new Set(here.filter(item => item.cover).map(item => item.id)));
  const [seen] = useState(() => new Set(first));
  const all = useMemo(() => {
    const shown = here.filter(item => item.cover || showPhonePhotos || choose || seen.has(item.id));
    // Also one that the user takes off the globe while phone photos are hidden can be kept again.
    for (const item of shown) seen.add(item.id);
    return shown.sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)) || (b.takenAt ?? -Infinity) - (a.takenAt ?? -Infinity) || b.id - a.id);
  }, [here, showPhonePhotos, choose, first, seen]);
  const sections = useMemo(() => [{ items: all }], [all]);

  const kept = all.filter(isKept);
  const canKeep = all.filter(item => !isKept(item) && !tooLong(item));
  const moving = !!picked;
  const busy = !!progress;
  const stop = useCallback(() => {
    setHint(null);
    setPicked(null);
  }, [setHint]);
  useBack(moving, stop);
  useTripChosen(title => {
    setPicked(null);
    setHint({ title });
  });

  const look = (item: Item) => navigation.navigate('Viewer', { ids: all.map(other => other.id), id: item.id });
  const pick = (item: Item) =>
    setPicked(before => {
      const after = new Set(before);
      if (!after.delete(item.id)) after.add(item.id);
      return after;
    });
  const chosen = picked ? all.filter(item => picked.has(item.id)) : [];
  const allPicked = chosen.length === all.length;
  const go = (screen: 'PlaceOnMap' | 'ChooseTrip') => () => {
    if (chosen.some(isMadeUp)) return setHint(text.keep.madeUp);
    navigation.navigate(screen, { items: chosen.map(item => item.id) });
  };

  // From New: these fly to their place on the globe.
  const added = choose ? all.filter(item => item.cover && !first.has(item.id)) : [];
  const seeGlobe = () => {
    globeView.set({ ...widerFor(added), goTo: { id: added[0].id }, landing: { items: added, place: name }, changed: null });
    navigation.popTo('Tabs', { screen: 'Globe' });
  };

  const message = failed.length ? (
    <Notice kind="error" {...text.keep.failed(failed.length)} action={{ title: text.tryAgain, onPress: () => { keepThese(all.filter(item => failed.includes(item.id))); } }} />
  ) : (
    hint && <Notice kind={hint.error ? 'error' : undefined} title={hint.title} body={hint.body} action={hint.action} />
  );
  const end = !all.length || busy ? undefined : picked ? (
    <Button small kind="quiet" title={allPicked ? words.none : words.all} accessibilityLabel={allPicked ? words.noneLabel : words.allLabel} onPress={() => setPicked(allPicked ? NONE : new Set(all.map(item => item.id)))} />
  ) : (
    !choose && <Button small kind="quiet" title={text.viewer.move} accessibilityLabel={words.moveLabel} onPress={() => { clear(); setHint(null); setPicked(NONE); }} />
  );
  const footer = progress ? (
    <View style={styles.progress}><Progress title={text.keep.keeping} {...progress} /></View>
  ) : picked ? (
    <>
      {message}
      <SideBySide>
        {trips.length > 0 && <Button kind="quiet" title={text.trips.pick.button} accessibilityLabel={text.trips.pick.label} disabled={!chosen.length} onPress={go('ChooseTrip')} style={styles.trip} />}
        <Button title={words.moveButton(chosen.length)} disabled={!chosen.length} onPress={go('PlaceOnMap')} style={styles.move} />
      </SideBySide>
    </>
  ) : message || added.length ? (
    <>
      {message}
      {added.length > 0 && <Button title={text.placeOnMap.seeGlobe} onPress={seeGlobe} />}
    </>
  ) : null;
  return (
    <View style={styles.screen}>
      {!all.length ? (
        <EmptyState icon="images" {...words.empty} />
      ) : (
        <PhotoGrid
          sections={sections}
          picked={picked}
          off={allOn}
          isKept={isKept}
          hint={picked ? undefined : words.holdHint}
          onPress={picked ? pick : look}
          onLongPress={picked ? look : change}
          bottom={footer ? footerHeight : insets.bottom + 20}
          header={
            <View style={[styles.facts, padding, { paddingTop: top + 14 }]}>
              <View style={styles.words}>
                <Txt kind="subheadStrong">{picked ? name : words.items(all.length, kept.length)}</Txt>
                <Txt kind="footnote" color="textSecondary">{picked ? words.moveHint : formatDates(all.map(item => item.takenAt))}</Txt>
                {!picked && <Txt kind="footnote" color="textSecondary">{words.hint}</Txt>}
              </View>
              {!picked && !busy && canKeep.length > 0 && <Button small kind="quiet" title={words.keepAll(canKeep.length)} onPress={() => keepEverything(canKeep)} />}
            </View>
          }
        />
      )}
      {footer && all.length > 0 ? <Footer bottom={insets.bottom + 16} onHeight={setFooterHeight}>{footer}</Footer> : <BottomShade />}
      <Header over title={!picked ? name : chosen.length ? words.selected(chosen.length) : words.choosing} onBack={picked ? stop : navigation.goBack} cancel={moving} end={end} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // With large text the button goes below the words.
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 10, paddingBottom: 12 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 200, gap: 2 },
  trip: { flex: 1 },
  move: { flex: 2 },
  progress: { minHeight: 50, justifyContent: 'center' },
});
