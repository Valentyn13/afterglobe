import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { EmptyState, Notice, Progress } from '../components/Messages';
import { PhotoGrid } from '../components/PhotoGrid';
import { formatLength } from '../components/PhotoTile';
import { BottomShade, Footer, Header, useHeaderSpace } from '../components/Screen';
import { Txt } from '../components/Txt';
import { useBack } from '../components/useBack';
import { isMadeUp, useKeep } from '../components/useKeep';
import { keepAll, removeKept, type KeepResult } from '../data/keeping';
import { formatDates, useLibrary, type Item } from '../data/library';
import { count, LIMITS, roomLeft, thatFit, tooLong } from '../data/limits';
import { photoStatus } from '../data/photos';
import { useSettings } from '../data/settings';
import { globeView } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { margin } from '../theme/theme';

const words = text.place;
const NONE: ReadonlySet<number> = new Set();
/** Anything can move, also a long video. */
const allOn = () => false;

type Hint = { title: string; body?: string; error?: boolean; action?: { title: string; onPress: () => void } };

/**
 * Everything from one place. The ticks show what is kept. A tap opens a photo, and holding it keeps it or takes it
 * off the globe right away, so there is no mode for that. Only moving many at once needs to know which ones first.
 */
export function PlaceScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Place'>) {
  const { id, name, items: ids, choose } = route.params;
  const insets = useSafeAreaInsets();
  const { dots, used, areas } = useLibrary();
  const { showPhonePhotos } = useSettings();
  const { access } = photoStatus.use();
  /** The ones to move. Null when the user is not moving anything. */
  const [picked, setPicked] = useState<ReadonlySet<number> | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  /** What the user just changed, until the library says the same. So the tick changes at once. */
  const [wanted, setWanted] = useState<ReadonlyMap<number, boolean>>(new Map());
  const { keep, progress, failed, clear } = useKeep();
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

  useEffect(() => {
    setWanted(before => {
      if (!before.size) return before;
      const now = new Map(dots.map(item => [item.id, !!item.cover]));
      const after = new Map([...before].filter(([one, kept]) => now.has(one) && now.get(one) !== kept));
      return after.size === before.size ? before : after;
    });
  }, [dots, wanted]);
  const isKept = useCallback((item: Item) => wanted.get(item.id) ?? !!item.cover, [wanted]);
  const want = (item: Item, kept: boolean | null) =>
    setWanted(before => {
      const after = new Map(before);
      if (kept == null) after.delete(item.id);
      else after.set(item.id, kept);
      return after;
    });

  const kept = all.filter(isKept);
  const canKeep = all.filter(item => !isKept(item) && !tooLong(item));
  const moving = !!picked;
  const busy = !!progress;
  const stop = useCallback(() => {
    setHint(null);
    setPicked(null);
  }, []);
  useBack(moving, stop);

  const isFull = (video: boolean): Hint => text.keep[areas.length ? 'fullHidden' : 'full'](video, LIMITS[video ? 'videos' : 'photos']);
  /** Says why something was not kept. */
  const explain = ({ refused }: KeepResult, items: Item[]) => {
    const [one] = refused;
    const item = one && items.find(other => other.id === one.id);
    if (one?.why === 'noPlace') setHint(text.keep.noPlace);
    if (one?.why === 'full' && item) setHint(isFull(item.video));
  };

  const change = async (item: Item) => {
    if (busy || wanted.has(item.id)) return;
    clear();
    setHint(null);
    if (isMadeUp(item)) return setHint(text.keep.madeUp);
    if (item.cover) {
      // Holding it again would not bring this one back, so the app asks first.
      if (!item.phoneId || access === 'none') return navigation.navigate('RemoveKept', { id: item.id, stay: true });
      want(item, false);
      try {
        await removeKept(item.id);
        AccessibilityInfo.announceForAccessibility(words.removed);
      } catch (error) {
        console.warn('A memory could not be removed', error);
        want(item, null);
        setHint({ ...text.remove.failed, error: true });
      }
      return;
    }
    if (tooLong(item)) return setHint(text.keep.long(formatLength(item.seconds)));
    if (!roomLeft(used)[item.video ? 'videos' : 'photos']) return setHint(isFull(item.video));
    want(item, true);
    const result = await keepAll([item.id]).catch((error): KeepResult => {
      console.warn('A photo could not be kept', error);
      return { kept: [], failed: [item.id], refused: [] };
    });
    if (result.kept.length) return AccessibilityInfo.announceForAccessibility(text.keep.done(1));
    want(item, null);
    if (result.failed.length) setHint({ ...text.keep.failed(1), error: true, action: { title: text.tryAgain, onPress: () => { change(item); } } });
    else explain(result, [item]);
  };

  const keepThese = async (items: Item[]) => {
    if (items.some(isMadeUp)) return setHint(text.keep.madeUp);
    setHint(null);
    const result = await keep(items);
    explain(result, items);
    // One tap changed many, so one tap can also take it back.
    if (result.kept.length > 1 && !result.failed.length && !result.refused.length) setHint({ title: text.keep.done(result.kept.length), action: { title: words.undo, onPress: () => { takeBack(result.kept); } } });
  };
  const takeBack = async (which: number[]) => {
    setHint(null);
    setWanted(new Map(which.map(one => [one, false])));
    for (const one of which) {
      try {
        await removeKept(one);
      } catch (error) {
        console.warn('A memory could not be removed', error);
        setWanted(new Map());
        return setHint({ ...text.remove.failed, error: true });
      }
    }
  };
  const keepEverything = () => {
    clear();
    const fits = thatFit(canKeep, used);
    if (fits.length === canKeep.length) return keepThese(canKeep);
    const [left, more] = [roomLeft(used), count(canKeep)];
    setHint({
      ...(areas.length ? text.keep.overHidden : text.keep.over(left, { photos: Math.max(0, more.photos - left.photos), videos: Math.max(0, more.videos - left.videos) })),
      action: fits.length ? { title: text.keep.whatFits, onPress: () => { keepThese(fits); } } : undefined,
    });
  };

  const look = (item: Item) => navigation.navigate('Viewer', { ids: all.map(other => other.id), id: item.id });
  const pick = (item: Item) =>
    setPicked(before => {
      const after = new Set(before);
      if (!after.delete(item.id)) after.add(item.id);
      return after;
    });
  const chosen = picked ? all.filter(item => picked.has(item.id)) : [];
  const allPicked = chosen.length === all.length;
  const move = () => {
    if (chosen.some(isMadeUp)) return setHint(text.keep.madeUp);
    navigation.navigate('PlaceOnMap', { items: chosen.map(item => item.id) });
  };

  // From New: these fly to their place on the globe.
  const added = choose ? all.filter(item => item.cover && !first.has(item.id)) : [];
  const seeGlobe = () => {
    globeView.set({ year: null, goTo: { id: added[0].id }, landing: { items: added, place: name }, changed: null });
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
      <Button title={words.moveButton(chosen.length)} disabled={!chosen.length} onPress={move} />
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
            <View style={[styles.facts, { paddingTop: top + 14 }]}>
              <View style={styles.words}>
                <Txt kind="subheadStrong">{picked ? name : words.items(all.length, kept.length)}</Txt>
                <Txt kind="footnote" color="textSecondary">{picked ? words.moveHint : formatDates(all.map(item => item.takenAt))}</Txt>
                {!picked && <Txt kind="footnote" color="textSecondary">{words.hint}</Txt>}
              </View>
              {!picked && !busy && canKeep.length > 0 && <Button small kind="quiet" title={words.keepAll(canKeep.length)} onPress={keepEverything} />}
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
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 10, paddingHorizontal: margin.screen, paddingBottom: 12 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 200, gap: 2 },
  progress: { minHeight: 50, justifyContent: 'center' },
});
