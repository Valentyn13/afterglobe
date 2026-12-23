import { StyleSheet } from 'react-native';
import Mapbox, { Atmosphere, Camera, MapView } from '@rnmapbox/maps';
import { MAPBOX_KEY } from '../../mapbox-key';
import { colors } from '../theme/theme';

Mapbox.setAccessToken(MAPBOX_KEY);
Mapbox.setTelemetryEnabled(false);

const START = { centerCoordinate: [15, 50], zoomLevel: 1 };
const SKY = { color: '#17325E', highColor: '#1B3F86', spaceColor: colors.background, horizonBlend: 0.03, starIntensity: 0.3 };

/** Keep the Mapbox logo and the info button visible. Mapbox requires them. */
export function Globe() {
  return (
    <MapView style={styles.map} styleURL="mapbox://styles/mapbox/dark-v11" projection="globe" scaleBarEnabled={false}>
      <Camera defaultSettings={START} />
      <Atmosphere style={SKY} />
    </MapView>
  );
}

const styles = StyleSheet.create({ map: { flex: 1 } });
