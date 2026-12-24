import { useNavigation } from '@react-navigation/native';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Fade } from '../components/Fade';
import { EmptyState } from '../components/Messages';
import { PhotoGrid } from '../components/PhotoGrid';
import { PhotoImage } from '../components/PhotoImage';
import { Press } from '../components/Press';
import { TabScreen, TabTitle, TOP, TopShade } from '../components/Screen';
import { Segments } from '../components/Segments';
import { useTabBarSpace } from '../components/TabBar';
import { Txt } from '../components/Txt';
import { useRoom, useSameTop, WIDEST } from '../components/useRoom';
import { formatMonths } from '../data/dates';
import { group, useLibrary, type Item, type KeptPlace } from '../data/library';
import { text } from '../text';
import { colors, radius } from '../theme/theme';

const words = text.memories;
type By = keyof typeof words.by;
const BY = (Object.keys(words.by) as By[]).map(id => ({ id, title: words.by[id] }));

/** Everything the user kept, by place or by month. Nothing from a hidden area is in useLibrary, so it is not here either. */
export function MemoriesScreen() {
  const { navigate } = useNavigation();
  const { insets, padding, sideways } = useRoom();
  const bottom = useTabBarSpace();
  const { keptPhotos, keptVideos, places } = useLibrary();
  const [by, setBy] = useState<By>('places');
  const columns = sideways ? 2 : 1;
  const rows = useMemo(() => Array.from({ length: Math.ceil(places.length / columns) }, (_, i) => places.slice(i * columns, (i + 1) * columns)), [places, columns]);
  const list = useRef<FlatList<KeptPlace[]>>(null);
  // The header without the part behind the clock, which changes when the user turns the phone.
  const headerHeight = useRef(0);
  const rowHeight = useRef(0);
  const same = useSameTop(list, columns, rows, hasSamePlace, index => headerHeight.current + index * (rowHeight.current + GAP));
  const open = useCallback(({ id, place }: KeptPlace) => navigate('Place', { id, name: place }), [navigate]);
  if (!places.length) {
    return (
      <TabScreen title={words.title}>
        <EmptyState icon="images" title={words.empty.title} body={words.empty.body} action={{ title: words.empty.button, onPress: () => navigate('Tabs', { screen: 'Globe' }) }} />
      </TabScreen>
    );
  }
  const header = (
    <View onLayout={({ nativeEvent }) => { headerHeight.current = nativeEvent.layout.height - insets.top; }} style={[styles.header, padding, { paddingTop: insets.top + TOP }]}>
      <TabTitle title={words.title} subtitle={text.keptIn(keptPhotos + keptVideos, places.length)} />
      <View style={styles.by}>
        <Segments options={BY} selected={by} onSelect={setBy} />
      </View>
    </View>
  );
  if (by === 'dates') return <ByDate header={header} bottom={bottom} />;
  // Someone who travels a lot has hundreds of places, so only the covers near the screen are loaded.
  return (
    <View style={styles.screen}>
      <FlatList
        ref={list}
        {...same}
        data={rows}
        keyExtractor={([place]) => place.id}
        renderItem={({ item: row }) => (
          <View onLayout={({ nativeEvent }) => { rowHeight.current = nativeEvent.layout.height; }} style={[styles.row, padding]}>
            {row.map(place => <PlaceCard key={place.id} place={place} onPress={open} />)}
            {row.length < columns && <View style={styles.noPlace} />}
          </View>
        )}
        ListHeaderComponent={header}
        initialNumToRender={5}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: bottom }}
      />
      <TopShade />
    </View>
  );
}

/** Between the cards. */
const GAP = 10;
const hasSamePlace = (row: KeptPlace[], [seen]: KeptPlace[]) => row.some(({ id }) => id === seen.id);

const PlaceCard = memo(({ place, onPress }: { place: KeptPlace; onPress: (place: KeptPlace) => void }) => (
  <Press onPress={() => onPress(place)} style={styles.place}>
    <PhotoImage photo={place.cover} style={styles.cover} />
    <View style={styles.words}>
      <Fade stops={[[0, 0], [1, 0.88]]} style={styles.shade} />
      <Txt kind="title">{place.place}</Txt>
      <Txt kind="footnote">{words.keptWhen(place.kept, place.when)}</Txt>
    </View>
  </Press>
));

/** Months, from new to old. */
function ByDate({ header, bottom }: { header: React.ReactElement; bottom: number }) {
  const { navigate } = useNavigation();
  const { dots } = useLibrary();
  const { sections, ids } = useMemo(() => {
    const kept = dots.filter(item => item.cover);
    const months = group(kept, ({ takenAt }) => (takenAt == null ? text.viewer.noDate : formatMonths(takenAt, takenAt)));
    return { sections: months.map(([title, items]) => ({ title, items })), ids: kept.map(item => item.id) };
  }, [dots]);
  const look = useCallback((item: Item) => navigate('Viewer', { ids, id: item.id }), [navigate, ids]);
  return (
    <View style={styles.screen}>
      <PhotoGrid allKept header={header} sections={sections} picked={null} onPress={look} bottom={bottom} />
      <TopShade />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingBottom: 6 },
  by: { width: '100%', maxWidth: WIDEST, marginTop: 11 },
  row: { flexDirection: 'row', gap: GAP, marginTop: GAP },
  noPlace: { flex: 1 },
  place: { flex: 1, minHeight: 178, borderRadius: radius.card, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.surface },
  cover: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  // It starts above the words, also when they are large.
  shade: { top: -50, bottom: 0 },
  words: { paddingHorizontal: 16, paddingBottom: 13 },
});
