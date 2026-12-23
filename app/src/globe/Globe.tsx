import { StyleSheet } from 'react-native';
import Mapbox, { Atmosphere, Camera, MapView } from '@rnmapbox/maps';
import { MAPBOX_KEY } from '../../mapbox-key';
import { colors } from '../theme/theme';

Mapbox.setAccessToken(MAPBOX_KEY);
Mapbox.setTelemetryEnabled(false);

const START = { centerCoordinate: [15, 50], zoomLevel: 1 };
const SKY = { color: colors.skyLow, highColor: colors.skyHigh, spaceColor: colors.background, horizonBlend: 0.03, starIntensity: 0.3 };

/** Mapbox requires its logo and the info button to be visible. `bottom` keeps them above the controls. */
export function Globe({ bottom }: { bottom: number }) {
  return (
    <MapView style={styles.map} styleURL="mapbox://styles/mapbox/dark-v11" projection="globe" scaleBarEnabled={false} logoPosition={{ bottom, left: 16 }} attributionPosition={{ bottom, right: 16 }}>
      <Camera defaultSettings={START} />
      <Atmosphere style={SKY} />
    </MapView>
  );
}

const styles = StyleSheet.create({ map: { flex: 1 } });
