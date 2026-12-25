import { AppState, FlatList, Linking, StyleSheet } from 'react-native';
import renderer, { act, type ReactTestInstance } from 'react-test-renderer';
import Mapbox from '@rnmapbox/maps';
import App from '../App';
import { getSettings, saveSettings } from '../src/data/settings';
import { removeArea, saveArea } from '../src/data/placing';
import type { TestPhone } from '../testing/phone';
import { formatMonths, lastSummer } from '../src/data/dates';
import { text } from '../src/text';
import { colors, TOUCH } from '../src/theme/theme';
import { Fade } from '../src/components/Fade';
import { map } from '../testing/map';
import { LYING, screen, UPRIGHT } from '../testing/screen';

// The real key file is not in Git, so the tests must not need it.
jest.mock('../mapbox-key', () => ({ MAPBOX_KEY: 'pk.test' }), { virtual: true });
jest.mock('../supabase-key', () => ({ SUPABASE_URL: 'https://test.supabase.co', SUPABASE_KEY: 'sb_publishable_test' }), { virtual: true });
jest.mock('expo-secure-store', () => ({}));
/** A pretend server for accounts. It knows every address except nobody@example.com, and the code is always 482913. */
jest.mock('@supabase/supabase-js', () => {
  const user = { id: 'u1', email: 'olena@example.com' };
  const refuse = (code: string, status = 422) => ({ data: { user: null, session: null }, error: { code, status } });
  const auth = {
    signInWithOtp: jest.fn(async ({ email, options }: { email: string; options: { shouldCreateUser: boolean } }) => (email !== 'nobody@example.com' || options.shouldCreateUser ? { data: {}, error: null } : refuse('otp_disabled'))),
    verifyOtp: jest.fn(async ({ email, token }: { email: string; token: string }) => (token === '482913' ? { data: { user: { ...user, email } }, error: null } : refuse('otp_expired', 403))),
    signOut: jest.fn(async (): Promise<object> => ({ error: null })),
    getSession: jest.fn(async (): Promise<object> => ({ data: { session: { user } }, error: null })),
  };
  // Uploads have their own tests. Here, every memory is in the account at once.
  const functions = { invoke: jest.fn(async (name: string, { body }: { body?: { id: string } } = {}): Promise<object> => ({ data: name === 'delete-account' ? { deleted: true } : name === 'open-files' ? { links: Object.fromEntries((body as unknown as { ids: string[] }).ids.map(id => [id, `https://files/${id}`])) } : { id: body?.id, uploaded: true }, error: null })) };
  const done = () => ({ eq: async () => ({ error: null, status: 204 }) });
  // The account has what this phone has uploaded. A test can add what another phone kept.
  const others: object[] = [];
  const all = async () => {
    const db = await require('../src/data/database').database();
    const here = await db.getAllAsync("SELECT memory_id AS id, video, my_lat, my_lng, my_town_id, my_town, iif(saved, account_id, NULL) AS my_trip, my_trip IS 0 AS no_trip FROM kept JOIN items ON items.id = item_id LEFT JOIN trips ON trips.id = my_trip WHERE uploaded_at IS NOT NULL");
    return { data: [...here.filter(({ id }: { id: string }) => !others.some(other => (other as { id: string }).id === id)), ...others], error: null, status: 200 };
  };
  /** A test can give its own `answer` for all of these. */
  const lists: Record<string, any> = { trips: `SELECT account_id AS id, name, strftime('%FT%H:%M:%fZ', "from" / 1000.0, 'unixepoch') AS starts_at, strftime('%FT%H:%M:%fZ', until / 1000.0, 'unixepoch') AS ends_at FROM trips WHERE saved`, hidden_areas: 'SELECT account_id AS id, name, lat, lng, meters FROM hidden_areas WHERE saved' };
  const select = (table: string) => (lists.answer ? lists.answer() : table === 'memories' ? { not: all } : require('../src/data/database').database().then((db: any) => db.getAllAsync(lists[table])).then((data: object[]) => ({ data, error: null, status: 200 })));
  const insert = async () => ({ error: null, status: 201 });
  return { auth, functions, others, lists, FunctionRegion: { EuWest1: 'eu-west-1' }, createClient: () => ({ auth, functions, from: (table: string) => ({ update: done, delete: done, insert, select: () => select(table) }) }) };
});
jest.mock('@rnmapbox/maps', () => ({
  __esModule: true,
  default: { setAccessToken: jest.fn(), setTelemetryEnabled: jest.fn() },
  ...require('../testing/map'),
}));
jest.mock('expo-network', () => {
  const network = { isConnected: true, isInternetReachable: true };
  return { network, useNetworkState: () => ({ ...network }), NetworkStateType: { CELLULAR: 'CELLULAR' } };
});
jest.mock('react-native-safe-area-context', () => require('../testing/screen').safeArea);
jest.mock('expo-sqlite/kv-store', () => {
  const saved = new Map<string, string>();
  return { __esModule: true, default: { getItemSync: (key: string) => saved.get(key) ?? null, setItemSync: (key: string, value: string) => saved.set(key, value) } };
});

jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ downloadAsync: async () => ({ localUri: 'file:///example.jpg' }) }) } }));
jest.mock('expo-sqlite', () => require('../testing/sqlite'));
jest.mock('expo', () => ({ useEvent: (_player: object, _name: string, first: object) => first, useEventListener: () => {} }));
jest.mock('expo-video', () => {
  const player = { playing: true, duration: 20, addListener: () => ({ remove() {} }), play: jest.fn(), pause: jest.fn(), replay: jest.fn() };
  return { useVideoPlayer: (uri: string, setup: (made: object) => void) => { setup(player); return { ...player, uri }; }, VideoView: 'VideoView' };
});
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
  saveSettings({ account: { id: 'u1', email: 'olena@example.com' }, firstLaunchDone: true, firstLaunch: [], firstPhotos: 'done', answers: {}, examplePhotos: false, showPhonePhotos: true, testOptions: false, testDots: false, testMemories: false, ...settings });
  act(() => { app = renderer.create(<App />); });
  await wait();
};
afterEach(() => act(() => app.unmount()));

const words = (item: ReactTestInstance | string): string => (typeof item === 'string' ? item : item.children.map(words).join(''));
/** With "…" at the end, the start of the name is enough. */
const button = (name: string) => {
  const isIt = (label: string) => (name.endsWith('…') ? label.startsWith(name.slice(0, -1)) : label === name);
  const found = app.root.findAll(item => typeof item.props.onPress === 'function' && !!item.props.accessibilityRole && isIt(item.props.accessibilityLabel ?? words(item)));
  if (!found.length) throw new Error(`No button "${name}"`);
  return found[found.length - 1];
};
const tap = (...names: string[]) => names.forEach(name => {
  const { disabled, onPress } = button(name).props;
  if (disabled) throw new Error(`"${name}" is turned off`);
  act(() => { onPress(); jest.runAllTimers(); });
});
/** The globe has one for the far view and one for the closer view, with the same photos. */
const sources = () => app.root.findAll(item => (item.type as unknown) === 'ShapeSource');
const source = () => sources()[0];
const dots = () => source().props.shape.features.length;
/** Everything written on the screen. */
const page = () => app.root.findAll(item => (item.type as unknown) === 'Text').map(words).join('\n');
/** The user drags the map until this place is in its middle. */
const dragTo = async (lat: number, lng: number) => {
  const maps = app.root.findAll(item => (item.type as unknown) === 'MapView');
  act(() => {
    app.root.findAll(item => !!item.props.onTouchStart).pop()!.props.onTouchStart();
    maps[maps.length - 1].props.onCameraChanged({ properties: { zoom: 11, center: [lng, lat] } });
  });
  await act(() => jest.advanceTimersByTimeAsync(300));
};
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
  visit(['Filter, showing everything'], 'Show on the globe', ['Close']);
  visit(['Unplaced, 6 photos have no location'], 'Unplaced', ['Back']);
  visit(['Choose in Lviv'], 'Lviv', ['Back']);
  tap('New, 20 new items', 'Choose in Lviv');
  button('Keep all 14');
  tap('Back');
  visit(['6 photos have no locationPlace them on the map to keep them'], 'Unplaced', ['Back']);
  visit(['Memories', 'Lisbon8 kept, May to June 2025'], 'Lisbon', []);
  tap('Photo, Lisbon, …');
  expect(titles().filter(title => title === 'Lisbon')).toHaveLength(2);
  tap('Back', 'Back', 'Profile');
  visit(['Hidden areas, 1'], 'Hidden areas', ['Back']);
  visit(['Help and support'], 'Help and support', ['Back']);
  visit(['Settings', 'Hidden areas, 1'], 'Hidden areas', ['Back']);
  visit(['Privacy'], 'Privacy', ['Back']);
  visit(['Credits'], 'Pictures of the Earth', ['Back']);
  visit(['Credits', 'Software licenses', 'ansi-styles, MIT'], 'ansi-styles', ['Back', 'Back', 'Back']);
  visit(['Help and support'], 'Why is a photo missing?', ['Back']);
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
  expect(titles()).toEqual(['Afterglobe', 'Only on your phone']);
  tap('Close', 'Phone photos');
  expect(dots()).toBe(0);
});

