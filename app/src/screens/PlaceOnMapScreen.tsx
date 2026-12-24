import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Camera, MapView } from '@rnmapbox/maps';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Notice } from '../components/Messages';
import { PhotoImage } from '../components/PhotoImage';
import { Header } from '../components/Screen';
import { Count } from '../components/RoundButton';
import { Txt } from '../components/Txt';
import { moveKept } from '../data/keeping';
import { pictureOf, useItems } from '../data/library';
import { townAt } from '../data/towns';
import { useOffline } from '../data/useOffline';
import { MAP_STYLE, Nudge } from '../globe/Globe';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { colors, margin, radius } from '../theme/theme';

const words = text.placeOnMap;
const PIN = 56;
/** Close enough to find a street. */
const ZOOM = 12;

/** The user moves the map under a pin that stays in the middle. */
export function PlaceOnMapScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'PlaceOnMap'>) {
  const insets = useSafeAreaInsets();
  const items = useItems(route.params.items);
  const offline = useOffline();
  const map = useRef<MapView>(null);
  const [start] = useState(() => ({ lat: items[0]?.lat ?? 50, lng: items[0]?.lng ?? 15 }));
  const [town, setTown] = useState(() => townAt(start.lat, start.lng).name);
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<'choosing' | 'saving' | 'failed'>('choosing');

  const middle = async () => {
    const [lng, lat] = (await map.current?.getCenter()) ?? [start.lng, start.lat];
    // A map that was turned around the Earth more than once goes past 180.
    return { lat, lng: ((((lng + 180) % 360) + 360) % 360) - 180 };
  };
  const follow = async () => {
    const at = await middle().catch(() => null);
    if (at) setTown(townAt(at.lat, at.lng).name);
  };
  const save = async () => {
    setState('saving');
    try {
      const { lat, lng } = await middle();
      await moveKept(route.params.items, lat, lng);
      navigation.goBack();
    } catch (error) {
      console.warn('The place could not be saved', error);
      setState('failed');
    }
  };

  return (
    <View style={styles.screen}>
      <Header title={words.title} onBack={navigation.goBack} cancel />
      <View style={styles.frame}>
        <MapView
          ref={map}
          style={styles.map}
          styleURL={MAP_STYLE}
          projection="globe"
          scaleBarEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          logoPosition={{ bottom: 12, left: 12 }}
          attributionPosition={{ bottom: 12, right: 12 }}
          onDidFinishLoadingStyle={() => setLoaded(true)}
          onMapIdle={follow}>
          <Camera defaultSettings={{ centerCoordinate: [start.lng, start.lat], zoomLevel: ZOOM }} />
        </MapView>
        {Platform.OS === 'ios' && !loaded && <Nudge />}
        <View pointerEvents="none" style={styles.pin}>
          <View style={[styles.picture, !!items[0]?.cover && styles.kept]}>
            {items[0] && <PhotoImage photo={pictureOf(items[0])} style={styles.photo} />}
          </View>
          {items.length > 1 && <Count big value={items.length} style={styles.count} />}
          <View style={styles.stem} />
          <View style={styles.point} />
        </View>
        {offline && !loaded && <View style={styles.notice}><Notice icon="noInternet" {...text.noInternet} /></View>}
      </View>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        {state === 'failed' && <Notice kind="error" title={words.failed} body={text.olderPhotos.result.failedBody} />}
        <View accessibilityLiveRegion="polite" style={styles.where}>
          <Txt accessibilityRole="header" kind="title" numberOfLines={1}>{town}</Txt>
          <Txt kind="footnote" color="textSecondary">{`${words.hint} ${words.note}`}</Txt>
        </View>
        <Button title={words.button} disabled={state === 'saving' || !items.length} onPress={() => { save(); }} />
      </View>
    </View>
  );
}

const STEM = 14;
const POINT = 8;
const styles = StyleSheet.create({
  screen: { flex: 1 },
  frame: { flex: 1, marginTop: 12, marginHorizontal: 8, borderRadius: radius.sheet, overflow: 'hidden', backgroundColor: colors.surface },
  map: { flex: 1 },
  // The middle of the point is the middle of the map.
  pin: { position: 'absolute', left: '50%', bottom: '50%', width: PIN, marginLeft: -PIN / 2, marginBottom: -POINT / 2, alignItems: 'center' },
  picture: { width: PIN, height: PIN, borderRadius: 14, borderWidth: 2.5, borderColor: colors.white, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
  kept: { borderColor: colors.kept },
  photo: { width: '100%', height: '100%' },
  count: { top: -7, right: -7, alignItems: 'flex-end' },
  stem: { width: 2, height: STEM, backgroundColor: colors.white },
  point: { width: POINT, height: POINT, borderRadius: POINT / 2, backgroundColor: colors.white },
  notice: { position: 'absolute', top: 12, left: 12, right: 12 },
  footer: { paddingHorizontal: margin.screen, paddingTop: 16, gap: 14 },
  where: { gap: 4 },
});
