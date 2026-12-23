import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import Mapbox, { Atmosphere, Camera, CircleLayer, MapView, ShapeSource, SymbolLayer } from '@rnmapbox/maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatMs } from './format';
import { START, TEST_DOTS, looksBlank, testPlaces, toDots, type Place } from './globe';
import { MAPBOX_KEY } from './mapbox-key';
import { dark as colors, space, type } from './theme';

Mapbox.setAccessToken(MAPBOX_KEY);
Mapbox.setTelemetryEnabled(false);

type Shown = 'photos' | 'test';
type OnPress = NonNullable<React.ComponentProps<typeof ShapeSource>['onPress']>;

export default function GlobeScreen({ places, onClose }: { places: Place[]; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);
  const camera = useRef<Camera>(null);
  const source = useRef<ShapeSource>(null);
  const openedAt = useRef(Date.now());
  const touched = useRef(false);
  const [readyMs, setReadyMs] = useState<number | null>(null);
  const [check, setCheck] = useState<'ok' | 'blank' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown>('photos');
  const dots = useMemo(() => toDots(shown === 'photos' ? places : testPlaces(TEST_DOTS)), [shown, places]);

  // The blank globe appears up to two seconds after a normal start, so look again after that.
  const ready = readyMs != null;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(async () => {
      const center = await map.current?.getCenter().catch(() => null);
      if (center && !touched.current) setCheck(looksBlank(center) ? 'blank' : 'ok');
    }, 3000);
    return () => clearTimeout(timer);
  }, [ready]);

  const openGroup: OnPress = async ({ features: [dot] }) => {
    if (!dot?.properties?.cluster || dot.geometry.type !== 'Point') return;
    const zoomLevel = await source.current?.getClusterExpansionZoom(dot as never).catch(() => null);
    if (zoomLevel != null) camera.current?.setCamera({ centerCoordinate: dot.geometry.coordinates, zoomLevel, animationDuration: 800 });
  };

  // A failed attempt is not a problem once the map has loaded, for example when the internet comes back.
  const problem = !ready && failure != null;
  const status = problem
    ? `The map could not load: ${failure}`
    : !ready
    ? 'Loading the globe'
    : `Globe ready in ${formatMs(readyMs)}. ${check === 'blank' ? 'Blank globe problem found.' : check === 'ok' ? 'Globe check passed.' : ''}`;

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <View style={styles.fill} onTouchStart={() => { touched.current = true; }}>
        <MapView
          ref={map}
          style={styles.fill}
          styleURL="mapbox://styles/mapbox/dark-v11"
          projection="globe"
          scaleBarEnabled={false}
          onDidFinishLoadingMap={() => setReadyMs(ms => ms ?? Date.now() - openedAt.current)}
          onMapLoadingError={error => setFailure(error?.error ?? 'unknown reason')}>
          <Camera ref={camera} defaultSettings={{ centerCoordinate: START.center, zoomLevel: START.zoom }} />
          <Atmosphere style={{ color: '#17325E', highColor: '#1B3F86', spaceColor: '#05080F', horizonBlend: 0.03, starIntensity: 0.3 }} />
          <ShapeSource ref={source} id="places" shape={dots} cluster clusterRadius={40} onPress={openGroup}>
            <CircleLayer
              id="groups"
              filter={['has', 'point_count']}
              style={{ circleColor: '#33405A', circleOpacity: 0.85, circleRadius: ['step', ['get', 'point_count'], 16, 50, 20, 500, 26], circleStrokeColor: '#FFFFFF', circleStrokeOpacity: 0.55, circleStrokeWidth: 1 }}
            />
            <SymbolLayer id="counts" filter={['has', 'point_count']} style={{ textField: ['get', 'point_count_abbreviated'], textSize: 12, textColor: '#FFFFFF', textAllowOverlap: true }} />
            <CircleLayer id="dots" filter={['!', ['has', 'point_count']]} style={{ circleColor: '#AEB6C4', circleRadius: 5, circleStrokeColor: '#FFFFFF', circleStrokeWidth: 1 }} />
          </ShapeSource>
        </MapView>
      </View>
      <View style={[styles.panel, { paddingBottom: insets.bottom + space.m }]}>
        <Text accessibilityLiveRegion="polite" style={[type.body, { color: problem || check === 'blank' ? colors.error : colors.text }]}>{status}</Text>
        <View style={styles.choices}>
          <Choice title={`Your photos (${places.length})`} selected={shown === 'photos'} onPress={() => setShown('photos')} />
          <Choice title={`${TEST_DOTS.toLocaleString()} test dots`} selected={shown === 'test'} onPress={() => setShown('test')} />
        </View>
        <Text style={[type.caption, { color: colors.muted }]}>
          {places.length === 0 ? 'To see your photos here, scan them in the photo test. ' : ''}
          Your photos and their places stay on your phone. Mapbox can see which parts of the map you look at.
        </Text>
        <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.button, { borderColor: colors.accent }, pressed && styles.pressed]}>
          <Text maxFontSizeMultiplier={1.5} style={[type.heading, { color: colors.accent }]}>Open the photo test</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Choice({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles.fill, { borderColor: selected ? colors.text : colors.line }, pressed && styles.pressed]}>
      <Text maxFontSizeMultiplier={1.3} style={[type.body, styles.center, { color: selected ? colors.text : colors.muted }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: { gap: space.s, paddingTop: space.m, paddingHorizontal: space.m },
  choices: { flexDirection: 'row', gap: space.s },
  button: { minHeight: 48, paddingHorizontal: space.s, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