describe('the globe', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const network = require('expo-network').network;
  const { database } = require('../src/data/database') as typeof import('../src/data/database');
  const { refreshLibrary } = require('../src/data/library') as typeof import('../src/data/library');
  const { checkPhotos, photoStatus } = require('../src/data/photos') as typeof import('../src/data/photos');
  const { globeView } = require('../src/globe/view') as typeof import('../src/globe/view');
  const { readLog } = require('../src/dev/log') as typeof import('../src/dev/log');
  const lastYear = new Date().getFullYear() - 1;

  beforeEach(async () => {
    Object.assign(map, { center: null, zoom: 2, asked: [], flights: [], leaves: [] });
    Object.assign(network, { isConnected: true, isInternetReachable: true });
    phone.clear();
    phone.access = 'all';
    photoStatus.set({ access: null, checked: false });
    globeView.set({ year: null, trip: null, goTo: null, added: null, failed: false });
    await (await database()).execAsync('DELETE FROM kept; DELETE FROM items; DELETE FROM periods; DELETE FROM hidden_areas; DELETE FROM library; DELETE FROM trips');
    await refreshLibrary();
  });

  test('no photo access', async () => {
    phone.access = 'none';
    await open({});
    expect(titles()).toEqual(['Afterglobe', 'Photo access is off']);
    button('Open Settings');
    expect(() => button('Filter, showing everything')).toThrow();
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
    const numbers = () => app.root.findAll(item => (item.type as unknown) === 'SymbolLayer' && item.props.id.startsWith('phoneCounts'))[0].props.style.visibility;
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
    expect(titles()).toEqual(['Afterglobe', 'Kraków']);
    tap('Back');
    map.zoom = 12;
    await press({ point_count: 9, kept: 0, cover: 0, townMin: town, townMax: town + 1 });
    expect(titles()).toHaveLength(2);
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
    tap('OK', 'Filter, showing everything', String(lastYear));
    expect(dots()).toBe(1);
    button(`Showing photos from ${lastYear}`);
    tap(`Showing photos from ${lastYear}`, 'Everything');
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

  describe('the first launch', () => {
    const summer = lastSummer();
    /** Goes to the photo access screen. */
    const answer = (older: string, miss = 'A beach') => {
      tap('Get started', 'Continue', miss, 'Continue', 'My family', 'Continue', 'Continue', 'This week', 'Continue');
      tap('Example photo 2', 'Keep this one', 'Continue', older, 'Continue');
    };
    const allow = async (access: 'all' | 'limited' | 'none') => {
      ask.mockImplementationOnce(async () => {
        phone.access = access;
        return phone.permission();
      });
      tap('Continue');
      await wait();
    };
    beforeEach(() => { phone.access = 'none'; });

    test('the rule, then one offer of the chosen period, and one tap adds it', async () => {
      phone.add(Date.now() - DAY);
      phone.add(new Date(lastYear, 6, 5).getTime(), { lat: 1, lng: 2 });
      await open({ firstLaunchDone: false });
      answer('Last year');
      await allow('all');
      expect(titles()).toEqual(['Afterglobe', 'Only on your phone']);
      expect(() => button('Globe')).toThrow();
      expect(dots()).toBe(1);
      tap('Close');
      button('Globe');
      expect(titles()).toEqual(['Afterglobe', 'Add your photos from last year?']);
      // Not answered yet, so it is still there after a restart.
      act(() => app.unmount());
      act(() => { app = renderer.create(<App />); });
      await wait();
      tap('Add photos');
      await wait();
      expect(dots()).toBe(2);
      expect(map.flights[map.flights.length - 1].centerCoordinate).toEqual([2, 1]);
      expect(titles()).toEqual(['Afterglobe']);
      expect(getSettings().firstPhotos).toBe('done');
    });

    test('the offer for the summer names the months, and Not now ends it', async () => {
      phone.add(Date.now());
      await open({ firstLaunchDone: false });
      answer('This summer');
      await allow('all');
      tap('Close');
      expect(page()).toContain(`Add your photos from this summer?\n${formatMonths(summer.from, summer.until - 1)}. They stay on your phone.`);
      tap('Not now');
      expect(titles()).toEqual(['Afterglobe']);
      button('Add older photos');
      expect(phone.asked.filter(what => what.startsWith('scan'))).toHaveLength(1);
    });

    test.each([1, 2, 3, 4, 5, 6, 7, 8])('Skip on step %i goes to photo access, and nothing is offered', async step => {
      phone.add(Date.now());
      await open({ firstLaunchDone: false, answers: { miss: 'cafe', who: 'me', looked: 'week', keep: 0, older: 'year' } });
      tap('Get started', ...Array(step - 1).fill('Continue').map((name, i) => (i === 5 ? 'Keep this one' : name)), 'Skip');
      expect(titles().pop()).toBe('Put your photos on the globe');
      await allow('all');
      tap('Close');
      expect(titles()).toEqual(['Afterglobe']);
    });

    test('Not now on step 8 means no offer', async () => {
      phone.add(Date.now());
      await open({ firstLaunchDone: false });
      answer('Not now');
      await allow('all');
      tap('Close');
      expect(titles()).toEqual(['Afterglobe']);
    });

    test('with selected photos all of them are shown, and no period is offered', async () => {
      phone.select(phone.add(Date.now() - 900 * DAY));
      phone.add(Date.now());
      await open({ firstLaunchDone: false, selectedPhotosSeen: false });
      answer('Last year');
      await allow('limited');
      expect(dots()).toBe(1);
      expect(titles()).toEqual(['Afterglobe', 'Only on your phone']);
      tap('Close');
      expect(titles()).toEqual(['Afterglobe', 'Showing 1 photo']);
    });

    test('refused, and allowed later in the settings', async () => {
      phone.add(Date.now());
      await open({ firstLaunchDone: false });
      answer('Last year');
      await allow('none');
      expect(titles()).toEqual(['Afterglobe', 'Photo access is off']);
      button('Globe');
      phone.access = 'all';
      act(() => { checkPhotos(); });
      await wait();
      expect(titles()).toEqual(['Afterglobe', 'Only on your phone']);
      tap('Close');
      expect(titles()).toEqual(['Afterglobe', 'Add your photos from last year?']);
    });

    test('without recent photos it says so, and one tap adds the chosen period. The rule follows', async () => {
      phone.add(new Date(lastYear, 6, 5).getTime());
      await open({ firstLaunchDone: false });
      answer('Last year');
      await allow('all');
      expect(titles()).toEqual(['Afterglobe', 'No places yet']);
      button('Add older photos');
      tap('Add photos from last year');
      await wait();
      expect(dots()).toBe(1);
      expect(titles()).toEqual(['Afterglobe', 'Only on your phone']);
      tap('Close');
      expect(titles()).toEqual(['Afterglobe']);
    });

    test('a closed app continues where the user was, and Back still works', async () => {
      await open({ firstLaunchDone: false });
      tap('Get started', 'Continue', 'A small café', 'Continue');
      act(() => app.unmount());
      act(() => { app = renderer.create(<App />); });
      await wait();
      expect(titles().pop()).toBe('Who was with you?');
      expect(page()).toContain('Think of that café.');
      tap('Back');
      expect(titles().pop()).toBe('Which place do you miss most?');
      tap('Skip');
      act(() => app.unmount());
      act(() => { app = renderer.create(<App />); });
      await wait();
      expect(titles().pop()).toBe('Put your photos on the globe');
    });

    test('another place on step 2 brings other photos, and the choice on step 6 starts again', async () => {
      await open({ firstLaunchDone: false });
      tap('Get started', 'Continue', 'A beach', 'Continue', 'Just me', 'Continue', 'Continue', 'This month', 'Continue', 'Example photo 2', 'Keep this one');
      expect(page()).toContain('A beach, just me');
      tap('Back', 'Back', 'Back', 'Back', 'Back', 'A big view', 'Continue', 'Continue', 'Continue', 'Continue');
      expect(() => tap('Keep this one')).toThrow('turned off');
    });

    test('the test option starts it again, and keeps the memories', async () => {
      phone.access = 'all';
      const id = phone.add(Date.now());
      phone.add(Date.now());
      await open({ testOptions: true });
      const { id: item } = (await (await database()).getFirstAsync('SELECT id FROM items WHERE phone_id = ?', id)) as { id: number };
      await (await database()).runAsync("INSERT INTO kept (item_id, kept_at, preview) VALUES (?, 1, 'a.jpg')", item);
      tap('Profile', 'Show first launch again');
      await wait();
      expect(titles()).toEqual(['See your photos where you took them']);
      expect(await (await database()).getAllAsync('SELECT id FROM items')).toEqual([{ id: item }]);
      tap('Get started', 'Skip', 'Continue');
      await wait();
      expect(titles()).toEqual(['Afterglobe', 'Only on your phone']);
      expect(dots()).toBe(2);
    });
  });

  describe('uploading', () => {
    const { functions }: { functions: { invoke: jest.Mock } } = require('@supabase/supabase-js');
    const { network: net } = require('expo-network');
    const { keepAll } = require('../src/data/keeping') as typeof import('../src/data/keeping');
    const works = functions.invoke.getMockImplementation()!;
    /** Keeps everything on the phone. */
    const keepThem = async () => {
      const ids = (await (await database()).getAllAsync<{ id: number }>('SELECT id FROM items ORDER BY id')).map(({ id }) => id);
      await act(async () => { await keepAll(ids); });
      await wait();
    };
    const change = (name: string, on: boolean) => act(() => app.root.find(item => item.props.accessibilityLabel === name && typeof item.props.onValueChange === 'function').props.onValueChange(on));
    /** Opens the app again with another network. */
    const openWith = async (state: object) => {
      Object.assign(net, { isConnected: true, isInternetReachable: true, type: 'WIFI' }, state);
      act(() => app.update(<App key={JSON.stringify(state)} />));
      await wait();
    };
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      saveSettings({ autoUpload: true, uploadOnMobile: false, uploadKeptUntil: 0, videoQualitySeen: true });
      phone.previews.clear();
      phone.add(Date.now() - 5000);
      phone.add(Date.now() - 9000);
    });
    afterEach(() => {
      warn.mockRestore();
      saveSettings({ autoUpload: true, uploadOnMobile: false });
      functions.invoke.mockImplementation(works);
      delete net.type;
      Object.assign(net, { isConnected: true, isInternetReachable: true });
    });

    test('what is in the account has no sign, and nothing asks for attention', async () => {
      await open({});
      await keepThem();
      tap('Memories');
      expect(page()).toContain('2 kept in 1 place');
      expect(page()).not.toMatch(/upload|only on this phone/i);
      tap('Dates');
      button('Photo, Lviv, …');
      expect(app.root.findAll(item => /upload/.test(item.props.accessibilityLabel ?? ''))).toEqual([]);
    });

    test('with automatic upload off they stay on the phone until the user taps Upload', async () => {
      await open({});
      tap('Profile', 'Settings');
      expect(page()).toContain('Uploads, and pictures from your account, use Wi-Fi only. A video that you play can use mobile data. Your original videos stay on your phone.');
      change('Upload automatically', false);
      expect(page()).toContain('What you keep stays on this phone until you tap Upload in Memories.');
      functions.invoke.mockClear();
      await keepThem();
      expect(functions.invoke).not.toHaveBeenCalled();
      tap('Memories');
      expect(page()).toContain('2 memories only on this phone');
      tap('Dates');
      const [first] = app.root.findAll(item => /only on this phone$/.test(item.props.accessibilityLabel ?? '') && !!item.props.onPress);
      act(() => first.props.onPress());
      await wait();
      expect(page()).toContain('To save it in your account, tap Upload in Memories. Do not delete the original before it is uploaded.');
      tap('Back', 'Upload');
      await wait();
      expect(functions.invoke).toHaveBeenCalledTimes(2);
      expect(page()).not.toContain('only on this phone');
    });

    test('a failed one says why, and Try again sends it', async () => {
      functions.invoke.mockImplementation(async () => ({ data: null, error: { context: { status: 400, json: async () => ({ error: 'full' }) } } }));
      await open({});
      await keepThem();
      tap('Memories');
      expect(page()).toContain('2 memories could not be uploaded');
      tap('Lviv2 kept…');
      const [first] = app.root.findAll(item => /not uploaded$/.test(item.props.accessibilityLabel ?? '') && !!item.props.onPress);
      act(() => first.props.onPress());
      await wait();
      expect(page()).toContain('Your account is full');
      functions.invoke.mockImplementation(works);
      tap('Try again');
      await wait();
      expect(page()).not.toContain('Your account is full');
      tap('Back', 'Back');
      expect(page()).not.toContain('could not be uploaded');
    });

    test('without Wi-Fi or internet it says what they wait for', async () => {
      net.type = 'CELLULAR';
      await open({});
      await keepThem();
      tap('Memories');
      expect(page()).toContain('2 uploads are waiting for Wi-Fi\nYou can allow mobile data in Settings.');
      await openWith({ isConnected: false });
      expect(page()).toContain('No internet\n2 uploads are waiting. They continue on Wi-Fi.');
      tap('Memories');
      expect(page()).toContain('2 uploads are waiting for the internet');
      await openWith({ type: 'CELLULAR' });
      tap('Profile', 'Settings');
      change('Use mobile data', true);
      await wait();
      tap('Memories');
      expect(page()).not.toContain('waiting');
    });

    describe('from another phone', () => {
      const { others }: { others: object[] } = require('@supabase/supabase-js');
      const facts = { kept_at: '2025-05-14T18:00:00+00:00', width: 4000, height: 3000, seconds: 0, bytes: 5, lat: 38.72, lng: -9.14, town_id: '2267057', town: 'Lisbon', my_lat: null, my_lng: null, my_town_id: null, my_town: null, no_trip: false };
      const images = () => app.root.findAll(item => (item.type as unknown) === 'Image').map(({ props }) => props.source?.uri).filter(Boolean);
      beforeEach(() => {
        others.push({ ...facts, id: 'photo-1', video: false, taken_at: '2025-05-14T10:00:00.5+00:00' }, { ...facts, id: 'video-1', video: true, seconds: 20, taken_at: '2025-05-14T11:00:00+00:00' });
        saveSettings({ accountRead: null, uploadedTo: null });
      });
      afterEach(() => {
        others.length = 0;
        phone.receive = () => {};
      });

      test('memories show, and the full photo and the video come when they are opened', async () => {
        await open({});
        tap('Memories');
        expect(page()).toContain('Lisbon\n2 kept, May 2025');
        expect(images()).toContain('file:///previews/from https://files/video-1.jpg');
        tap('Lisbon2 kept…');
        await wait();
        tap('Photo, Lisbon, …');
        await wait();
        expect(images()).toContain('file:///cache/photo-1');
        expect(page()).not.toMatch(/original|upload/);
        tap('Remove from globe');
        expect(page()).toContain('The copy in your account is deleted too, and you cannot get it back.');
        tap('Keep it', 'Back', 'Video, Lisbon, …');
        await wait();
        tap('Play');
        await wait();
        expect(app.root.findAll(item => (item.type as unknown) === 'VideoView')[0].props.player.uri).toBe('https://files/video-1');
      });

      test('without the internet the small picture stays, and the video says why it does not open', async () => {
        await open({});
        phone.receive = () => { throw new Error('No connection'); };
        functions.invoke.mockImplementation(async () => ({ data: null, error: { name: 'FunctionsFetchError' } }));
        tap('Memories', 'Lisbon2 kept…');
        await wait();
        tap('Photo, Lisbon, …');
        await wait();
        expect(images()).toContain('file:///previews/from https://files/photo-1.jpg');
        expect(page()).not.toContain('cannot be opened');
        tap('Back', 'Video, Lisbon, …');
        await wait();
        tap('Play');
        await wait();
        expect(page()).toContain('This cannot be opened now\nIt is in your account, so your phone needs the internet to open it.');
        // When the phone knows that it is offline, it does not even ask, so the user does not wait.
        await openWith({ isConnected: false });
        functions.invoke.mockClear();
        tap('Memories', 'Lisbon2 kept…');
        await wait();
        tap('Video, Lisbon, …');
        await wait();
        tap('Play');
        await wait();
        expect(page()).toContain('This cannot be opened now');
        expect(functions.invoke).not.toHaveBeenCalled();
      });

      test('without Wi-Fi the places show, and the pictures wait', async () => {
        net.type = 'CELLULAR';
        await open({});
        tap('Memories');
        expect(page()).toContain('Lisbon\n2 kept, May 2025');
        expect(page()).toContain('2 pictures from your account are waiting for Wi-Fi\nYou can allow mobile data in Settings.');
        // The user opens one, and there is nothing else to see.
        tap('Lisbon2 kept…');
        await wait();
        tap('Photo, Lisbon, …');
        await wait();
        expect(images()).toContain('file:///cache/photo-1');
        // Deleting the account says what is lost.
        tap('Back', 'Back', 'Profile', 'Settings', 'Delete account');
        expect(page()).toContain('Of memories without the original on this phone, only a small picture stays here.');
      });

      test('until the account has answered, Memories does not say that nothing is kept', async () => {
        Object.assign(net, { isConnected: false });
        await open({});
        tap('Memories');
        expect(page()).toContain('Looking in your account');
        others.length = 0;
        await openWith({});
        tap('Memories');
        expect(page()).toContain('Nothing kept yet');
      });
    });

    test('with hidden areas it gives no numbers', async () => {
      await open({});
      act(() => saveSettings({ autoUpload: false }));
      await keepThem();
      await act(() => saveArea({ name: 'Far', lat: -40, lng: 170, meters: 500 }));
      await wait();
      tap('Memories');
      expect(page()).toContain('Some memories only on this phone');
      expect(page()).not.toMatch(/2 memories/);
      for (const { id } of await (await database()).getAllAsync<{ id: number }>('SELECT id FROM hidden_areas')) await act(() => removeArea(id));
    });
  });

  describe('keeping', () => {
    const now = new Date();
    const at = (minutes: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0).getTime() - DAY + minutes * 60_000;
    const label = (kind: string, minutes: number, town = 'Lviv') => `${kind}, ${town}, Yesterday, 00:${String(minutes).padStart(2, '0')}…`;
    const kept = async () => (await (await database()).getAllAsync<{ phone_id: string | null }>('SELECT phone_id FROM kept JOIN items ON id = item_id ORDER BY length(phone_id), phone_id')).map(row => row.phone_id);
    const hold = (name: string) => act(() => { button(name).props.onLongPress(); });
    /** Opens everything from the first town on the map. */
    const openTown = async () => {
      const [dot] = source().props.shape.features;
      map.leaves = source().props.shape.features.map((one: { properties: object }) => ({ properties: one.properties }));
      map.zoom = 12;
      await act(() => source().props.onPress({ features: [{ type: 'Feature', properties: { ...dot.properties, point_count: 3, townMin: dot.properties.town, townMax: dot.properties.town }, geometry: dot.geometry }], coordinates: { longitude: 24, latitude: 49 } }));
      await wait();
    };
    /** Three photos were there before, and three came since the last visit. */
    const takeNew = async () => {
      phone.add(at(1));
      await open({});
      const ids = [phone.add(at(5)), phone.add(at(6)), phone.add(at(7))];
      await act(checkPhotos);
      await wait();
      return ids;
    };
    beforeEach(() => {
      phone.full = false;
      phone.previews.clear();
      globeView.set({ landing: null, changed: null });
    });

    test('from New: choose, keep, and the globe flies to them. They stay after a restart', async () => {
      const ids = await takeNew();
      tap('New, 3 new items', 'Choose in Lviv');
      expect(() => button('See on the globe')).toThrow();
      hold(label('Photo', 6));
      hold(label('Photo', 7));
      await wait();
      expect(await kept()).toEqual([ids[1], ids[2]]);
      expect(page()).toContain('3 photos and videos, 2 kept');
      map.flights = [];
      tap('See on the globe');
      await wait();
      expect(page()).toContain('2 kept in Lviv');
      expect(() => button('See on the globe')).toThrow();
      expect(map.flights[map.flights.length - 1]).toMatchObject({ centerCoordinate: [24.03, 49.84], zoomLevel: 5 });
      await wait();
      expect(page()).not.toContain('2 kept in Lviv');
      act(() => app.unmount());
      await open({});
      expect(source().props.shape.features.filter((dot: { properties: { kept: number } }) => dot.properties.kept)).toHaveLength(2);
      tap('Memories');
      expect(page()).toContain('2 kept');
    });

    test('New shows 20 groups at a time', async () => {
      phone.add(at(1));
      await open({});
      for (let day = 0; day < 25; day++) phone.add(at(1) - day * DAY);
      await act(checkPhotos);
      await wait();
      tap('New, 25 new items');
      const groups = () => titles().filter(title => title === 'Lviv').length;
      expect(groups()).toBe(20);
      tap('Show more');
      expect(groups()).toBe(25);
      expect(() => button('Show more')).toThrow();
    });

    test('a failed copy keeps nothing, says so, and Try again works', async () => {
      const [id] = await takeNew();
      tap('New, 3 new items', 'Choose in Lviv');
      phone.full = true;
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      hold(label('Photo', 5));
      await wait();
      expect(await kept()).toEqual([]);
      expect(page()).toContain('This could not be kept');
      expect(page()).not.toContain('1 kept');
      phone.full = false;
      tap('Try again');
      await wait();
      expect(await kept()).toEqual([id]);
      expect(page()).not.toContain('This could not be kept');
      expect(page()).toContain('3 photos and videos, 1 kept');
    });

    test('in a place: a tap opens, holding keeps and takes off at once, and nothing jumps away', async () => {
      const ids = [phone.add(at(1)), phone.add(at(2), { video: true, seconds: 84 }), phone.add(at(3), { video: true, seconds: 20 })];
      await open({});
      await openTown();
      const order = () => app.root.findAll(item => /^(Photo|Video), Lviv/.test(item.props.accessibilityLabel ?? '') && !!item.props.onLongPress && !!item.props.accessibilityHint).map(item => item.props.accessibilityLabel);
      const before = order();
      expect(before.length).toBeGreaterThan(2);
      expect(() => button('Select')).toThrow();
      expect(page()).toContain('3 photos and videos');
      hold(label('Photo', 1));
      // The tick is there before the copy is saved.
      button('Photo, Lviv, Yesterday, 00:01, kept');
      await wait();
      expect(await kept()).toEqual([ids[0]]);
      expect(page()).toContain('3 photos and videos, 1 kept');
      expect(order().map(name => name.replace(', kept', ''))).toEqual(before);
      hold(label('Photo', 1));
      await wait();
      expect(await kept()).toEqual([]);
      expect(phone.previews.size).toBe(0);
      expect(order()).toEqual(before);
      expect(titles()).toEqual(['Afterglobe', 'Lviv']);
      hold(label('Video', 2));
      expect(page()).toContain('This video is 1:24 long\nYou can keep videos of up to 1 minute.');
      tap(label('Photo', 1));
      button('Keep');
      expect(page()).toContain('Yesterday, 00:01');
    });

    test('Keep all keeps what can be kept, and one tap takes it back', async () => {
      const ids = [phone.add(at(1)), phone.add(at(2), { video: true, seconds: 84 }), phone.add(at(3), { video: true, seconds: 20 })];
      await open({});
      await openTown();
      tap('Keep all 2');
      await wait();
      expect(await kept()).toEqual([ids[0], ids[2]]);
      // Only the long video is left.
      expect(() => button('Keep…')).toThrow();
      tap('Undo');
      await wait();
      expect(await kept()).toEqual([]);
      button('Keep all 2');
    });

    test('holding a memory without its original asks first, and stays on the screen', async () => {
      const [gone] = [phone.add(at(1)), phone.add(at(2))];
      await open({});
      await openTown();
      hold(label('Photo', 1));
      await wait();
      phone.delete(gone);
      await act(checkPhotos);
      await wait();
      hold(label('Photo', 1));
      expect(page()).toContain('The copy in your account is deleted too, and you cannot get it back.');
      tap('Keep it');
      expect(await kept()).toHaveLength(1);
      hold(label('Photo', 1));
      tap('Remove the only copy');
      await wait();
      expect(await kept()).toEqual([]);
      expect(titles()).toEqual(['Afterglobe', 'Lviv']);
    });

    test('with phone photos turned off, one that was taken off can be kept again', async () => {
      const [id] = [phone.add(at(1)), phone.add(at(2))];
      await open({});
      await openTown();
      hold(label('Photo', 1));
      await wait();
      act(() => saveSettings({ showPhonePhotos: false }));
      hold(label('Photo', 1));
      await wait();
      expect(await kept()).toEqual([]);
      hold(label('Photo', 1));
      await wait();
      expect(await kept()).toEqual([id]);
    });

    test('over the limit: it says how many still fit, and selects them', async () => {
      const before = Array.from({ length: 498 }, (_, i) => phone.add(at(1) - i * 1000, { lat: 41.9, lng: 12.49 }));
      phone.batchSize = 500;
      await open({});
      await (await database()).execAsync("INSERT INTO kept (item_id, kept_at, preview) SELECT id, 1, 'a.jpg' FROM items");
      const ids = [phone.add(at(5)), phone.add(at(6)), phone.add(at(7))];
      await act(checkPhotos);
      await wait();
      tap('New, 3 new items', 'Choose in Lviv', 'Keep all 3');
      expect(page()).toContain('You can keep 2 more photos');
      expect((await kept()).length).toBe(498);
      tap('Keep what fits');
      await wait();
      expect((await kept()).sort()).toEqual([...before, ids[2], ids[1]].sort());
      hold(label('Photo', 5));
      expect(page()).toContain('You have kept 500 photos');
      expect(await kept()).toHaveLength(500);
      tap(label('Photo', 5));
      expect(page()).toContain('You have kept 500 photos');
      expect(() => tap('Keep')).toThrow('turned off');
      phone.batchSize = 2;
    });

    test('the viewer: keep, move, and remove after a question', async () => {
      const id = phone.add(at(1));
      await open({});
      // With one photo there is no list in between.
      await openTown();
      expect(page()).toContain('Yesterday, 00:01');
      tap('Keep');
      await wait();
      expect(await kept()).toEqual([id]);
      tap('Move');
      await dragTo(41.9, 12.49 + 360);
      expect(titles()).toContain('Rome');
      tap('Move here');
      await wait();
      const [place] = await (await database()).getAllAsync<{ lat: number; lng: number; town: string }>('SELECT my_lat AS lat, my_lng AS lng, my_town AS town FROM items');
      expect(place).toMatchObject({ lat: 41.9, town: 'Rome' });
      expect(place.lng).toBeCloseTo(12.49);
      // Moving is done, so the user sees it at its new place.
      expect(titles()).toEqual(['Afterglobe']);
      expect(map.flights.pop()).toMatchObject({ centerCoordinate: [expect.closeTo(12.49), 41.9], zoomLevel: 5 });
      await openTown();
      tap('Remove from globe');
      expect(page()).toContain('It stays on your phone.');
      tap('Keep it');
      expect(await kept()).toEqual([id]);
      map.flights = [];
      act(() => globeView.set({ changed: null }));
      tap('Remove from globe', 'Remove');
      await act(() => jest.advanceTimersByTimeAsync(1000));
      expect(await kept()).toEqual([]);
      // Back on the globe, at the place that it left, and nothing offers to keep it again.
      expect(titles()).toEqual(['Afterglobe']);
      expect(() => button('Keep')).toThrow();
      expect(map.flights).toHaveLength(1);
      expect(map.flights[0]).toMatchObject({ centerCoordinate: [expect.closeTo(12.49), 41.9], zoomLevel: 5 });
      expect(page()).toContain('Removed from Rome');
      await act(() => jest.advanceTimersByTimeAsync(7000));
      expect(page()).not.toContain('Removed from Rome');
      expect(phone.previews.size).toBe(0);
    });

    test('a memory whose photo was deleted says so, and warns before it is lost', async () => {
      const id = phone.add(at(1));
      await open({});
      await openTown();
      tap('Keep');
      await wait();
      phone.delete(id);
      await act(checkPhotos);
      await wait();
      // The full photo comes from the account, so there is nothing to say.
      expect(page()).not.toContain('The original is not on this phone');
      expect(app.root.findAll(item => (item.type as unknown) === 'Image' && /^file:\/\/\/cache\//.test(item.props.source?.uri)).length).toBeGreaterThan(0);
      tap('Remove from globe');
      expect(page()).toContain('The copy in your account is deleted too, and you cannot get it back.');
      tap('Remove the only copy');
      await wait();
      expect(await kept()).toEqual([]);
      expect(dots()).toBe(0);
    });

    test('a video plays only after a tap', async () => {
      phone.add(at(1), { video: true, seconds: 20 });
      await open({});
      await openTown();
      const videos = () => app.root.findAll(item => (item.type as unknown) === 'VideoView');
      expect(videos()).toHaveLength(0);
      tap('Play');
      await wait();
      expect(videos()[0].props.player.uri).toMatch(/^file:\/\/\/video\//);
    });

    test('test photos cannot be kept', async () => {
      await open({ examplePhotos: true });
      tap('Choose in Lviv', 'Keep all 14');
      await wait();
      expect(page()).toContain('These are test photos');
      tap('Back');
      expect(await kept()).toEqual([]);
    });
  });

  describe('places', () => {
    const now = new Date();
    /** Minutes after midnight, some days ago. */
    const at = (minutes: number, ago = 1) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, 0, minutes).getTime();
    const NOWHERE = { lat: undefined, lng: undefined };
    const HOME = { name: 'Home', lat: 49.84, lng: 24.03, meters: 1000 };
    const rows = async () => (await database()).getAllAsync<{ phone_id: string; my_town: string | null; my_lng: number | null }>('SELECT phone_id, my_town, my_lng FROM items ORDER BY phone_id');
    const drag = dragTo;
    const type = (label: string, typed: string) => act(() => {
      const field = app.root.findAll(item => item.props.accessibilityLabel === label && !!item.props.onChangeText).pop()!;
      field.props.onFocus?.();
      field.props.onChangeText(typed);
    });
    const tapAnd = async (...names: string[]) => {
      tap(...names);
      await wait();
    };
    beforeEach(() => {
      phone.batchSize = 500;
      map.center = null;
      map.asked = [];
      map.flights = [];
      phone.previews.clear();
      globeView.set({ landing: null, changed: null });
    });

    test('300 photos from many days get one place in a few steps, and can go back', async () => {
      for (let i = 0; i < 300; i++) phone.add(at(i % 60, 1 + (i % 10)), NOWHERE);
      await open({});
      tap('Unplaced, 300 photos have no location');
      expect(page()).toContain('300 photos and videos have no location');
      expect(() => button('Select')).toThrow();
      act(() => { button('Photo, Yesterday…').props.onLongPress(); });
      expect(titles()).toContain('1 selected');
      tap('Select all', 'Place 300 on the map');
      // Nothing is known about the place, so there is nothing to confirm yet.
      expect(titles()).toContain('Where was this?');
      expect(() => tap('Place 300 here')).toThrow('turned off');
      type('Search for a town', 'sao pau');
      await tapAnd('São Paulo, Brazil');
      expect(map.flights.pop()!.centerCoordinate![1]).toBeCloseTo(-23.55, 1);
      await drag(-23.55, -46.63);
      expect(titles()).toContain('São Paulo');
      // While the map moves, the name on the screen is not the place in the middle.
      act(() => app.root.findAll(item => (item.type as unknown) === 'MapView').pop()!.props.onCameraChanged({ properties: { zoom: 11, center: [-46.6, -23.6] } }));
      expect(() => tap('Place 300 here')).toThrow('turned off');
      await drag(-23.55, -46.63);
      expect((await rows()).every(row => row.my_town == null)).toBe(true);
      await tapAnd('Place 300 here');
      expect(titles()).toContain('300 placed in São Paulo');
      expect((await rows()).every(row => row.my_town === 'São Paulo')).toBe(true);
      button('Keep 300');
      button('Choose which to keep');
      await tapAnd('Undo');
      expect((await rows()).every(row => row.my_town == null)).toBe(true);
      expect(page()).toContain('300 photos and videos have no location');
    });

    test('a day: the app suggests the place of another photo from that day, and only the user confirms it. Then they are kept', async () => {
      const lviv = phone.add(at(1), { lat: 49.84, lng: 24.03 });
      const mine = [phone.add(at(2), NOWHERE), phone.add(at(3), NOWHERE)];
      phone.add(at(1, 2), NOWHERE);
      await open({});
      tap('Unplaced, 3 photos have no location', 'Select 2 from yesterday');
      expect(titles()).toContain('2 selected');
      tap('Place 2 on the map');
      expect(titles()).toContain('Lviv');
      expect(page()).toContain('Suggested, because other photos from the same day were taken here.');
      expect((await rows()).filter(row => row.my_town)).toEqual([]);
      await tapAnd('Place 2 here');
      expect((await rows()).filter(row => row.my_town).map(row => row.phone_id)).toEqual(mine);
      await tapAnd('Keep 2');
      expect(titles()).toContain('2 kept in Lviv');
      await tapAnd('See on the globe');
      expect(page()).toContain('2 kept in 1 place');
      expect(lviv).toBeTruthy();
      // The rest is still there.
      button('Unplaced, 1 photo has no location');
    });

    test('one photo from the viewer, and later another place, and back', async () => {
      phone.add(at(1), NOWHERE);
      await open({});
      tap('Unplaced, 1 photo has no location', 'Photo, Yesterday, 00:01');
      await wait();
      expect(titles()).toContain('No location');
      expect(() => button('Keep')).toThrow();
      tap('Place on the map');
      await drag(41.9, 12.49);
      await tapAnd('Place here');
      expect(titles()).toContain('Placed in Rome');
      await tapAnd('Not now');
      expect(titles()).toContain('Rome');
      button('Keep');
      tap('Move');
      await drag(48.86, 2.35);
      await tapAnd('Move here');
      expect((await rows())[0].my_town).toBe('Paris');
      expect(titles()).toEqual(['Afterglobe']);
      const [dot] = source().props.shape.features;
      map.leaves = [];
      map.zoom = 12;
      await act(() => source().props.onPress({ features: [dot], coordinates: { longitude: 2.35, latitude: 48.86 } }));
      await wait();
      expect(titles()).toContain('Paris');
      tap('Move');
      await tapAnd('Take off the map');
      expect(titles()).toContain('No location');
      expect((await rows())[0].my_town).toBeNull();
    });

    test('several photos of a place move together', async () => {
      [1, 2, 3].forEach(minute => phone.add(at(minute), { lat: 49.84, lng: 24.03 }));
      await open({});
      const [dot] = source().props.shape.features;
      map.leaves = source().props.shape.features.map((one: { properties: object }) => ({ properties: one.properties }));
      map.zoom = 12;
      await act(() => source().props.onPress({ features: [{ type: 'Feature', properties: { ...dot.properties, point_count: 3, townMin: dot.properties.town, townMax: dot.properties.town }, geometry: dot.geometry }], coordinates: { longitude: 24, latitude: 49 } }));
      await wait();
      tap('Move photos to another place');
      expect(titles()).toContain('Choose photos');
      tap('Select all', 'Move 3');
      await drag(41.9, 12.49);
      map.flights = [];
      tap('Move 3 here');
      await act(() => jest.advanceTimersByTimeAsync(1000));
      expect((await rows()).map(row => row.my_town)).toEqual(['Rome', 'Rome', 'Rome']);
      expect(titles()).toEqual(['Afterglobe']);
      expect(page()).toContain('3 moved to Rome');
      expect(map.flights.pop()!.centerCoordinate![1]).toBeCloseTo(41.9);
    });

    test('a photo placed or moved into a hidden area disappears, says so, and can come back', async () => {
      phone.add(at(1), NOWHERE);
      phone.add(at(2), { lat: 41.9, lng: 12.49 });
      await open({});
      await act(() => saveArea(HOME));
      await wait();
      tap('Unplaced, 1 photo has no location', 'Photo, Yesterday, 00:01');
      await wait();
      tap('Place on the map');
      await drag(49.841, 24.031);
      expect(page()).toContain('This is inside your hidden area “Home”');
      await tapAnd('Place here');
      expect(titles()).toContain('This is hidden now');
      expect(() => button('Keep')).toThrow();
      await tapAnd('Undo');
      expect(titles()).toContain('No location');
      tap('Place on the map');
      await drag(49.841, 24.031);
      await tapAnd('Place here');
      await tapAnd('OK');
      // The viewer has nothing left to show, and neither has Unplaced.
      expect(titles()).toContain('Every photo has a place');
      expect(titles()).not.toContain('Near Lviv');
      tap('Back');
      expect(dots()).toBe(1);
      expect(() => button('Unplaced…')).toThrow();
    });

    test('hidden areas: add, see that nothing of it is left anywhere, change and remove', async () => {
      phone.add(at(1), { lat: 41.9, lng: 12.49 });
      await open({});
      const ids = [phone.add(at(5), { lat: 49.84, lng: 24.03 }), phone.add(at(6), { lat: 49.84, lng: 24.03 }), phone.add(at(7), { lat: 49.84, lng: 24.03 })];
      await act(checkPhotos);
      await wait();
      // One is kept, and two are new.
      tap('Choose in Lviv');
      act(() => { button('Photo, Lviv, Yesterday, 00:07…').props.onLongPress(); });
      await wait();
      await tapAnd('See on the globe');
      expect(page()).toContain('1 kept in 1 place');
      tap('Profile', 'Hidden areas');
      expect(titles()).toContain('No hidden areas');
      expect(page()).toContain('This works only inside Afterglobe.');
      tap('Add a hidden area');
      type('Name', '  Home ');
      await drag(49.84, 24.03);
      tap('1 km');
      await tapAnd('Hide this area');
      expect(await (await database()).getAllAsync('SELECT name, meters FROM hidden_areas')).toEqual([{ name: 'Home', meters: 1000 }]);
      button('Home, 1 km around the middle');

      tap('Back');
      button('Hidden areas, 1');
      expect(page()).toContain('0 of 500');
      expect(page()).toContain('Memories in hidden areas are not in these numbers');
      const everywhere = ['Globe', 'New', 'Memories'].map(tab => {
        tap(tab);
        return page();
      }).join('\n');
      expect(everywhere).not.toContain('Lviv');
      expect(everywhere).toContain('Nothing kept yet');
      expect(everywhere).toContain('Nothing new yet');
      expect(dots()).toBe(1);

      tap('Profile', 'Hidden areas, 1', 'Home, 1 km around the middle', 'Remove');
      expect(titles()).toContain('Show “Home” again?');
      await tapAnd('Remove the area');
      expect(titles()).toContain('No hidden areas');
      expect(dots()).toBe(4);
      tap('Back');
      expect(page()).toContain('1 of 500');
      expect(ids).toHaveLength(3);
    });

    test('texts do not say how much is hidden', async () => {
      const db = await database();
      phone.add(at(1), { lat: 49.84, lng: 24.03 });
      await open({});
      await act(() => saveArea(HOME));
      await wait();
      // The globe is empty now, but the user did take photos.
      expect(titles()).toContain('No places yet');
      expect(page()).not.toContain('You took no photos');
      // An older period with only hidden photos.
      act(() => globeView.set({ added: { from: at(0, 40), until: at(0, 30), found: 0, placed: 0 } }));
      expect(page()).toContain('There is nothing to show from then.');
      tap('OK');
      // 499 hidden memories and one more photo in Rome.
      await db.execAsync("INSERT INTO items (id, video, width, height, seconds, lat, lng, town_id, town, unreadable, is_new) WITH RECURSIVE n(i) AS (SELECT 1000 UNION ALL SELECT i + 1 FROM n WHERE i < 1498) SELECT i, 0, 1, 1, 0, 49.84, 24.03, 'l', 'Lviv', 0, 0 FROM n; INSERT INTO kept (item_id, kept_at, preview) SELECT id, 1, 'x.jpg' FROM items WHERE id >= 1000");
      phone.add(at(5), { lat: 41.9, lng: 12.49 });
      phone.add(at(6), { lat: 41.9, lng: 12.49 });
      await act(checkPhotos);
      await wait();
      tap('Choose in Rome', 'Keep all 2');
      expect(page()).toContain('There is no room for all of these');
      expect(page()).not.toMatch(/1 more|499|500/);
      await tapAnd('Keep what fits');
      await tapAnd('See on the globe');
      expect(page()).toContain('1 kept in 1 place');
      tap('New, 1 new item', 'Photo, Rome, Yesterday, 00:05');
      await wait();
      expect(page()).toContain('There is no room for more photos');
      expect(page()).not.toContain('You have kept 500');
      const [{ id }] = await db.getAllAsync<{ id: number }>('SELECT id FROM hidden_areas');
      await act(() => removeArea(id));
      await wait();
      expect(page()).toContain('You have kept 500 photos');
    });
  });

  describe('trips', () => {
    const HOUR = 60 * 60 * 1000;
    const ROME = { lat: 41.9, lng: 12.49 };
    const { readTrips } = require('../src/data/trips') as typeof import('../src/data/trips');
    const trips = async () => readTrips(await database());
    const type = (label: string, typed: string) => act(() => {
      app.root.findAll(item => item.props.accessibilityLabel === label && !!item.props.onChangeText).pop()!.props.onChangeText(typed);
    });
    const tapAnd = async (...names: string[]) => {
      tap(...names);
      await wait();
    };
    const look = async () => {
      await act(() => checkPhotos());
      await wait();
    };
    const start = async (name: string) => {
      tap('Filter, showing everything', 'Start a trip');
      type('Name', name);
      await tapAnd('Start trip');
    };
    beforeEach(() => {
      phone.batchSize = 500;
      globeView.set({ landing: null, changed: null });
    });

    test('start one, take photos, see only them, and then everything again', async () => {
      phone.add(Date.now() - DAY);
      await open({});
      await start('Italy');
      expect(titles()).toEqual(['Afterglobe']);
      button('Active trip: Italy');
      await act(() => jest.advanceTimersByTimeAsync(HOUR));
      phone.add(Date.now(), ROME);
      phone.add(Date.now(), { lat: undefined, lng: undefined });
      phone.add(Date.now() - 1000, ROME);
      await look();
      // Everything shows, as without a trip.
      expect(dots()).toBe(3);
      map.flights = [];
      await tapAnd('Filter, showing everything', 'Italy, Since…');
      expect(dots()).toBe(2);
      expect(map.flights.pop()!.centerCoordinate![1]).toBeCloseTo(ROME.lat);
      button('Showing only the trip Italy');
      // The numbers are about the trip, too.
      tap('Unplaced, 1 photo has no location');
      expect(titles()).toContain('Unplaced in Italy');
      tap('Back', 'Showing only the trip Italy', 'Everything');
      expect(dots()).toBe(3);
    });

    test('its screen has everything by day, holding keeps, and it ends without losing anything', async () => {
      phone.add(Date.now() - DAY);
      await open({});
      await start('Italy');
      tap('Active trip: Italy');
      expect(page()).toContain('New photos and videos join this trip by themselves.');
      expect(() => button('See on the globe')).toThrow();
      await act(() => jest.advanceTimersByTimeAsync(HOUR));
      phone.add(Date.now(), ROME);
      phone.add(Date.now() - 1000, { lat: undefined, lng: undefined });
      await look();
      expect(page()).toContain('2 photos and videos');
      expect(titles()).toContain('Today');
      act(() => { button('Photo, Rome…').props.onLongPress(); });
      await wait();
      expect(page()).toContain('2 photos and videos, 1 kept');
      act(() => { button('Photo, Today…').props.onLongPress(); });
      await wait();
      expect(page()).toContain('This has no place yet\nPut it on the map first.');
      await tapAnd('End trip', 'End now');
      expect((await trips())[0].until).not.toBeNull();
      expect(() => button('End trip')).toThrow();
      expect(page()).toContain('2 photos and videos, 1 kept');
      await tapAnd('Edit this trip', 'Delete trip');
      expect(titles()).toContain('Delete Italy?');
      await tapAnd('Delete trip');
      expect(await trips()).toEqual([]);
      expect(dots()).toBe(2);
      expect(page()).toContain('1 kept in 1 place');
    });

    test('Memories lists the trips, also when nothing is kept', async () => {
      await open({});
      tap('Memories', 'Trips');
      expect(titles()).toContain('No trips yet');
      tap('Start a trip');
      await tapAnd('Start trip');
      const now = new Date();
      expect((await trips())[0].name).toBe(`Trip from ${now.getDate()} ${text.dates.months[now.getMonth()]} ${now.getFullYear()}`);
      expect(page()).toContain('Active now');
      tap('Active nowTrip from…');
      button('Edit this trip');
    });

    test('a second trip ends the first one, and days of another trip are refused', async () => {
      phone.add(Date.now() - DAY);
      await open({});
      await start('Italy');
      await act(() => jest.advanceTimersByTimeAsync(HOUR));
      tap('Filter, showing everything', 'Start a trip');
      expect(page()).toContain('Italy is still going on');
      type('Name', 'Spain');
      await tapAnd('End it and start this one');
      const [spain, italy] = await trips();
      expect([spain.name, spain.until, italy.name, italy.until]).toEqual(['Spain', null, 'Italy', spain.from]);
      tap('Active trip: Spain', 'Edit this trip', 'First day, Today');
      const now = new Date();
      const day = `${now.getDate()} ${text.dates.months[now.getMonth()]} ${now.getFullYear()}`;
      await tapAnd(day, 'Save');
      expect(page()).toContain('Italy has some of these days');
      expect((await trips())[0].from).toBe(spain.from);
    });

    test('the viewer and a place put photos in a trip or take them out', async () => {
      const old = Date.now() - 3 * DAY;
      phone.add(old);
      phone.add(old - 1000);
      await open({});
      expect(dots()).toBe(2);
      await start('Italy');
      tap('Filter, showing everything');
      tap('Close');
      map.leaves = source().props.shape.features;
      await act(async () => { source().props.onPress({ features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [24.03, 49.84] }, properties: { ...map.leaves[0] && (map.leaves[0] as any).properties, point_count: 2, townMin: 0, townMax: 0 } }], coordinates: { latitude: 49.84, longitude: 24.03 } }); });
      tap('Move photos to another place', 'Select all', 'Choose a trip for these');
      await tapAnd('Italy, Since…');
      expect(page()).toContain('2 in Italy');
      expect(titles()).not.toContain('2 selected');
      tap('Photo, Lviv, …', 'Trip: Italy. Change it');
      await tapAnd('No trip');
      button('In no trip. Choose one');
      tap('Back', 'Back', 'Active trip: Italy');
      expect(page()).toContain('1 photo or video');
    });

    test('after two weeks it asks if the trip is still going on', async () => {
      phone.add(Date.now());
      await open({});
      await start('Italy');
      await (await database()).runAsync('UPDATE trips SET asked_at = ?', Date.now() - 15 * DAY);
      await act(() => refreshLibrary());
      expect(titles()).toContain('Still on your trip?');
      await tapAnd('Still travelling');
      expect(titles()).not.toContain('Still on your trip?');
      expect((await trips())[0].until).toBeNull();
    });

    test('says why a chosen trip shows nothing, and helps', async () => {
      phone.add(Date.now() - DAY);
      await open({ showPhonePhotos: true });
      await start('Italy');
      await tapAnd('Filter, showing everything', 'Italy, Since…');
      expect(page()).toContain('Nothing from Italy yet');
      await act(() => jest.advanceTimersByTimeAsync(HOUR));
      phone.add(Date.now(), { lat: undefined, lng: undefined });
      await look();
      expect(page()).toContain('No places in Italy yet\n1 photo has no location.');
      phone.add(Date.now(), ROME);
      await look();
      expect(page()).not.toContain('No places in Italy yet');
      tap('Phone photos');
      expect(page()).toContain('Phone photos are hidden');
      tap('Show');
      expect(dots()).toBe(1);
    });

    test('a trip from the past offers to add its days', async () => {
      await open({});
      const from = new Date(lastYear, 6, 10).getTime();
      phone.add(from + 5 * HOUR, ROME);
      await look();
      await act(async () => { await (require('../src/data/trips') as typeof import('../src/data/trips')).saveTrip({ name: 'Old', from, until: from + 2 * DAY }); });
      await wait();
      tap('Memories', 'Trips', 'Old10 to 11 July…');
      expect(page()).toContain('Some days are not here yet');
      await tapAnd('Add them');
      expect(page()).toContain('1 photo or video');
      expect(page()).not.toContain('Some days are not here yet');
      map.flights = [];
      await tapAnd('See on the globe');
      expect(dots()).toBe(1);
    });
  });

  describe('memories, profile and settings', () => {
    const LVIV = { lat: 49.84, lng: 24.03, town: 'Lviv' };
    const ROME = { lat: 41.9, lng: 12.49, town: 'Rome' };
    const OSLO = { lat: 59.91, lng: 10.75, town: 'Oslo' };
    let next = 5000;
    /** Memories whose photos are gone from the phone. The name of a preview says which one it is. */
    const keep = async (amount: number, { lat, lng, town }: typeof LVIV, taken: (i: number) => number | null, video = false) => {
      const db = await database();
      for (let i = 0; i < amount; i++) {
        const id = next++;
        await db.runAsync("INSERT INTO items (id, video, width, height, seconds, taken_at, lat, lng, town_id, town, unreadable, is_new) VALUES (?, ?, 1, 1, ?, ?, ?, ?, ?, ?, 0, 0)", id, Number(video), video ? 20 : 0, taken(i), lat, lng, town, town);
        await db.runAsync('INSERT INTO kept (item_id, kept_at, preview) VALUES (?, 1, ?)', id, `${town}-${id}.jpg`);
      }
      await act(() => refreshLibrary());
    };
    const day = (year: number, month: number, date = 10) => new Date(year, month, date, 12).getTime();
    const pictures = () => app.root.findAll(item => (item.type as unknown) === 'Image' || (item.type as unknown) === 'RCTImageView').map(item => item.props.source?.uri as string | undefined).filter(uri => uri?.startsWith('file:///previews'));

    test('by place and by month, and both open', async () => {
      await open({});
      tap('Memories');
      expect(titles()).toEqual(expect.arrayContaining(['Memories', 'Nothing kept yet']));
      tap('Go to the globe');
      await keep(2, LVIV, i => day(2025, 4 + i));
      await keep(1, ROME, () => day(2024, 3));
      await keep(1, ROME, () => null);
      tap('Memories');
      expect(page()).toContain('4 kept in 2 places');
      button('Lviv2 kept, May to June 2025');
      button('Rome2 kept, April 2024');
      expect(pictures()[0]).toContain('/Lviv-');
      tap('Dates');
      const months = ['June 2025', 'May 2025', 'April 2024', 'No date'];
      expect(titles().filter(title => months.includes(title))).toEqual(months);
      expect(pictures()).toHaveLength(4);
      tap('Photo, Lviv, 10 June 2025…');
      expect(titles().pop()).toBe('Lviv');
      tap('Back', 'Places', 'Rome2 kept, April 2024');
      expect(page()).toContain('2 photos and videos, 2 kept');
    });

    test('nothing of a hidden area shows, not even as a number, a month or a cover', async () => {
      await keep(2, LVIV, i => day(2025, 4 + i));
      await keep(3, OSLO, i => day(2026, i));
      await open({});
      tap('Memories');
      expect(page()).toContain('5 kept in 2 places');
      await act(() => saveArea({ name: 'Cabin', lat: OSLO.lat, lng: OSLO.lng, meters: 1000 }));
      await wait();
      const look = () => {
        expect(page()).toContain('2 kept in 1 place');
        expect(page()).not.toMatch(/Oslo|2026|5 kept|3 kept/);
        expect(pictures().length).toBeGreaterThan(0);
        expect(pictures().filter(uri => uri!.includes('Oslo'))).toEqual([]);
      };
      look();
      tap('Dates');
      look();
      tap('Profile');
      expect(page()).toContain('2 of 500');
      expect(page()).not.toContain('5 of 500');
      // Only hidden ones left: the same as nothing kept.
      await (await database()).execAsync("DELETE FROM kept WHERE preview LIKE 'Lviv%'; DELETE FROM items WHERE town = 'Lviv'");
      await act(() => refreshLibrary());
      tap('Memories');
      expect(titles()).toContain('Nothing kept yet');
    });

    test('500 photos and 50 videos: only what is near the screen is drawn', async () => {
      await keep(500, LVIV, i => day(2025, 11) - i * 2 * DAY);
      await keep(50, ROME, i => day(2025, 11) - i * 9 * DAY, true);
      await (await database()).execAsync("UPDATE items SET town_id = 'town' || (id % 200), town = 'Town ' || (id % 200) WHERE id >= 5000");
      await open({});
      await act(() => refreshLibrary());
      tap('Memories');
      expect(page()).toContain('550 kept in 200 places');
      expect(pictures().length).toBeLessThan(60);
      tap('Dates');
      expect(titles()).toContain('December 2025');
      expect(pictures().length).toBeLessThan(100);
      tap('Profile');
      expect(page()).toContain('500 of 500');
      expect(page()).toContain('50 of 50');
    });

    test('the globe view is chosen in Profile, for every map, and stays after a restart', async () => {
      const styles = () => app.root.findAll(item => (item.type as unknown) === 'MapView').map(item => item.props.styleURL);
      const checked = () => ['Dark', 'Night', 'Color'].filter(name => button(name).props.accessibilityState.checked);
      phone.add(Date.now(), { lat: undefined, lng: undefined });
      await open({ look: 'dark' });
      expect(styles()).toEqual(['mapbox://styles/mapbox/dark-v11']);
      tap('Profile');
      expect(checked()).toEqual(['Dark']);
      tap('Night');
      expect(checked()).toEqual(['Night']);
      expect(styles()).toEqual(['mapbox://styles/mapbox/navigation-night-v1']);
      tap('Color', 'Globe');
      act(() => app.unmount());
      act(() => { app = renderer.create(<App />); });
      await wait();
      expect(styles()).toEqual(['mapbox://styles/mapbox/outdoors-v12']);
      tap('Unplaced, 1 photo has no location', 'Photo, …', 'Place on the map');
      expect(new Set(styles())).toEqual(new Set(['mapbox://styles/mapbox/outdoors-v12']));
      act(() => saveSettings({ look: 'dark' }));
    });

    test('when photos join and split is chosen in Profile, and stays after a restart', async () => {
      const distances = () => sources().map(item => item.props.clusterRadius);
      phone.add(Date.now());
      await open({ grouping: 'late', splitting: 'early' });
      expect(distances()).toEqual([28, 18]);
      tap('Profile', 'Join when zooming out: Early');
      expect(distances()).toEqual([56, 18]);
      tap('Split when zooming in: Late');
      expect(distances()).toEqual([56, 40]);
      // Coming closer never joins groups again.
      tap('Join when zooming out: Latest');
      expect(distances()).toEqual([18, 36]);
      tap('Split when zooming in: Earliest', 'Globe');
      act(() => app.unmount());
      act(() => { app = renderer.create(<App />); });
      await wait();
      expect(distances()).toEqual([18, 10]);
      expect(sources().map(item => item.props.shape.features.length)).toEqual([1, 1]);
      act(() => saveSettings({ grouping: 'late', splitting: 'early' }));
    });

    test('the switch in Settings and the button on the globe are one setting', async () => {
      phone.add(Date.now());
      await open({});
      const control = () => app.root.find(item => item.props.accessibilityLabel === 'Show phone photos' && typeof item.props.onValueChange === 'function');
      const pill = () => button('Phone photos').props.accessibilityState.checked;
      tap('Profile', 'Settings');
      expect([control().props.value, pill(), dots()]).toEqual([true, true, 1]);
      act(() => control().props.onValueChange(false));
      expect([control().props.value, pill(), dots()]).toEqual([false, false, 0]);
      tap('Phone photos');
      expect([control().props.value, pill(), dots()]).toEqual([true, true, 1]);
    });

    test('photo access shows the real state, also after the user changed it in the phone settings', async () => {
      const settings = (Linking.openSettings as jest.Mock).mockClear();
      const comesBack = (AppState.addEventListener as jest.Mock).mockClear();
      phone.select(phone.add(Date.now()));
      await open({});
      const back = async () => {
        act(() => comesBack.mock.calls.filter(([event]) => event === 'change').forEach(([, listener]) => listener('active')));
        await wait();
      };
      tap('Profile', 'Settings', 'Photo access, All photos');
      await wait();
      expect(settings).toHaveBeenCalledTimes(1);
      expect(() => button('Select more photos')).toThrow();

      phone.access = 'limited';
      await back();
      button('Photo access, Selected photos');
      phone.asked = [];
      tap('Select more photos');
      await wait();
      expect(phone.asked).toContain('choose');

      phone.access = 'none';
      await back();
      expect(page()).toContain('Photo access is off, so the globe shows only the memories you kept.');
      ask.mockClear();
      tap('Photo access, Off');
      await wait();
      expect(ask).toHaveBeenCalled();
      button('Photo access, All photos');
    });

    test('clearing temporary pictures never removes the copies of kept memories', async () => {
      phone.previews.clear();
      const id = phone.add(Date.now());
      await open({});
      const { keepAll } = require('../src/data/keeping') as typeof import('../src/data/keeping');
      const [{ id: item }] = await (await database()).getAllAsync<{ id: number }>('SELECT id FROM items WHERE phone_id = ?', id);
      await act(async () => { await keepAll([item]); });
      const saved = [...phone.previews];
      expect(saved).toHaveLength(1);
      // A few pictures are not worth a row.
      phone.pictures = new Map([['one', 5_000_000]]);
      tap('Profile', 'Settings');
      await wait();
      expect(page()).not.toContain('Storage');
      tap('Back');
      phone.pictures = new Map([['one', 80_000_000], ['two', 40_000_000]]);
      tap('Settings');
      await wait();
      tap('Clear temporary pictures, 120 MB');
      await wait();
      expect(page()).toContain('Cleared');
      expect(phone.pictures.size).toBe(0);
      expect([...phone.previews]).toEqual(saved);
      tap('Memories');
      expect(page()).toContain('1 kept in 1 place');
    });

    test('Help says that Keep is not a backup, and Credits name what the licenses ask for', async () => {
      await open({});
      tap('Profile', 'Help and support');
      expect(page()).toContain('videos are uploaded in up to 1080p.');
      expect(page()).toContain('Afterglobe is not a backup.');
      expect(page()).not.toContain('@');
      tap('Back', 'Settings', 'Credits');
      for (const name of ['GeoNames', 'Solar System Scope', 'NASA', 'Mapbox', 'OpenStreetMap', 'SIL Open Font License', 'CC BY 4.0', 'Sergei Gussev']) expect(page()).toContain(name);
    });
  });

  test('the test options are hidden behind the version, and hide the real photos', async () => {
    phone.add(Date.now());
    await open({ testOptions: false });
    tap('Profile', 'Settings');
    const version = app.root.find(item => typeof item.props.onPress === 'function' && item.props.accessible === false && words(item).startsWith('Version'));
    for (let i = 0; i < 7; i++) act(() => version.props.onPress());
    expect(getSettings().testOptions).toBe(true);
    act(() => saveSettings({ testDots: true, testMemories: true }));
    expect(dots()).toBe(20_500);
    act(() => saveSettings({ testDots: false, testMemories: false }));
    expect(dots()).toBe(1);
  });
});

