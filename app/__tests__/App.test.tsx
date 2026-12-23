import renderer, { act, type ReactTestInstance } from 'react-test-renderer';
import Mapbox from '@rnmapbox/maps';
import App from '../App';
import { getSettings, saveSettings } from '../src/data/settings';
import type { TestPhone } from '../testing/phone';
import { text } from '../src/text';
import { map } from '../testing/map';

// The real key file is not in Git, so the tests must not need it.
jest.mock('../mapbox-key', () => ({ MAPBOX_KEY: 'pk.test' }), { virtual: true });
jest.mock('@rnmapbox/maps', () => ({
  __esModule: true,
  default: { setAccessToken: jest.fn(), setTelemetryEnabled: jest.fn() },
  ...require('../testing/map'),
}));
jest.mock('expo-network', () => {
  const network = { isConnected: true, isInternetReachable: true };
  return { network, useNetworkState: () => ({ ...network }) };
});
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-sqlite/kv-store', () => {
  const saved = new Map<string, string>();
  return { __esModule: true, default: { getItemSync: (key: string) => saved.get(key) ?? null, setItemSync: (key: string, value: string) => saved.set(key, value) } };
});

jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ downloadAsync: async () => ({ localUri: 'file:///example.jpg' }) }) } }));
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
  return { getPermissionsAsync: phone.permission, requestPermissionsAsync: jest.fn(allow), presentPermissionsPicker: jest.fn(async () => {}) };
});

const phone: TestPhone = require('../modules/photo-index').phone;
const ask: jest.Mock = require('expo-media-library').requestPermissionsAsync;

let app: renderer.ReactTestRenderer;
jest.useFakeTimers();

/** Lets the app read photos and save them. */
const wait = () => act(() => jest.advanceTimersByTimeAsync(5000));

const open = async (settings: Parameters<typeof saveSettings>[0]) => {
  saveSettings({ firstLaunchDone: true, answers: {}, examplePhotos: false, showPhonePhotos: true, testOptions: false, testDots: false, testMemories: false, ...settings });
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
const source = () => app.root.find(item => (item.type as unknown) === 'ShapeSource');
const dots = () => source().props.shape.features.length;
/** Everything written on the screen. */
const page = () => app.root.findAll(item => (item.type as unknown) === 'Text').map(words).join('\n');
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
  expect(titles()[0]).toBe('Afterglobe');
});

test('Skip goes to the photo access screen', async () => {
  await open({ firstLaunchDone: false });
  tap('Get started', 'Skip', 'Continue');
  await wait();
  expect(titles()[0]).toBe('Afterglobe');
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
  expect(dots()).toBe(3);
  button('Unplaced, 1 photo has no location');
  tap('Phone photos');
  expect(dots()).toBe(0);
});

