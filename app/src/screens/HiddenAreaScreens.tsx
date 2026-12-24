import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Group, Row } from '../components/Group';
import { EmptyState, Notice } from '../components/Messages';
import { PlacePicker, STREETS, UnderMap, useBesideMap, type Picker } from '../components/PlacePicker';
import { Header, PushedScreen, useHeaderSpace } from '../components/Screen';
import { Segments } from '../components/Segments';
import { BottomSheet, SideBySide } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { useRoom } from '../components/useRoom';
import { SIZES } from '../data/areas';
import { useLibrary } from '../data/library';
import { removeArea, saveArea } from '../data/placing';
import { townAt } from '../data/towns';
import { newest } from '../globe/groups';
import type { ProfileParams, RootParams } from '../navigation/routes';
import { text } from '../text';
import { colors, margin, markShade } from '../theme/theme';

const words = text.hiddenAreas;
const NAME = 40;

/** The places that the user has hidden. */
export function HiddenAreasScreen({ navigation }: NativeStackScreenProps<ProfileParams, 'HiddenAreas'>) {
  const root = useNavigation();
  const { areas } = useLibrary();
  const add = () => root.navigate('HiddenArea', {});
  return (
    <PushedScreen overTabBar title={words.title} onBack={navigation.goBack} footer={areas.length ? <Button title={words.add} onPress={add} /> : undefined}>
      {areas.length ? (
        <Group note={`${words.note}\n\n${words.only}`}>
          {areas.map(({ id, name, meters }) => <Row key={id} title={name} value={words.around(words.size(meters))} onPress={() => root.navigate('HiddenArea', { id })} />)}
        </Group>
      ) : (
        <EmptyState icon="eyeOff" title={words.empty.title} body={`${words.empty.body} ${words.only}`} action={{ title: words.add, onPress: add }} />
      )}
    </PushedScreen>
  );
}

// ---------------------------------------------------------------- One area