describe('a phone on its side', () => {
  const turn = (shape: typeof LYING) => act(() => screen.turn(shape));
  afterEach(() => turn(UPRIGHT));
  const styleOf = (item: ReactTestInstance) => StyleSheet.flatten(item.props.style);
  const lists = () => app.root.findAllByType(FlatList);
  const tabBar = () => app.root.findAll(item => (item.type as unknown) === 'View' && item.props.accessibilityRole === 'tablist').map(styleOf).find(({ backgroundColor }) => backgroundColor === colors.tabBar)!;
  /** Where the list was told to go. */
  const follow = (list: ReactTestInstance) => jest.spyOn(list.instance, 'scrollToOffset');
  const see = (list: ReactTestInstance, row: number) => act(() => list.props.onViewableItemsChanged({ viewableItems: [{ item: list.props.data[row] }] }));

  test('the tab bar stands at the left, and everything in a tab is next to it', async () => {
    await open({ examplePhotos: true });
    expect(tabBar()).toMatchObject({ flexDirection: 'row' });
    turn(LYING);
    const { width, flexDirection } = tabBar();
    expect(flexDirection).toBeUndefined();
    const logo = app.root.find(item => (item.type as unknown) === 'MapView').props.logoPosition;
    // The map of an iPhone adds the room for the camera by itself.
    expect(logo.left + LYING.insets.left).toBeGreaterThan(LYING.insets.left + (width as number));
    tap('Memories');
    const { paddingLeft, paddingRight } = StyleSheet.flatten(lists()[0].props.renderItem({ item: [], index: 0 }).props.style);
    expect(paddingLeft).toBeGreaterThan(LYING.insets.left + (width as number));
    expect(paddingRight).toBeGreaterThan(LYING.insets.right);
  });

  test('the globe keeps its place, and only its middle moves', async () => {
    await open({ examplePhotos: true });
    const [flights, asked] = [map.flights.length, map.asked];
    turn(LYING);
    const turns = map.flights.slice(flights) as { padding?: { paddingLeft: number }; centerCoordinate?: number[]; zoomLevel?: number }[];
    expect(turns).toHaveLength(1);
    expect(turns[0].padding!.paddingLeft).toBeGreaterThan(LYING.insets.left);
    expect(turns[0].centerCoordinate ?? asked).toEqual(asked);
    expect(turns[0].zoomLevel).toBeUndefined();
  });

  test('the photo on the screen stays', async () => {
    await open({ examplePhotos: true });
    tap('Memories', 'Lisbon8 kept, May to June 2025', 'Photo, Lisbon, …');
    const pages = lists().pop()!;
    act(() => pages.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: UPRIGHT.frame.width * 3, y: 0 } } }));
    const to = follow(pages);
    turn(LYING);
    expect(to).toHaveBeenLastCalledWith({ offset: LYING.frame.width * 3, animated: false });
    turn(UPRIGHT);
    expect(to).toHaveBeenLastCalledWith({ offset: UPRIGHT.frame.width * 3, animated: false });
  });

  test('a list of photos has more next to each other, and stays at the same one', async () => {
    await open({ testDots: true, testMemories: true });
    tap('Memories', 'Dates');
    const list = lists().pop()!;
    const first = (row: { items?: { id: number }[] }) => row.items?.[0].id;
    const before = list.props.data.length;
    const row = 40;
    const id = first(list.props.data[row]) ?? first(list.props.data[row + 1]);
    see(list, first(list.props.data[row]) ? row : row + 1);
    const to = follow(list);
    turn(LYING);
    expect(list.props.data.length).toBeLessThan(before);
    const index = list.props.data.findIndex((other: { items?: { id: number }[] }) => other.items?.some(item => item.id === id));
    expect(to).toHaveBeenLastCalledWith({ offset: list.props.getItemLayout(null, index).offset, animated: false });
    expect(index).toBeLessThan(row);
  });

  test('places are in pairs, and none is missing', async () => {
    await open({ testMemories: true });
    tap('Memories');
    const all = lists().pop()!.props.data.flat();
    turn(LYING);
    const { data } = lists().pop()!.props;
    expect(data).toHaveLength(Math.ceil(all.length / 2));
    expect(data.flat()).toEqual(all);
  });

  test('a list that was not scrolled stays at its start', async () => {
    await open({ testMemories: true });
    tap('Memories');
    const list = lists().pop()!;
    see(list, 0);
    const to = follow(list);
    turn(LYING);
    expect(to).toHaveBeenLastCalledWith({ offset: 0, animated: false });
  });

  test('turning while placing a photo keeps the map and the chosen place', async () => {
    phone.add(Date.now(), { lat: undefined, lng: undefined });
    await open({});
    tap('Unplaced, …', 'Photo, …', 'Place on the map');
    await dragTo(48.86, 2.35);
    const mapBefore = app.root.findAll(item => (item.type as unknown) === 'MapView').pop();
    turn(LYING);
    expect(app.root.findAll(item => (item.type as unknown) === 'MapView').pop()).toBe(mapBefore);
    expect(titles()).toContain('Paris');
    // The search is in the row of the X, above the photo in the middle of the map.
    const search = app.root.find(item => (item.type as unknown) === 'TextInput');
    let bar: ReactTestInstance = search;
    while (styleOf(bar)?.position !== 'absolute') bar = bar.parent!;
    const { top, left, maxWidth } = styleOf(bar) as { top: number; left: number; maxWidth: number };
    expect(top + TOUCH).toBeLessThan(LYING.frame.height / 2 - 80);
    expect(left).toBeGreaterThan(LYING.insets.left + TOUCH);
    // The map is wider than the words next to it.
    expect(left + maxWidth).toBeLessThan(LYING.frame.width / 2);
    tap('Place here');
  });

  test('the globe has a shade behind the title only when the phone is upright', async () => {
    await open({ examplePhotos: true });
    const shades = () => app.root.findAllByType(Fade).length;
    const upright = shades();
    turn(LYING);
    // Also the shade behind the tab bar goes away.
    expect(shades()).toBe(upright - 2);
    turn(UPRIGHT);
    expect(shades()).toBe(upright);
  });

  test('the first launch works, and turning keeps the answers', async () => {
    await open({ firstLaunchDone: false });
    turn(LYING);
    tap('Get started', 'Continue', 'A beach', 'Continue', 'My family');
    turn(UPRIGHT);
    tap('Continue', 'Continue', 'I can’t remember');
    turn(LYING);
    tap('Continue', 'Example photo 1', 'Keep this one', 'Continue', 'Last year', 'Continue', 'Continue');
    await wait();
    expect(getSettings()).toMatchObject({ firstLaunchDone: true, answers: { miss: 'beach', who: 'family', keep: 0, older: 'year' } });
  });
});

