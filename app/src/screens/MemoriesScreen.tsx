import { useNavigation } from '@react-navigation/native';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fade } from '../components/Fade';
import { EmptyState } from '../components/Messages';
import { PhotoGrid } from '../components/PhotoGrid';
import { PhotoImage } from '../components/PhotoImage';
import { Press } from '../components/Press';
import { TabScreen, TabTitle, TOP, TopShade } from '../components/Screen';
import { Segments } from '../components/Segments';
import { useTabBarSpace } from '../components/TabBar';
import { Txt } from '../components/Txt';
import { formatMonths } from '../data/dates';
import { group, useLibrary, type Item, type KeptPlace } from '../data/library';
import { text } from '../text';
import { colors, margin, radius } from '../theme/theme';

const words = text.memories;
type By = keyof typeof words.by;
const BY = (Object.keys(words.by) as By[]).map(id => ({ id, title: words.by[id] }));

/** Everything the user kept, by place or by month. Nothing from a hidden area is in useLibrary, so it is not here either. */
export function MemoriesScreen() {
  const { navigate } = useNavigation();
  const insets = useSafeAreaInsets();
  const bottom = useTabBarSpace();
  const { keptPhotos, keptVideos, places } = useLibrary();
  const [by, setBy] = useState<By>('places');
  const open = useCallback(({ id, place }: KeptPlace) => navigate('Place', { id, name: place }), [navigate]);
  if (!places.length) {
    return (
      <TabScreen title={words.title}>
        <EmptyState icon="images" title={words.empty.title} body={words.empty.body} action={{ title: words.empty.button, onPress: () => navigate('Tabs', { screen: 'Globe' }) }} />
      </TabScreen>
    );
  }
  const header = (
    <View style={[styles.header, { paddingTop: insets.top + TOP }]}>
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
        data={places}
        keyExtractor={place => place.id}
        renderItem={({ item }) => <PlaceCard place={item} onPress={open} />}
        ListHeaderComponent={header}
        initialNumToRender={5}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: bottom }}
      />
      <TopShade />
    </View>
  );
}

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
  header: { paddingHorizontal: margin.screen, paddingBottom: 6 },
  by: { marginTop: 11 },
  place: { minHeight: 178, marginTop: 10, marginHorizontal: margin.screen, borderRadius: radius.card, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.surface },
  cover: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  // It starts above the words, also when they are large.
  shade: { top: -50, bottom: 0 },
  words: { paddingHorizontal: 16, paddingBottom: 13 },
});
