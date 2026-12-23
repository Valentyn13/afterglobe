import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Fade } from '../components/Fade';
import { EmptyState } from '../components/Messages';
import { PhotoImage } from '../components/PhotoImage';
import { Press } from '../components/Press';
import { TabScreen } from '../components/Screen';
import { Segments } from '../components/Segments';
import { Txt } from '../components/Txt';
import { useLibrary } from '../data/library';
import { text } from '../text';
import { colors, radius } from '../theme/theme';

const words = text.memories;
type By = keyof typeof words.by;
const BY = (Object.keys(words.by) as By[]).map(id => ({ id, title: words.by[id] }));

export function MemoriesScreen() {
  const { navigate } = useNavigation();
  const { keptPhotos, keptVideos, places } = useLibrary();
  const [by, setBy] = useState<By>('places');
  if (!places.length) {
    return (
      <TabScreen title={words.title}>
        <EmptyState icon="images" title={words.empty.title} body={words.empty.body} action={{ title: words.empty.button, onPress: () => navigate('Tabs', { screen: 'Globe' }) }} />
      </TabScreen>
    );
  }
  return (
    <TabScreen title={words.title} subtitle={text.keptIn(keptPhotos + keptVideos, places.length)}>
      <View style={styles.by}>
        <Segments options={BY} selected={by} onSelect={setBy} />
      </View>
      {by === 'places' ? (
        places.map(({ id, place, when, kept, cover }) => (
          <Press key={id} onPress={() => navigate('Place', { id, name: place })} style={styles.place}>
            <PhotoImage photo={cover} style={styles.cover} />
            <Fade stops={[[0, 0], [1, 0.88]]} style={styles.shade} />
            <View style={styles.words}>
              <Txt kind="title">{place}</Txt>
              <Txt kind="footnote">{words.keptWhen(kept, when)}</Txt>
            </View>
          </Press>
        ))
      ) : (
        <EmptyState icon="calendar" {...text.later} />
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  by: { marginTop: 11, marginBottom: 6 },
  place: { minHeight: 178, marginTop: 10, borderRadius: radius.card, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.surface },
  cover: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  shade: { bottom: 0, height: 110 },
  words: { paddingHorizontal: 16, paddingBottom: 13 },
});