describe('the account', () => {
  const server: Record<'signInWithOtp' | 'verifyOtp' | 'signOut' | 'getSession', jest.Mock> = require('@supabase/supabase-js').auth;
  const { lists } = require('@supabase/supabase-js');
  const { photoStatus } = require('../src/data/photos') as typeof import('../src/data/photos');
  const field = (name: string) => app.root.findAll(item => typeof item.props.onChangeText === 'function' && item.props.accessibilityLabel === name).pop()!;
  const type = async (name: string, typed: string) => {
    act(() => { field(name).props.onChangeText(typed); });
    await act(() => jest.advanceTimersByTimeAsync(100));
  };
  const press = async (name: string) => {
    act(() => { button(name).props.onPress(); });
    await act(() => jest.advanceTimersByTimeAsync(1000));
  };
  // Each test has its own address, because the app does not send two codes to one address within a minute.
  beforeEach(() => { server.signInWithOtp.mockClear(); });

  test('a new user creates it after the onboarding, and then gives photo access', async () => {
    await open({ account: null, firstLaunchDone: false });
    tap('Get started', 'Skip');
    expect(titles().pop()).toBe('Create an account');
    expect(button('Send code').props.disabled).toBe(true);
    await type('Email', ' New@Example.com ');
    await press('Send code');
    expect(server.signInWithOtp).toHaveBeenCalledWith({ email: 'new@example.com', options: { shouldCreateUser: true } });
    expect(titles().pop()).toBe('Check your email');
    expect(page()).toContain('We sent a 6-digit code to\nnew@example.com');
    // The sixth digit is enough.
    await type('6-digit code', '482 913');
    expect(titles().pop()).toBe('Put your photos on the globe');
    expect(getSettings().account).toEqual({ id: 'u1', email: 'new@example.com' });
    // Nothing leads back to the login.
    expect(() => button('Back')).toThrow();
    tap('Continue');
    await wait();
    expect(titles()[0]).toBe('Afterglobe');
  });

  test('the last step of the onboarding leads to it', async () => {
    await open({ account: null, firstLaunchDone: false, firstLaunch: [{ name: 'Welcome' }, { name: 'Onboarding', params: { step: 8 } }] });
    tap('Last year', 'Create account');
    expect(titles().pop()).toBe('Create an account');
  });

  test('Log in skips the onboarding, and does not make an account for an unknown address', async () => {
    await open({ account: null, firstLaunchDone: false });
    tap('Log in');
    expect(titles().pop()).toBe('Log in');
    await type('Email', 'olena');
    await press('Send code');
    expect(page()).toContain('Check the email address.');
    expect(server.signInWithOtp).not.toHaveBeenCalled();
    await type('Email', 'nobody@example.com');
    await press('Send code');
    expect(page()).toContain('There is no account with this email.');
    // What the user typed stays.
    await press('New here? Create an account');
    expect(titles().pop()).toBe('Create an account');
    expect(field('Email').props.value).toBe('nobody@example.com');
    await press('Already have an account? Log in');
    await type('Email', 'known@example.com');
    await press('Send code');
    await type('6-digit code', '482913');
    expect(titles().pop()).toBe('Put your photos on the globe');
  });

  test('a wrong code, and a new one after a minute', async () => {
    await open({ account: null, firstLaunchDone: false });
    tap('Log in');
    await type('Email', 'wrong@example.com');
    await press('Send code');
    await type('6-digit code', '111111');
    expect(page()).toContain('This code is wrong or too old.');
    expect(field('6-digit code').props.value).toBe('');
    expect(() => button('Send a new code')).toThrow();
    // Going back and coming again does not send a second email.
    await press('Back');
    await press('Send code');
    expect(titles().pop()).toBe('Check your email');
    expect(server.signInWithOtp).toHaveBeenCalledTimes(1);
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    await press('Send a new code');
    expect(server.signInWithOtp).toHaveBeenCalledTimes(2);
    expect(page()).toContain('We sent a new code.');
    expect(page()).toContain('Send a new code in 0:5');
  });

  test('without internet the user can try again with the same code', async () => {
    await open({ account: null, firstLaunchDone: false });
    tap('Log in');
    await type('Email', 'offline@example.com');
    server.signInWithOtp.mockResolvedValueOnce({ data: null, error: { status: 0 } });
    await press('Send code');
    expect(page()).toContain('There is no connection.');
    await press('Send code');
    server.verifyOtp.mockResolvedValueOnce({ data: null, error: { status: 0 } });
    await type('6-digit code', '482913');
    expect(page()).toContain('There is no connection.');
    expect(field('6-digit code').props.value).toBe('482913');
    await press('Confirm');
    expect(titles().pop()).toBe('Put your photos on the globe');
  });

  test('an unknown mistake is not called a missing connection', async () => {
    await open({ account: null, firstLaunchDone: false });
    tap('Log in');
    await type('Email', 'mistake@example.com');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    server.signInWithOtp.mockResolvedValueOnce({ data: null, error: { message: 'Property does not exist' } });
    await press('Send code');
    expect(page()).toContain('Something went wrong.');
    warn.mockRestore();
  });

  test('the phone closes the app while the user looks for the code', async () => {
    await open({ account: null, firstLaunchDone: false });
    tap('Log in');
    await type('Email', 'closed@example.com');
    await press('Send code');
    const { firstLaunch } = getSettings();
    act(() => app.unmount());
    await open({ account: null, firstLaunchDone: false, firstLaunch });
    expect(titles().pop()).toBe('Check your email');
    await type('6-digit code', '482913');
    expect(titles().pop()).toBe('Put your photos on the globe');
  });

  test('someone who used the app before there were accounts logs in once, and goes to the globe', async () => {
    await open({ account: null });
    expect(titles().pop()).toBe('Log in');
    expect(() => button('Back')).toThrow();
    await press('New here? Create an account');
    await type('Email', 'before@example.com');
    await press('Send code');
    await type('6-digit code', '482913');
    await wait();
    expect(titles()[0]).toBe('Afterglobe');
    expect(getSettings()).toMatchObject({ firstLaunchDone: true, firstLaunch: [] });
    tap('Profile', 'Settings');
    expect(page()).toContain('before@example.com');
  });

  test('logging out asks first, and the photos of the phone are there again after logging in', async () => {
    await open({});
    const before = dots();
    tap('Profile', 'Settings', 'Log out');
    expect(page()).toContain('Log out?');
    tap('Stay logged in');
    expect(getSettings().account).not.toBeNull();
    expect(server.signOut).not.toHaveBeenCalled();
    tap('Log out');
    // Without internet it works too.
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    let answer = (_: object) => {};
    server.signOut.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
    await press('Log out');
    expect(server.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(titles()).toEqual(['Log in']);
    expect(page()).not.toContain('olena@example.com');
    expect(() => button('Back')).toThrow();
    // A new login waits until the old one has ended, or it would end too.
    await type('Email', 'again@example.com');
    await press('Send code');
    server.verifyOtp.mockClear();
    await type('6-digit code', '482913');
    expect(server.verifyOtp).not.toHaveBeenCalled();
    answer({ error: { status: 0 } });
    await wait();
    warn.mockRestore();
    expect(titles()[0]).toBe('Afterglobe');
    expect(getSettings().account?.email).toBe('again@example.com');
    expect(dots()).toBe(before);
  });

  test('logging out warns when something would be lost', async () => {
    await open({});
    const sql = async (order: string) => (await require('../src/data/database').database()).execAsync(order);
    const { keepAll } = require('../src/data/keeping') as typeof import('../src/data/keeping');
    const { id } = await (await require('../src/data/database').database()).getFirstAsync('SELECT id FROM items WHERE phone_id IS NOT NULL AND lat IS NOT NULL');
    await act(async () => { await keepAll([id]); });
    await wait();
    // The account refuses it until the user does something.
    await sql("UPDATE kept SET uploaded_at = NULL, problem = 'full' WHERE item_id = (SELECT max(item_id) FROM kept)");
    tap('Profile', 'Settings', 'Log out');
    await wait();
    expect(page()).toContain('1 memory is not uploaded');
    expect(page()).toContain('If you log out now, you lose it from your globe.');
    expect(() => button('Log out anyway')).not.toThrow();
    // It is uploaded while the user reads.
    await sql('UPDATE kept SET problem = NULL');
    act(() => photoStatus.set({ version: photoStatus.get().version + 1 }));
    await wait();
    expect(page()).toContain('Log out?');
    expect(() => button('Log out anyway')).toThrow();
    tap('Stay logged in');
    // With hidden areas there is no number.
    await act(() => saveArea({ name: 'Far', lat: 1, lng: 1, meters: 200 }));
    await wait();
    await sql("UPDATE kept SET uploaded_at = NULL, problem = 'full' WHERE item_id = (SELECT max(item_id) FROM kept)");
    tap('Log out');
    await wait();
    expect(page()).toContain('Some memories are not uploaded');
    await sql('UPDATE kept SET problem = NULL');
    await act(() => sql('DELETE FROM hidden_areas'));
    await wait();
  });

  test('when the app is closed while logging out, it goes on the next time', async () => {
    const rows = async () => (await require('../src/data/database').database()).getFirstAsync('SELECT (SELECT count(*) FROM kept) + (SELECT count(*) FROM trips) AS n');
    await open({});
    await act(async () => { await (require('../src/data/trips') as typeof import('../src/data/trips')).saveTrip({ name: 'Italy', from: 1000, until: 2000 }); });
    expect((await rows()).n).toBeGreaterThan(1);
    act(() => app.unmount());
    await open({ account: null, accountRead: null, leaving: true });
    expect(await rows()).toEqual({ n: 0 });
    expect(getSettings()).toMatchObject({ leaving: false, uploadedTo: null });
  });

  test('after logging in, nothing shows until the account has answered', async () => {
    await open({});
    const before = dots();
    expect(before).toBeGreaterThan(0);
    act(() => app.unmount());
    lists.answer = async () => ({ data: null, error: { message: 'busy' }, status: 500 });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await open({ accountRead: null });
    expect(page()).toContain('Looking in your account');
    expect(sources()).toHaveLength(0);
    delete lists.answer;
    // It asks again by itself.
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    await wait();
    warn.mockRestore();
    expect(page()).not.toContain('Looking in your account');
    expect(dots()).toBe(before);
  });

  test('deleting it asks first, and starts the app from the beginning', async () => {
    const { invoke }: { invoke: jest.Mock } = require('@supabase/supabase-js').functions;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await open({});
    const before = dots();
    tap('Profile', 'Settings', 'Delete account');
    tap('Keep my account');
    // Uploads call the server too.
    expect(invoke).not.toHaveBeenCalledWith('delete-account', expect.anything());
    tap('Delete account');
    invoke.mockResolvedValueOnce({ data: null, error: { name: 'FunctionsFetchError' } });
    await press('Delete account');
    expect(page()).toContain('There is no connection.');
    expect(getSettings().account).not.toBeNull();
    let answer = (_: object) => {};
    invoke.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
    await press('Delete account');
    // Nothing else can be tapped while it is deleted.
    expect(button('Deleting…').props.disabled).toBe(true);
    await press('Close');
    expect(page()).toContain('Delete your account?');
    answer({ data: { deleted: true }, error: null });
    await wait();
    expect(invoke).toHaveBeenCalledWith('delete-account', expect.objectContaining({ region: 'eu-west-1' }));
    expect(titles()).toEqual(['See your photos where you took them']);
    expect(getSettings()).toMatchObject({ account: null, firstLaunchDone: false });
    // The memories are still on the phone for a new account.
    tap('Log in');
    await type('Email', 'fresh@example.com');
    await press('Send code');
    await type('6-digit code', '482913');
    tap('Continue');
    await wait();
    expect(dots()).toBe(before);
    warn.mockRestore();
  });

  test('an account that was deleted on another phone leads to the login', async () => {
    const { invoke }: { invoke: jest.Mock } = require('@supabase/supabase-js').functions;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await open({});
    tap('Profile', 'Settings', 'Delete account');
    invoke.mockResolvedValueOnce({ data: null, error: { name: 'FunctionsHttpError', context: { status: 401 } } });
    server.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    await press('Delete account');
    expect(titles()).toEqual(['Log in']);
    warn.mockRestore();
  });

  test('the user stays logged in, also without internet, until the login has ended', async () => {
    server.getSession.mockResolvedValueOnce({ data: { session: null }, error: { status: 0 } });
    await open({});
    expect(titles()[0]).toBe('Afterglobe');
    act(() => app.unmount());
    server.getSession.mockRejectedValueOnce(new Error('The safe storage is locked'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await open({});
    expect(titles()[0]).toBe('Afterglobe');
    warn.mockRestore();
    act(() => app.unmount());
    server.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    await open({});
    expect(titles().pop()).toBe('Log in');
  });
});
