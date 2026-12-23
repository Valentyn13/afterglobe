import renderer, { act, type ReactTestInstance } from 'react-test-renderer';
import Mapbox from '@rnmapbox/maps';
import App from '../App';
import { getSettings, saveSettings } from '../src/data/settings';
import type { TestPhone } from '../testing/phone';

// The real key file is not in Git, so the tests must not need it.
jest.mock('../mapbox-key', () => ({ MAPBOX_KEY: 'pk.test' }), { virtual: true });
jest.mock('@rnmapbox/maps', () => ({
  __esModule: true,
  default: { setAccessToken: jest.fn(), setTelemetryEnabled: jest.fn() },
  MapView: 'MapView',
  Camera: 'Camera',
  Atmosphere: 'Atmosphere',
  ShapeSource: 'ShapeSource',
  CircleLayer: 'CircleLayer',
}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-sqlite/kv-store', () => {
  const saved = new Map<string, string>();
  return { __esModule: true, default: { getItemSync: (key: string) => saved.get(key) ?? null, setItemSync: (key: string, value: string) => saved.set(key, value) } };
});

jest.mock('expo-sqlite', () => require('../testing/sqlite'));
jest.mock('../modules/photo-index', () => {
  const phone = new (require('../testing/phone').TestPhone)();
  return { __esModule: true, phone, default: phone.module };
});
jest.mock('expo-media-library', () => {
  const { phone } = require('../modules/photo-index');
  const allow = async () => {
    phone.access = 'all';
    return phone.permission();
  };
  return { getPermissionsAsync: phone.permission, requestPermissionsAsync: jest.fn(allow) };
});

const phone: TestPhone = require('../modules/photo-index').phone;
const ask: jest.Mock = require('expo-media-library').requestPermissionsAsync;

let app: renderer.ReactTestRenderer;
jest.useFakeTimers();

/** Lets the app read photos and save them. */
const wait = () => act(() => jest.advanceTimersByTimeAsync(5000));

const open = async (settings: Parameters<typeof saveSettings>[0]) => {
  saveSettings({ firstLaunchDone: true, answers: {}, examplePhotos: false, ...settings });
  act(() => { app = renderer.create(<App />); });
  await wait();
};
afterEach(() => act(() => app.unmount()));

const words = (item: ReactTestInstance | string): string => (typeof item === 'string' ? item : item.children.map(words).join(''));
const button = (name: string) => {
  const found = app.root.findAll(item => typeof item.props.onPress === 'function' && !!item.props.accessibilityRole && (item.props.accessibilityLabel ?? words(item)) === name);
  if (!found.length) throw new Error(`No button "${name}"`);
  return found[found.length - 1];
};
const tap = (...names: string[]) => names.forEach(name => {
  const { disabled, onPress } = button(name).props;
  if (disabled) throw new Error(`"${name}" is turned off`);
  act(() => { onPress(); jest.runAllTimers(); });
});
const titles = () => app.root.findAll(item => (item.type as unknown) === 'Text' && item.props.accessibilityRole === 'header').map(words);

test('the first launch leads through 8 steps to the globe, and is not shown again', async () => {
  await open({ firstLaunchDone: false });
  tap('Get started', 'Continue');
  expect(() => tap('Continue')).toThrow('turned off');
  tap('A beach', 'Continue', 'My family', 'Continue', 'Continue');
  tap('I can’t remember', 'Continue');
  tap('Example photo 1', 'Keep this one', 'Continue');
  tap('Last year', 'Continue');
  expect(getSettings().firstLaunchDone).toBe(false);
  tap('Continue');
  await wait();
  expect(getSettings().firstLaunchDone).toBe(true);
  expect(titles()).toEqual(['Afterglobe']);
});

test('Skip goes to the photo access screen', async () => {
  await open({ firstLaunchDone: false });
  tap('Get started', 'Skip', 'Continue');
  await wait();
  expect(titles()).toEqual(['Afterglobe']);
});

test('every screen opens from where the user looks for it, and Back returns', async () => {
  await open({ examplePhotos: true });
  const visit = (path: string[], expected: string, back: string[]) => {
    expect(titles()).not.toContain(expected);
    tap(...path);
    expect(titles()).toContain(expected);
    tap(...back);
  };
  visit(['Add older photos'], 'Add older photos', ['Close']);
  visit(['All years'], 'Show photos from', ['Close']);
  visit(['Unplaced, 6 photos have no location'], 'Unplaced', []);
  visit(['Place on the map'], 'Place on the map', ['Back', 'Back']);
  visit(['Choose in Lviv'], 'Choose photos', ['Back']);
  visit(['New, 20 new items', 'Choose in Lviv'], 'Choose photos', ['Back']);
  visit(['6 photos have no locationPlace them on the map'], 'Unplaced', ['Back']);
  visit(['Memories', 'Lisbon8 kept, May to June 2025'], 'Lisbon', []);
  visit(['Photo'], 'Photo', ['Back', 'Back', 'Profile']);
  visit(['Hidden areas, 1'], 'Hidden areas', ['Back']);
  visit(['Help and support'], 'Help and support', ['Back']);
  visit(['Settings', 'Hidden areas, 1'], 'Hidden areas', ['Back']);
  visit(['Privacy'], 'Privacy', ['Back']);
  visit(['About Afterglobe'], 'Earth picture', ['Back']);
  visit(['Add older photos'], 'Add older photos', ['Close', 'Back']);
  expect(titles()).not.toContain('Settings');
});

test('the globe stays when the tab changes', async () => {
  await open({});
  const globe = app.root.findByType('MapView' as never);
  tap('Memories', 'New', 'Profile', 'Globe');
  expect(app.root.findByType('MapView' as never)).toBe(globe);
});

test('turns off the usage reports of the map', async () => {
  await open({});
  expect(Mapbox.setTelemetryEnabled).toHaveBeenCalledWith(false);
});

test('photos are read only after the user agrees, and then they are on the globe', async () => {
  const now = Date.now();
  phone.access = 'none';
  phone.asked = [];
  ask.mockClear();
  [1, 2, 3].forEach(day => phone.add(now - day * 24 * 60 * 60 * 1000));
  phone.add(now, { lat: undefined, lng: undefined });
  await open({ firstLaunchDone: false });
  tap('Get started', 'Skip');
  await wait();
  expect(ask).not.toHaveBeenCalled();
  expect(phone.asked).toEqual([]);
  tap('Continue');
  await wait();
  expect(ask).toHaveBeenCalledWith(false, ['photo', 'video']);
  const dots = () => app.root.find(item => (item.type as unknown) === 'ShapeSource').props.shape.features.length;
  expect(dots()).toBe(3);
  button('Unplaced, 1 photo has no location');
  tap('Phone photos');
  expect(dots()).toBe(0);
});
