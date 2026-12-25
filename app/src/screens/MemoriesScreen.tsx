import { useNavigation } from '@react-navigation/native';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Fade } from '../components/Fade';
import { EmptyState, Notice } from '../components/Messages';
import { PhotoGrid } from '../components/PhotoGrid';
import { PhotoImage } from '../components/PhotoImage';
import { Press } from '../components/Press';
import { TabScreen, TabTitle, TOP, TopShade } from '../components/Screen';
import { Segments } from '../components/Segments';
import { useTabBarSpace } from '../components/TabBar';
import { UploadNotice, useUploadCounts } from '../components/UploadNotice';
import { Txt } from '../components/Txt';
import { useRoom, useSameTop, WIDEST } from '../components/useRoom';
import { formatMonths } from '../data/dates';
import { group, pictureOf, useLibrary, type Item, type KeptPlace, type Picture } from '../data/library';
import { useSettings } from '../data/settings';
import { clashIn, formatTrip } from '../data/trips';
import { text } from '../text';
import { colors, radius } from '../theme/theme';

const words = text.memories;
type By = keyof typeof words.by;
const BY = (Object.keys(words.by) as By[]).map(id => ({ id, title: words.by[id] }));

/** Everything the user kept, by place or by month, and the trips. Nothing from a hidden area is in useLibrary, so it is not here either. */
export function MemoriesScreen() {
  const { navigate } = useNavigation();
  const { insets, padding, sideways } = useRoom();
  const bottom = useTabBarSpace();
  const { keptPhotos, keptVideos, places } = useLibrary();
  const { sending, quiet, waitsFor, coming, comingWaitsFor } = useUploadCounts();
  const { account, accountRead } = useSettings();
  const looking = !!account && accountRead !== account.id;
  const [by, setBy] = useState<By>('places');
  const columns = sideways ? 2 : 1;
  const rows = useMemo(() => Array.from({ length: Math.ceil(places.length / columns) }, (_, i) => places.slice(i * columns, (i + 1) * columns)), [places, columns]);
  const list = useRef<FlatList<KeptPlace[]>>(null);
  // The header without the part behind the clock, which changes when the user turns the phone.
  const headerHeight = useRef(0);
  const rowHeight = useRef(0);
  const same = useSameTop(list, columns, rows, hasSamePlace, index => headerHeight.current + index * (rowHeight.current + GAP));
  const open = useCallback(({ id, place }: KeptPlace) => navigate('Place', { id, name: place }), [navigate]);
  const header = (
    <View onLayout={({ nativeEvent }) => { headerHeight.current = nativeEvent.layout.height - insets.top; }} style={[styles.header, padding, { paddingTop: insets.top + TOP }]}>
      <TabTitle title={words.title} subtitle={[
        text.keptIn(keptPhotos + keptVideos, places.length),
        coming > 0 && !comingWaitsFor && text.uploads.coming(quiet ? null : coming),
        sending > 0 && !waitsFor && text.uploads.now(quiet ? null : sending),
      ].filter(Boolean).join(', ')} />
      <UploadNotice />
      <View style={styles.by}>
        <Segments options={BY} selected={by} onSelect={setBy} />
      </View>
    </View>
  );
  if (by === 'trips') return <ByTrip header={header} bottom={bottom} looking={looking} />;
  if (!places.length) {
    return (
      <TabScreen title={words.title}>
        <View style={styles.by}><Segments options={BY} selected={by} onSelect={setBy} /></View>
        {looking ? (
          <EmptyState icon="images" {...words.looking} />
        ) : (
          <EmptyState icon="images" title={words.empty.title} body={words.empty.body} action={{ title: words.empty.button, onPress: () => navigate('Tabs', { screen: 'Globe' }) }} />
        )}
      </TabScreen>
    );
  }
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
  <CoverCard title={place.place} note={words.keptWhen(place.kept, place.when)} cover={place.cover} onPress={() => onPress(place)} />
));

function CoverCard({ title, note, tag, cover, onPress }: { title: string; note: string; tag?: string; cover?: Picture; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={[styles.place, !cover && styles.noCover]}>
      {cover && <PhotoImage photo={cover} style={styles.cover} />}
      <View style={styles.words}>
        {cover && <Fade stops={[[0, 0], [1, 0.88]]} style={styles.shade} />}
        {tag && <Txt kind="footnoteStrong">{tag}</Txt>}
        <Txt kind="title">{title}</Txt>
        <Txt kind="footnote">{note}</Txt>
      </View>
    </Press>
  );
}

/** Also trips with nothing kept. The active one comes first. */
function ByTrip({ header, bottom, looking }: { header: React.ReactElement; bottom: number; looking: boolean }) {
  const { navigate } = useNavigation();
  const { trips } = useLibrary();
  const { padding, sideways } = useRoom();
  const say = text.trips;
  const columns = sideways ? 2 : 1;
  const rows = Array.from({ length: Math.ceil(trips.length / columns) }, (_, i) => trips.slice(i * columns, (i + 1) * columns));
  const start = () => navigate('EditTrip', {});
  const clash = clashIn(trips);
  return (
    <View style={styles.screen}>
      <FlatList
        data={rows}
        keyExtractor={([trip]) => String(trip.id)}
        renderItem={({ item: row }) => (
          <View style={[styles.row, padding]}>
            {row.map(trip => {
              const cover = trip.items.find(item => item.cover) ?? trip.items[0];
              return <CoverCard key={trip.id} title={trip.name} note={`${formatTrip(trip)}. ${say.items(trip.items.length, trip.kept)}`} tag={trip.until == null ? say.active : undefined} cover={cover && pictureOf(cover)} onPress={() => navigate('Trip', { id: trip.id })} />;
            })}
            {row.length < columns && <View style={styles.noPlace} />}
          </View>
        )}
        ListHeaderComponent={
          <>
            {header}
            {clash && <View style={[styles.start, padding]}><Notice icon="trip" {...say.twoPhones(clash[0].name, clash[1].name)} action={{ title: say.edit, onPress: () => navigate('EditTrip', { id: clash[0].id }) }} /></View>}
            {trips.length > 0 && <View style={[styles.start, padding]}><Button kind="quiet" title={say.start} onPress={start} /></View>}
          </>
        }
        ListEmptyComponent={looking ? <EmptyState icon="trip" {...words.looking} /> : <EmptyState icon="trip" title={say.empty.title} body={say.empty.body} action={{ title: say.start, onPress: start }} />}
        initialNumToRender={5}
        windowSize={7}
        contentContainerStyle={[styles.trips, { paddingBottom: bottom }]}
      />
      <TopShade />
    </View>
  );
}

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
  start: { paddingTop: 10 },
  trips: { flexGrow: 1 },
  noCover: { minHeight: 96 },
  noPlace: { flex: 1 },
  place: { flex: 1, minHeight: 178, borderRadius: radius.card, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.surface },
  cover: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  // It starts above the words, also when they are large.
  shade: { top: -50, bottom: 0 },
  words: { paddingHorizontal: 16, paddingBottom: 13 },
});
