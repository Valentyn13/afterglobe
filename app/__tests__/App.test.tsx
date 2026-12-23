import renderer, { act } from 'react-test-renderer';
import Mapbox from '@rnmapbox/maps';
import App from '../App';

// The real key file is not in Git, so the tests must not need it.
jest.mock('../mapbox-key', () => ({ MAPBOX_KEY: 'pk.test' }), { virtual: true });
jest.mock('@rnmapbox/maps', () => ({
  __esModule: true,
  default: { setAccessToken: jest.fn(), setTelemetryEnabled: jest.fn() },
  MapView: 'MapView',
  Camera: 'Camera',
  Atmosphere: 'Atmosphere',
}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

test('opens on the globe, with the app name', () => {
  let app!: renderer.ReactTestRenderer;
  act(() => { app = renderer.create(<App />); });
  expect(app.root.findByType('MapView' as never).props.projection).toBe('globe');
  expect(app.root.findByProps({ accessibilityRole: 'header' }).props.children).toBe('Afterglobe');
});

test('turns off the usage reports of the map', () => {
  expect(Mapbox.setTelemetryEnabled).toHaveBeenCalledWith(false);
});