/** One point of the map at zoom 0, on the equator, in meters. The whole map is 512 points wide there. */
const METERS = 40_075_017 / 512;
const metersPerPoint = (zoom: number, lat: number) => (METERS * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
/** The circle then takes this much of the width of the map, or of its height on a phone on its side. */
const FILLS = 0.62;
const SIZE_OPTIONS = SIZES.map(meters => ({ id: String(meters), title: words.size(meters) }));
const ANYWHERE = { lat: 40, lng: 15, zoom: 1.5 };

/** Adds a hidden area, or changes one: a name, a place on the map and a size. */
export function HiddenAreaScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'HiddenArea'>) {
  const { width, height, insets } = useRoom();
  const { sideways, layout, panel } = useBesideMap();
  const top = useHeaderSpace();
  const across = sideways ? Math.min(width - panel, height - top) : width;
  const { areas, dots } = useLibrary();
  const [area] = useState(() => areas.find(({ id }) => id === route.params.id));
  const [name, setName] = useState(area?.name ?? '');
  const [meters, setMeters] = useState(area?.meters ?? 500);
  const zoomFor = (size: number, lat: number) => Math.log2(metersPerPoint(0, lat) / ((2 * size) / (across * FILLS)));
  const [start] = useState(() => {
    if (area) return { lat: area.lat, lng: area.lng, zoom: zoomFor(area.meters, area.lat) };
    // Most people hide a place near their newest photos.
    const dot = newest(dots);
    return dot ? { lat: dot.lat, lng: dot.lng, zoom: STREETS } : ANYWHERE;
  });
  const [at, setAt] = useState(start === ANYWHERE ? null : { lat: start.lat, lng: start.lng });
  const [view, setView] = useState({ zoom: start.zoom, lat: start.lat });
  const [searching, setSearching] = useState(false);
  const [moving, setMoving] = useState(false);
  const [state, setState] = useState<'choosing' | 'saving' | 'failed'>('choosing');
  const picker = useRef<Picker>(null);

  const resize = (size: number) => {
    setMeters(size);
    // Over the whole Earth, the user has not chosen a place yet.
    if (!at) return;
    picker.current?.goTo(at, zoomFor(size, at.lat));
  };
  // After the user turns the phone, a large circle can be higher than the map.
  const lying = useRef(sideways);
  useEffect(() => {
    if (lying.current === sideways) return;
    lying.current = sideways;
    if (at) picker.current?.goTo(at, zoomFor(meters, at.lat));
  });
  const save = async () => {
    if (!at) return;
    setState('saving');
    try {
      await saveArea({ ...at, id: area?.id, meters, name: name.trim() || townAt(at.lat, at.lng).name });
      navigation.goBack();
    } catch (error) {
      console.warn('A hidden area could not be saved', error);
      setState('failed');
    }
  };

  const circle = Math.max(16, (2 * meters) / metersPerPoint(view.zoom, view.lat));
  const say = words.edit;
  // On its side, the phone has room for the keyboard and the towns, and for nothing else.
  const onlySearch = sideways && searching;
  const nameField = <Field label={say.name} placeholder={say.example} value={name} onChangeText={setName} maxLength={NAME} autoCapitalize="sentences" autoComplete="off" autoCorrect={false} returnKeyType="done" />;
  return (
    <View style={styles.screen}>
      {!onlySearch && <Header title={area ? say.change : say.new} onBack={navigation.goBack} cancel />}
      {!searching && !sideways && <View style={styles.name}>{nameField}</View>}
      <View style={layout}>
        <PlacePicker
          ref={picker}
          top={onlySearch ? insets.top : 0}
          start={start}
          searching={searching}
          onSearching={setSearching}
          onView={setView}
          onPlace={place => {
            setMoving(!place);
            if (place) setAt(place);
          }}>
          {/* Wider than the screen it is only a line somewhere, and a very large one is slow to draw. */}
          {circle < 4000 && <View style={[styles.circle, { width: circle, height: circle, borderRadius: circle / 2 }]} />}
          <View style={styles.dot} />
        </PlacePicker>
        {!searching && (
          <UnderMap
            panel={panel}
            buttons={
              <SideBySide>
                {area && <Button danger kind="quiet" title={say.remove} onPress={() => navigation.navigate('RemoveArea', { id: area.id })} style={styles.half} />}
                <Button title={area ? say.saveChange : say.save} disabled={!at || moving || state === 'saving'} onPress={() => { save(); }} style={styles.half} />
              </SideBySide>
            }>
            {sideways && nameField}
            {state === 'failed' && <Notice kind="error" title={say.failed} body={text.olderPhotos.result.failedBody} />}
            <View accessibilityLiveRegion="polite" style={styles.where}>
              <Txt accessibilityRole="header" kind="title" numberOfLines={1}>{at ? townAt(at.lat, at.lng).name : words.unnamed}</Txt>
              <Txt kind="footnote" color="textSecondary">{say.hint}</Txt>
            </View>
            <View style={styles.sizes}>
              <Txt kind="footnoteStrong" color="textSecondary">{say.sizes}</Txt>
              <Segments options={SIZE_OPTIONS} selected={String(meters)} onSelect={id => resize(Number(id))} />
            </View>
            <Txt kind="footnote" color="textSecondary">{words.only}</Txt>
          </UnderMap>
        )}
      </View>
    </View>
  );
}

/** Asks before the photos from an area show again. */
export function RemoveAreaSheet({ navigation, route }: NativeStackScreenProps<RootParams, 'RemoveArea'>) {
  const [area] = useState(useLibrary().areas.find(({ id }) => id === route.params.id));
  const say = words.remove;
  return (
    <BottomSheet
      title={say.title(area?.name ?? words.unnamed)}
      body={say.body}
      onClose={navigation.goBack}
      footer={
        <View style={styles.buttons}>
          <Button danger kind="quiet" title={say.button} onPress={() => {
            removeArea(route.params.id).catch(error => console.warn('A hidden area could not be removed', error));
            // Back to the list, past the map.
            navigation.popTo('Tabs');
          }} />
          <Button title={say.keep} onPress={navigation.goBack} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  name: { marginVertical: 12, marginHorizontal: margin.screen },
  circle: { position: 'absolute', borderWidth: 2, borderColor: colors.white, backgroundColor: colors.circle, boxShadow: markShade },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white, boxShadow: markShade },
  where: { gap: 4 },
  sizes: { gap: 8 },
  half: { flex: 1 },
  buttons: { gap: 10 },
});