describe('the globe', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const network = require('expo-network').network;
  const { database } = require('../src/data/database') as typeof import('../src/data/database');
  const { refreshLibrary } = require('../src/data/library') as typeof import('../src/data/library');
  const { photoStatus } = require('../src/data/photos') as typeof import('../src/data/photos');
  const { globeView } = require('../src/globe/view') as typeof import('../src/globe/view');
  const { readLog } = require('../src/dev/log') as typeof import('../src/dev/log');
  const lastYear = new Date().getFullYear() - 1;

  beforeEach(async () => {
    Object.assign(map, { center: null, zoom: 2, asked: [], flights: [], leaves: [] });
    Object.assign(network, { isConnected: true, isInternetReachable: true });
    phone.clear();
    phone.access = 'all';
    photoStatus.set({ access: null, checked: false });
    globeView.set({ year: null, goTo: null, added: null, failed: false });
    await (await database()).execAsync('DELETE FROM kept; DELETE FROM items; DELETE FROM periods; DELETE FROM hidden_areas; DELETE FROM library');
    await refreshLibrary();
  });

  test('no photo access', async () => {
    phone.access = 'none';
    await open({});
    expect(titles()).toEqual(['Afterglobe', 'Photo access is off']);
    button('Open Settings');
    expect(() => button('All years')).toThrow();
  });

  test('some photos only', async () => {
    phone.access = 'limited';
    phone.select(phone.add(Date.now() - 400 * DAY), phone.add(Date.now()));
    phone.add(Date.now());
    await open({ selectedPhotosSeen: false });
    expect(titles()).toEqual(['Afterglobe', 'Showing 2 photos']);
    tap('Close');
    expect(titles()).toEqual(['Afterglobe']);
    tap('Add more photos');
    await wait();
    expect(require('expo-media-library').presentPermissionsPicker.mock.calls.length + phone.asked.filter(what => what === 'choose').length).toBe(1);
  });

  test('nothing to place yet', async () => {
    phone.add(Date.now() - DAY, { lat: undefined, lng: undefined });
    phone.add(Date.now(), { lat: undefined, lng: undefined });
    await open({});
    expect(titles()).toEqual(['Afterglobe', 'No places yet']);
    expect(page()).toContain('Your 2 recent photos have no location, so we can’t put them on the globe. Add older photos, or place these 2 yourself.');
    tap('Place 2 photos');
    expect(titles()).toContain('Unplaced');
  });

  test('no photos at all', async () => {
    await open({});
    expect(page()).toContain('You took no photos in the last 2 weeks. Add older photos to fill your globe.');
  });

  test('no internet, also when the map was never loaded', async () => {
    Object.assign(network, { isConnected: false, isInternetReachable: false });
    phone.add(Date.now());
    await open({});
    expect(page()).toContain('Some parts of the map may be missing.');
    const view = () => app.root.find(item => (item.type as unknown) === 'MapView').props;
    act(() => view().onMapLoadingError());
    expect(view().styleURL).toBeUndefined();
    expect(JSON.parse(view().styleJSON).layers).toHaveLength(1);
    // Waiting for the font would also hide the dots.
    const numbers = () => app.root.find(item => (item.type as unknown) === 'SymbolLayer' && item.props.id === 'phoneCounts').props.style.visibility;
    expect(numbers()).toBe('none');
    expect(dots()).toBe(1);
    Object.assign(network, { isConnected: true, isInternetReachable: true });
    act(() => app.update(<App />));
    tap('Phone photos', 'Phone photos');
    expect(view().styleURL).toContain('dark-v11');
    expect(numbers()).toBeUndefined();
  });

  test('a map error is shown only when it does not fix itself', async () => {
    await open({});
    const { onMapLoadingError, onDidFinishLoadingStyle } = app.root.find(item => (item.type as unknown) === 'MapView').props;
    act(() => onMapLoadingError());
    await wait();
    expect(page()).toContain('The map did not load');
    act(() => onDidFinishLoadingStyle());
    await wait();
    expect(page()).not.toContain('The map did not load');
  });

  test('opens at the newest photo, and shows the whole globe without one', async () => {
    phone.add(Date.now() - 2 * DAY, { lat: 10, lng: 20 });
    phone.add(Date.now() - DAY, { lat: 30, lng: 40 });
    phone.add(Date.now(), { lat: undefined, lng: undefined });
    await open({});
    // The app has not read any photo when it opens for the first time, so it flies there.
    expect(map.flights[map.flights.length - 1].centerCoordinate).toEqual([40, 30]);
    act(() => app.unmount());
    map.asked = [];
    map.flights = [];
    await open({});
    expect(map.asked).toEqual([40, 30]);
    expect(map.flights).toEqual([]);
  });

  test('leaves the screen once when the globe is blank', async () => {
    phone.add(Date.now(), { lat: 50, lng: 20 });
    await open({});
    const load = () => act(() => app.root.find(item => (item.type as unknown) === 'MapView').props.onDidFinishLoadingStyle());
    map.center = [20, 11];
    load();
    await wait();
    await wait();
    expect(readLog().slice(0, 2).map(line => line.slice(20))).toEqual(['Globe is blank again', 'Globe is blank, so the app leaves the screen and comes back']);
    expect(titles()).toEqual(['Afterglobe']);
  });

  test('a group in one town opens, and a wide group brings the globe closer', async () => {
    phone.add(Date.now(), { lat: 50, lng: 20 });
    await open({});
    const press = (properties: object) => act(() => source().props.onPress({ features: [{ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [20, 50] } }], coordinates: { longitude: 20, latitude: 50 } }));
    const { town, id } = source().props.shape.features[0].properties;
    map.flights = [];
    await press({ point_count: 9, kept: 0, cover: 0, townMin: town, townMax: town + 1 });
    expect(map.flights).toMatchObject([{ centerCoordinate: [20, 50], zoomLevel: 5.2 }]);
    expect(titles()).toEqual(['Afterglobe']);
    map.leaves = [{ properties: { id } }];
    await press({ point_count: 1, kept: 0, cover: 0, townMin: town, townMax: town });
    expect(titles()).toHaveLength(3);
    tap('Back');
    map.zoom = 12;
    await press({ point_count: 9, kept: 0, cover: 0, townMin: town, townMax: town + 1 });
    expect(titles()).toHaveLength(3);
  });

  test('pictures are made only for memories on the screen, once, and each batch stays as it was', async () => {
    phone.add(Date.now());
    await open({ testMemories: true });
    const { coverName } = require('../src/globe/groups') as typeof import('../src/globe/groups');
    const batches = () => app.root.findAll(item => (item.type as unknown) === 'Images').map(item => item.props.images).slice(1);
    const show = async (...covers: number[]) => {
      map.leaves = covers.map(cover => ({ properties: { cover } }));
      await act(() => app.root.find(item => (item.type as unknown) === 'MapView').props.onMapIdle());
    };
    const covers: number[] = source().props.shape.features.map((dot: { properties: { cover: number } }) => dot.properties.cover).filter(Boolean);
    expect(batches()).toEqual([]);
    await show(covers[0], covers[1]);
    const [first] = batches();
    expect(Object.keys(first).sort()).toEqual([coverName(covers[0]), coverName(covers[1])].sort());
    await show(covers[1], covers[2]);
    expect(batches()).toHaveLength(2);
    expect(batches()[0]).toBe(first);
    expect(Object.keys(batches()[1])).toEqual([coverName(covers[2])]);
    await show(covers[0], covers[1], covers[2]);
    expect(batches()).toHaveLength(2);
  });

  test('adds a year, shows it, and offers it in the year menu', async () => {
    phone.add(Date.now());
    phone.add(new Date(lastYear, 6, 5).getTime(), { lat: 1, lng: 2 });
    phone.add(new Date(lastYear, 6, 6).getTime(), { lat: undefined, lng: undefined });
    await open({ showPhonePhotos: false });
    tap('Add older photos');
    expect(() => tap('Choose a year')).toThrow('turned off');
    tap(String(lastYear), `Add ${lastYear}`);
    await wait();
    expect(titles()).toEqual(['Afterglobe']);
    expect(page()).toContain(`Added ${lastYear}\n1 photo or video is on your globe. 1 more has no location.`);
    expect(dots()).toBe(2);
    expect(map.flights[map.flights.length - 1].centerCoordinate).toEqual([2, 1]);
    tap('OK', 'All years', String(lastYear));
    expect(dots()).toBe(1);
    button(`Showing photos from ${lastYear}`);
    tap(`Showing photos from ${lastYear}`, 'All years');
    expect(dots()).toBe(2);
    tap('Add older photos');
    expect(() => tap(`${lastYear}, already added`)).toThrow('turned off');
  });

  test('says when a period has nothing, or nothing with a place', async () => {
    phone.add(Date.now());
    phone.add(new Date(lastYear, 6, 6).getTime(), { lat: undefined, lng: undefined });
    await open({});
    tap('Add older photos', String(lastYear - 1), `Add ${lastYear - 1}`);
    await wait();
    expect(page()).toContain(`Nothing from ${lastYear - 1}\nThere are no photos or videos from then on this phone.`);
    tap('Month', 'Previous year', `July ${lastYear}`, `Add July ${lastYear}`);
    await wait();
    expect(page()).toContain(`No places in July ${lastYear}\n1 photo or video has no location. Find it in Unplaced.`);
  });

  test('chooses days in either order, also over two months, and never in the future', async () => {
    phone.add(Date.now());
    await open({});
    tap('Add older photos', 'Dates');
    const month = (steps: number) => new Date(new Date().getFullYear(), new Date().getMonth() + steps, 1);
    const day = (steps: number, date: number) => `${date} ${text.dates.months[month(steps).getMonth()]} ${month(steps).getFullYear()}`;
    expect(() => tap('Next month')).toThrow('turned off');
    tap('Previous month', 'Previous month', day(-2, 9), 'Previous month', day(-3, 20));
    expect(page()).toMatch(/Add 20 [A-Z][a-z]+( \d{4})? to 9 /);
    tap(day(-3, 3));
    expect(page()).toContain(`Add 3 ${text.dates.months[month(-3).getMonth()]}`);
    tap('Month');
    expect(() => tap('Next year')).toThrow('turned off');
  });

  test('photos in a hidden area do not reach the map', async () => {
    phone.add(Date.now(), { lat: 49.84, lng: 24.03 });
    phone.add(Date.now() - 1000, { lat: 49.84, lng: 24.04 });
    phone.add(Date.now() - 2000, { lat: 49.84, lng: 24.2 });
    await open({});
    expect(dots()).toBe(3);
    await (await database()).runAsync("INSERT INTO hidden_areas (name, lat, lng, meters) VALUES ('Home', 49.84, 24.03, 1000)");
    await act(refreshLibrary);
    expect(source().props.shape.features.map((dot: { geometry: { coordinates: number[] } }) => dot.geometry.coordinates[0])).toEqual([24.2]);
  });

  test('the test options are hidden behind the version, and hide the real photos', async () => {
    phone.add(Date.now());
    await open({ testOptions: false });
    tap('Profile', 'Settings', 'About Afterglobe');
    const version = app.root.find(item => typeof item.props.onPress === 'function' && words(item).startsWith('Version'));
    for (let i = 0; i < 7; i++) act(() => version.props.onPress());
    expect(getSettings().testOptions).toBe(true);
    act(() => saveSettings({ testDots: true, testMemories: true }));
    expect(dots()).toBe(20_500);
    act(() => saveSettings({ testDots: false, testMemories: false }));
    expect(dots()).toBe(1);
  });
});
