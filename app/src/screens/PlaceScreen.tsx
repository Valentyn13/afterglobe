import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { EmptyState, Notice, Progress } from '../components/Messages';
import { PhotoGrid } from '../components/PhotoGrid';
import { formatLength } from '../components/PhotoTile';
import { Header } from '../components/Screen';
import { SideBySide } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { useBack } from '../components/useBack';
import { isMadeUp, useKeep } from '../components/useKeep';
import { formatDates, useLibrary, type Item } from '../data/library';
import { count, LIMITS, roomLeft, thatFit, tooLong } from '../data/limits';
import { useSettings } from '../data/settings';
import { globeView } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { margin } from '../theme/theme';

const words = text.place;
const NONE: ReadonlySet<number> = new Set();

/** Everything from one place, to look at and to keep. From New it opens with selecting already on. */
export function PlaceScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Place'>) {
  const { id, name, items: ids, choose } = route.params;
  const insets = useSafeAreaInsets();
  const { dots, used, areas } = useLibrary();
  const { showPhonePhotos } = useSettings();
  const list = useRef<FlatList>(null);
  const [picked, setPicked] = useState<ReadonlySet<number> | null>(choose ? NONE : null);
  const [hint, setHint] = useState<{ title: string; body: string } | null>(null);
  const { keep, progress, failed, clear } = useKeep();

  // A group on the globe can hold several towns. Photos that the user moves to another one leave this screen.
  const [towns] = useState(() => {
    const at = new Set(choose ? [] : ids);
    return new Set(dots.filter(item => at.has(item.id)).map(item => item.townId));
  });
  const { all, sections } = useMemo(() => {
    const only = ids && new Set(ids);
    const here = dots.filter(item => (only ? only.has(item.id) && (!towns.size || towns.has(item.townId)) : item.townId === id) && (item.cover || showPhonePhotos || choose));
    const kept = here.filter(item => item.cover);
    const phone = here.filter(item => !item.cover);
    return {
      all: [...kept, ...phone],
      sections: [
        { title: kept.length ? words.kept : undefined, items: kept },
        { title: kept.length ? words.phone : undefined, items: phone },
      ],
    };
  }, [dots, ids, id, towns, choose, showPhonePhotos]);

  const canKeep = useMemo(() => all.filter(item => !item.cover && !tooLong(item)), [all]);
  const chosen = picked ? canKeep.filter(item => picked.has(item.id)) : [];
  const fits = thatFit(chosen, used);
  const pick = (items: Item[]) => {
    setHint(null);
    clear();
    setPicked(new Set(items.map(item => item.id)));
  };

  const selecting = !!picked;
  const stop = useCallback(() => {
    setHint(null);
    if (choose) navigation.goBack();
    else setPicked(null);
  }, [choose, navigation]);
  useBack(selecting && !choose, stop);

  const look = useCallback((item: Item) => navigation.navigate('Viewer', { ids: all.map(other => other.id), id: item.id }), [navigation, all]);
  const busy = !!progress;
  const toggle = useCallback(
    (item: Item) => {
      if (busy) return;
      if (item.cover) return look(item);
      if (tooLong(item)) return setHint(text.keep.long(formatLength(item.seconds)));
      setHint(null);
      clear();
      setPicked(before => {
        const after = new Set(before);
        if (!after.delete(item.id)) after.add(item.id);
        return after;
      });
    },
    [busy, look, clear],
  );
  const hold = useCallback(
    (item: Item) => {
      if (selecting) return look(item);
      setPicked(NONE);
      toggle(item);
    },
    [selecting, look, toggle],
  );

  async function keepThese(items: Item[]) {
    if (items.some(isMadeUp)) return setHint(text.keep.madeUp);
    setHint(null);
    const result = await keep(items);
    const kept = items.filter(item => result.kept.includes(item.id));
    // What is left stays selected, so the user can try again.
    if (result.failed.length || result.refused.length) {
      setPicked(new Set(result.failed));
      const [refused] = result.refused;
      const item = refused && items.find(({ id: other }) => other === refused.id);
      if (refused?.why === 'noPlace') setHint(text.keep.noPlace);
      if (refused?.why === 'full' && item) setHint(text.keep[areas.length ? 'fullHidden' : 'full'](item.video, LIMITS[item.video ? 'videos' : 'photos']));
      return;
    }
    if (choose) {
      // They fly to their place on the globe.
      globeView.set({ year: null, goTo: { id: kept[0].id }, landing: { items: kept, place: name } });
      if (navigation.isFocused()) navigation.popTo('Tabs', { screen: 'Globe' });
    } else {
      setPicked(null);
      list.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }

  const move = () => {
    if (chosen.some(isMadeUp)) return setHint(text.keep.madeUp);
    navigation.navigate('PlaceOnMap', { items: chosen.map(item => item.id) });
  };

  const over = chosen.length > fits.length;
  const wanted = count(chosen);
  const left = roomLeft(used);
  const allPicked = canKeep.length > 0 && chosen.length === canKeep.length;
  const message = failed.length ? (
    <Notice kind="error" {...text.keep.failed(failed.length)} action={{ title: text.tryAgain, onPress: () => { keepThese(all.filter(item => failed.includes(item.id))); } }} />
  ) : over ? (
    <Notice
      {...(areas.length ? text.keep.overHidden : text.keep.over(left, { photos: Math.max(0, wanted.photos - left.photos), videos: Math.max(0, wanted.videos - left.videos) }))}
      action={fits.length ? { title: text.keep.onlyFirst, onPress: () => pick(fits) } : undefined}
    />
  ) : (
    hint && <Notice {...hint} />
  );

  const end = picked
    ? !busy && canKeep.length > 0 && <Button small kind="quiet" title={allPicked ? words.none : words.all} accessibilityLabel={allPicked ? words.noneLabel : words.allLabel} onPress={() => pick(allPicked ? [] : canKeep)} />
    : canKeep.length > 0 && <Button small kind="quiet" title={words.select} onPress={() => setPicked(NONE)} />;
  const kept = all.filter(item => item.cover).length;
  return (
    <View style={styles.screen}>
      <Header title={!picked ? name : chosen.length ? words.selected(chosen.length) : words.choosing} onBack={picked ? stop : navigation.goBack} cancel={selecting} end={end} />
      {!all.length ? (
        <EmptyState icon="images" {...words.empty} />
      ) : (
        <PhotoGrid
          ref={list}
          sections={sections}
          picked={picked}
          onPress={picked ? toggle : look}
          onLongPress={hold}
          bottom={insets.bottom + 20}
          header={
            <View style={styles.facts}>
              <Txt kind="subheadStrong">{picked ? name : words.items(all.length, kept)}</Txt>
              <Txt kind="footnote" color="textSecondary">{picked ? words.hint : formatDates(all.map(item => item.takenAt))}</Txt>
            </View>
          }
        />
      )}
      {picked && all.length > 0 && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          {progress ? (
            <View style={styles.progress}><Progress title={text.keep.keeping} {...progress} /></View>
          ) : (
            <>
              {message}
              <SideBySide>
                {/* One tap can give many photos a wrong place, so many can also move at once. */}
                {!choose && <Button kind="quiet" title={text.viewer.move} disabled={!chosen.length} onPress={move} style={styles.move} />}
                <Button kind="kept" title={text.keep.button(chosen.length)} disabled={!chosen.length || over} onPress={() => { keepThese(chosen); }} style={styles.keep} />
              </SideBySide>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  facts: { paddingHorizontal: margin.screen, paddingTop: 14, paddingBottom: 12, gap: 2 },
  footer: { paddingHorizontal: margin.screen, paddingTop: 12, gap: 12 },
  move: { flex: 1 },
  keep: { flex: 2 },
  progress: { minHeight: 50, justifyContent: 'center' },
});
