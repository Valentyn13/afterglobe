import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { PhotoImage } from '../components/PhotoImage';
import { Pill } from '../components/Pill';
import { RoundButton } from '../components/RoundButton';
import { TOP } from '../components/Screen';
import { useTabBarSpace } from '../components/TabBar';
import { Txt } from '../components/Txt';
import { useLibrary } from '../data/library';
import { saveSettings, useSettings } from '../data/settings';
import { Globe } from '../globe/Globe';
import { text } from '../text';
import { colors, margin, radius, TOUCH } from '../theme/theme';

const words = text.globe;

export function GlobeScreen() {
  const insets = useSafeAreaInsets();
  const bottom = useTabBarSpace() - 10;
  const { navigate } = useNavigation();
  const { showPhonePhotos } = useSettings();
  const library = useLibrary();
  const [newest] = library.newGroups;
  const [controls, setControls] = useState(TOUCH);
  return (
    <View style={styles.screen}>
      <Globe bottom={bottom + controls + 10} dots={library.dots} phonePhotos={showPhonePhotos} />
      <View pointerEvents="box-none" style={[styles.header, { top: insets.top + TOP }]}>
        <View pointerEvents="none" style={styles.names}>
          <Txt accessibilityRole="header" kind="appName" maxFontSizeMultiplier={1.6}>{text.appName}</Txt>
          <Txt kind="footnote" color="textSecondary" maxFontSizeMultiplier={1.8}>{text.keptIn(library.keptPhotos + library.keptVideos, library.places.length)}</Txt>
        </View>
        {library.unplaced > 0 && <RoundButton glass icon="unplaced" label={words.unplaced(library.unplaced)} count={library.unplaced} onPress={() => navigate('Unplaced')} />}
      </View>
      <View pointerEvents="box-none" onLayout={event => setControls(event.nativeEvent.layout.height)} style={[styles.controls, { bottom }]}>
        <View pointerEvents="box-none" style={styles.pills}>
          <Pill
            icon={showPhonePhotos ? 'eye' : 'eyeOff'}
            title={words.phonePhotos}
            accessibilityRole="switch"
            accessibilityState={{ checked: showPhonePhotos }}
            onPress={() => saveSettings({ showPhonePhotos: !showPhonePhotos })}
          />
          <Pill icon="calendar" title={words.allYears} onPress={() => navigate('YearMenu')} />
          <Pill icon="plus" title={words.older} accessibilityLabel={text.addOlder} onPress={() => navigate('OlderPhotos')} />
        </View>
        {newest && (
          <View style={styles.newCard}>
            <PhotoImage photo={newest.photos[0]} style={styles.newPhoto} />
            <View style={styles.newText}>
              <Txt kind="headline">{words.newIn(newest.place)}</Txt>
              <Txt kind="footnote" color="textSecondary">{newest.when}</Txt>
            </View>
            <Button small title={text.choose} accessibilityLabel={text.new.chooseIn(newest.place)} onPress={() => navigate('ChoosePhotos', { group: newest.id })} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { position: 'absolute', left: 20, right: margin.screen, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  names: { flex: 1, marginTop: -2 },
  controls: { position: 'absolute', left: margin.screen, right: margin.screen, gap: 12 },
  // With large text the last button moves to a second line.
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  newCard: {
    minHeight: 80,
    padding: 13,
    gap: 12,
    borderRadius: radius.newCard,
    borderWidth: 1,
    borderColor: colors.glassEdge,
    backgroundColor: colors.surfaceOverGlobe,
    flexDirection: 'row',
    alignItems: 'center',
  },
  newPhoto: { width: 52, height: 52, borderRadius: 14 },
  newText: { flex: 1 },
});
