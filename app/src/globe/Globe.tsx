import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Mapbox, { Atmosphere, Camera, CircleLayer, MapView, ShapeSource } from '@rnmapbox/maps';
import { MAPBOX_KEY } from '../../mapbox-key';
import type { Dot } from '../data/library';
import { colors } from '../theme/theme';

Mapbox.setAccessToken(MAPBOX_KEY);
Mapbox.setTelemetryEnabled(false);

const START = { centerCoordinate: [15, 50], zoomLevel: 1 };
const SKY = { color: colors.skyLow, highColor: colors.skyHigh, spaceColor: colors.background, horizonBlend: 0.03, starIntensity: 0.3 };

/** A simple dot for each photo. Task 4 adds groups with numbers and pictures. */
const DOT = {
  circleRadius: 4,
  circleColor: ['case', ['get', 'kept'], colors.kept, colors.phoneDot] as ['case', ['get', string], string, string],
  circleStrokeWidth: 1,
  circleStrokeColor: colors.phoneDotEdge,
};

/** Mapbox requires its logo and the info button to be visible. `bottom` keeps them above the controls. */
export function Globe({ bottom, dots, phonePhotos }: { bottom: number; dots: Dot[]; phonePhotos: boolean }) {
  const shape = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: dots
        .filter(({ kept }) => kept || phonePhotos)
        .map(({ lat, lng, kept }) => ({ type: 'Feature' as const, properties: { kept }, geometry: { type: 'Point' as const, coordinates: [lng, lat] } })),
    }),
    [dots, phonePhotos],
  );
  return (
    <MapView style={styles.map} styleURL="mapbox://styles/mapbox/dark-v11" projection="globe" scaleBarEnabled={false} logoPosition={{ bottom, left: 16 }} attributionPosition={{ bottom, right: 16 }}>
      <Camera defaultSettings={START} />
      <Atmosphere style={SKY} />
      <ShapeSource id="photos" shape={shape}>
        <CircleLayer id="dots" style={DOT} />
      </ShapeSource>
    </MapView>
  );
}

const styles = StyleSheet.create({ map: { flex: 1 } });
