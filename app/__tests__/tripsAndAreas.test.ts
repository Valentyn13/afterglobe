import type * as Uploads from '../src/data/uploads';
import { TestPhone } from '../testing/phone';
import { TestServer } from '../testing/server';

const mockPhone = new TestPhone();
const mockServer = new TestServer();
const mockSettings = { account: { id: 'u1' } as { id: string } | null, firstLaunchDone: true, autoUpload: true, uploadKeptUntil: 0, uploadedTo: null as string | null, accountRead: null as string | null, uploadOnMobile: false };
jest.mock('expo-sqlite', () => require('../testing/sqlite'));
jest.mock('expo-media-library', () => ({ getPermissionsAsync: () => mockPhone.permission() }));
jest.mock('../modules/photo-index', () => ({ __esModule: true, get default() { return mockPhone.module; } }));
jest.mock('../src/data/settings', () => ({ useSettings: () => mockSettings, getSettings: () => mockSettings, saveSettings: (change: object) => Object.assign(mockSettings, change) }));
jest.mock('../src/data/server', () => mockServer.module);
jest.mock('../src/data/account', () => ({ checkAccount: jest.fn() }));

const phone = mockPhone;
const server = mockServer;
const { exchange, notSaved, upload } = require('../src/data/uploads') as typeof Uploads;
const { forgetAccount, keepAll } = require('../src/data/keeping') as typeof import('../src/data/keeping');
const { removeArea, saveArea, setPlace } = require('../src/data/placing') as typeof import('../src/data/placing');
const { clashIn, deleteTrip, endTrip, saveTrip, setTrip } = require('../src/data/trips') as typeof import('../src/data/trips');
const { checkPhotos, photoStatus } = require('../src/data/photos') as typeof import('../src/data/photos');
const { readLibrary } = require('../src/data/library') as typeof import('../src/data/library');
const { database, VERSIONS } = require('../src/data/database') as typeof import('../src/data/database');
const { TestDatabase } = require('../testing/sqlite') as typeof import('../testing/sqlite');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const HOME = { name: 'Home', lat: 49.84, lng: 24.03, meters: 500 };
const SAVED = { waiting: 0, lost: 0, changes: false };
const rows = async <T>(sql: string) => (await database()).getAllAsync<T>(sql);
const ids = async () => (await rows<{ id: number }>('SELECT id FROM items ORDER BY taken_at')).map(({ id }) => id);
const trips = async () => (await readLibrary()).trips.map(({ name, from, until, items }) => [name, from - NOW, until && until - NOW, items.length]);
const tripId = async (name: string) => (await readLibrary()).trips.find(trip => trip.name === name)!.id;
const add = async (name: string, from: number, until: number | null = null) => (await saveTrip({ name, from: NOW + from, until: until && NOW + until })).id!;
const memories = () => [...server.memories.values()].sort((a, b) => String(a.taken_at).localeCompare(String(b.taken_at)));

/** Two phones with the same account. Everything that the app saves goes to a drawer while the other one is used. */
const TABLES = ['items', 'kept', 'trips', 'hidden_areas', 'library', 'periods', 'removed'];
type Drawer = Record<string, Record<string, string | number | null>[]>;
let other: { tables: Drawer; settings: object };
async function clear() {
  const db = await database();
  for (const table of ['kept', 'items', 'trips', 'hidden_areas', 'library', 'periods', 'removed']) await db.execAsync(`DELETE FROM ${table}`);
}
async function changePhone() {
  const tables: Drawer = {};
  for (const table of TABLES) tables[table] = await rows(`SELECT * FROM ${table}`);
  const before = { tables, settings: { uploadedTo: mockSettings.uploadedTo, accountRead: mockSettings.accountRead } };
  await clear();
  const db = await database();
  for (const [table, all] of Object.entries(other.tables)) {
    for (const row of all) await db.runAsync(`INSERT INTO ${table} (${Object.keys(row).map(name => `"${name}"`).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`, ...Object.values(row));
  }
  Object.assign(mockSettings, other.settings);
  other = before;
  photoStatus.set({ access: phone.access });
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'nextTick', 'setImmediate', 'queueMicrotask'], now: NOW });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  Object.assign(phone, { access: 'all', send: server.receive, receive: () => {} });
  phone.clear();
  phone.uploads.clear();
  phone.previews.clear();
  Object.assign(server, { memories: new Map(), trips: new Map(), hidden_areas: new Map(), refuse: new Map(), asked: [], online: true, loggedIn: true, deleted: false, room: 500 });
  Object.assign(mockSettings, { account: { id: 'u1' }, autoUpload: true, uploadKeptUntil: 0, uploadedTo: null, accountRead: null, uploadOnMobile: false });
  other = { tables: {}, settings: { uploadedTo: null, accountRead: null } };
  await clear();
});

test('trips and hidden areas are on the other phone too, with every change', async () => {
  const italy = await add('Italy', -9 * DAY, -5 * DAY);
  await add('Spain', -2 * DAY);
  await saveArea(HOME);
  // They are little, so they do not wait for Wi-Fi.
  await exchange('mobile');
  await changePhone();
  await exchange('mobile');
  expect(await trips()).toEqual([['Spain', -2 * DAY, null, 0], ['Italy', -9 * DAY, -5 * DAY, 0]]);
  expect((await readLibrary()).areas).toMatchObject([HOME]);
  // Nothing goes back.
  expect(server.asked.filter(name => name.startsWith('save'))).toHaveLength(3);

  // This phone changes one of each, and the other one follows.
  await endTrip(await tripId('Spain'));
  await saveTrip({ id: await tripId('Italy'), name: 'Rome', from: NOW - 8 * DAY, until: NOW - 5 * DAY });
  await saveArea({ ...HOME, id: (await readLibrary()).areas[0].id, meters: 1000 });
  await upload('mobile');
  await changePhone();
  await exchange('mobile');
  expect(await trips()).toEqual([['Spain', -2 * DAY, 0, 0], ['Rome', -8 * DAY, -5 * DAY, 0]]);
  expect((await readLibrary()).areas).toMatchObject([{ ...HOME, meters: 1000 }]);
  expect((await rows<{ id: number }>('SELECT id FROM trips WHERE name = \'Rome\''))[0].id).toBe(italy);

  await deleteTrip(italy);
  await removeArea((await readLibrary()).areas[0].id);
  await upload('mobile');
  expect([server.trips.size, server.hidden_areas.size]).toEqual([1, 0]);
  await changePhone();
  await exchange('mobile');
  expect(await trips()).toEqual([['Spain', -2 * DAY, 0, 0]]);
  expect((await readLibrary()).areas).toEqual([]);
  expect(await notSaved()).toEqual(SAVED);
});

test('a memory never shows before its hidden area', async () => {
  phone.add(NOW - DAY);
  phone.add(NOW - DAY + 5000, { lat: 38.72, lng: -9.14 });
  await checkPhotos();
  await keepAll(await ids());
  await saveArea(HOME);
  await exchange('wifi');
  await changePhone();
  phone.access = 'none';
  const seen: number[] = [];
  const stop = photoStatus.follow(() => { readLibrary().then(({ dots }) => seen.push(dots.filter(({ lat }) => lat === HOME.lat).length)); });
  server.refuse.set('areas', 'failed');
  await exchange('wifi');
  // Without the hidden areas, nothing comes.
  expect(await rows('SELECT * FROM kept')).toEqual([]);
  expect(mockSettings.accountRead).toBeNull();
  await exchange('wifi');
  stop();
  expect((await readLibrary()).dots).toHaveLength(1);
  expect(await rows('SELECT * FROM kept')).toHaveLength(2);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.every(n => n === 0)).toBe(true);
});

test('the trip that the user chose for a memory comes back', async () => {
  phone.add(NOW - 20 * DAY / 2);
  phone.add(NOW - 3 * DAY);
  phone.add(NOW - 3 * DAY + 5000);
  phone.add(NOW - 3 * DAY + 9000);
  await checkPhotos();
  const [early, out, stays, later] = await ids();
  const spain = await add('Spain', -4 * DAY, -DAY);
  await setTrip([early], spain);
  await setTrip([out], null);
  await keepAll([early, out, stays, later]);
  await exchange('wifi');
  // This one is changed after it was uploaded.
  const italy = await add('Italy', -30 * DAY, -20 * DAY);
  await setTrip([later], italy);
  await upload('wifi');
  const idOf = (name: string) => [...server.trips.values()].find(trip => trip.name === name)!.id;
  expect(memories().map(({ my_trip, no_trip }) => [my_trip, no_trip])).toEqual([[idOf('Spain'), false], [null, true], [null, false], [idOf('Italy'), false]]);
  await changePhone();
  phone.access = 'none';
  // Here the trips have other numbers.
  await add('Other', -99 * DAY, -98 * DAY);
  await exchange('wifi');
  expect((await trips()).map(([name, , , n]) => [name, n])).toEqual([['Spain', 2], ['Italy', 1], ['Other', 0]]);

  // Deleting a trip takes its memories out on both phones, and the date decides again.
  await deleteTrip(await tripId('Spain'));
  await upload('wifi');
  await changePhone();
  await exchange('wifi');
  expect(await rows('SELECT my_trip FROM items ORDER BY taken_at')).toEqual([{ my_trip: null }, { my_trip: 0 }, { my_trip: null }, { my_trip: italy }]);
  expect(await notSaved()).toEqual(SAVED);
});

test('when both phones start a trip without the internet, the newer one ends the other', async () => {
  await add('Italy', -5 * DAY);
  await changePhone();
  await add('Spain', -2 * DAY);
  await exchange('wifi');
  await changePhone();
  await exchange('wifi');
  const both = [['Spain', -2 * DAY, null, 0], ['Italy', -5 * DAY, -2 * DAY, 0]];
  expect(await trips()).toEqual(both);
  expect(await notSaved()).toEqual(SAVED);
  await changePhone();
  await exchange('wifi');
  expect(await trips()).toEqual(both);
  expect(server.trips.size).toBe(2);
});

test('two trips with the same days stay until the user changes one', async () => {
  phone.add(NOW - 6 * DAY);
  await add('Italy', -9 * DAY, -5 * DAY);
  await exchange('wifi');
  await changePhone();
  await add('Spain', -7 * DAY, -2 * DAY);
  await checkPhotos();
  await setTrip(await ids(), await tripId('Spain'));
  await keepAll(await ids());
  await exchange('wifi');
  await exchange('wifi');
  expect(clashIn((await readLibrary()).trips)?.map(({ name }) => name)).toEqual(['Spain', 'Italy']);
  expect(server.trips.size).toBe(1);
  // The memory is safe, and hears about its trip later.
  expect(memories()).toMatchObject([{ uploaded: true, my_trip: null }]);
  expect(await notSaved()).toEqual({ waiting: 0, lost: 0, changes: true });
  await saveTrip({ id: await tripId('Spain'), name: 'Spain', from: NOW - 5 * DAY, until: NOW - 2 * DAY });
  await upload('wifi');
  expect(clashIn((await readLibrary()).trips)).toBeUndefined();
  expect(server.trips.size).toBe(2);
  expect(memories()[0].my_trip).toBe([...server.trips.values()].find(({ name }) => name === 'Spain')!.id);
  expect(await notSaved()).toEqual(SAVED);
});

test('a trip can take the days of one that moved in the same round', async () => {
  const italy = await add('Italy', -9 * DAY, -5 * DAY);
  const spain = await add('Spain', -5 * DAY, -2 * DAY);
  await exchange('wifi');
  await saveTrip({ id: spain, name: 'Spain', from: NOW - 3 * DAY, until: NOW - 2 * DAY });
  await saveTrip({ id: italy, name: 'Italy', from: NOW - 9 * DAY, until: NOW - 3 * DAY });
  await upload('wifi');
  expect(await notSaved()).toEqual(SAVED);
});

test('what the user did here wins until the account knows it', async () => {
  const italy = await add('Italy', -9 * DAY, -5 * DAY);
  await saveArea(HOME);
  await exchange('wifi');
  const [inAccount] = [...server.trips.values()];
  server.trips.set(inAccount.id, { ...inAccount, name: 'There' });
  server.refuse.set('save', 'failed');
  await saveTrip({ id: italy, name: 'Here', from: NOW - 9 * DAY, until: NOW - 5 * DAY });
  await exchange('wifi');
  expect([...server.trips.values()][0].name).toBe('Here');
  // One that was removed here does not come back.
  await removeArea((await readLibrary()).areas[0].id);
  server.refuse.set('remove', 'failed');
  server.refuse.set('account', 'failed');
  await exchange('wifi');
  expect((await readLibrary()).areas).toEqual([]);
  await exchange('wifi');
  expect(server.hidden_areas.size).toBe(0);
});

test('when the account itself is gone, trips and hidden areas stay', async () => {
  await add('Italy', -9 * DAY);
  await saveArea(HOME);
  await exchange('wifi');
  server.deleted = true;
  await exchange('wifi');
  expect(await trips()).toHaveLength(1);
  expect((await readLibrary()).areas).toHaveLength(1);
  // They go to the next account.
  Object.assign(server, { deleted: false, trips: new Map(), hidden_areas: new Map() });
  mockSettings.account = { id: 'u2' };
  await exchange('wifi');
  expect([server.trips.size, server.hidden_areas.size]).toEqual([1, 1]);
  expect(await trips()).toHaveLength(1);
});

test('logging out takes everything from the account off the phone, and it comes back', async () => {
  phone.add(NOW - 3 * DAY);
  phone.add(NOW - 2 * DAY);
  phone.add(NOW - DAY);
  await checkPhotos();
  const [kept, gone, mine] = await ids();
  await add('Italy', -9 * DAY);
  await saveArea({ ...HOME, lat: 10, lng: 10 });
  await setPlace([kept], { lat: 48.85, lng: 2.35 });
  await setPlace([mine], { lat: 38.72, lng: -9.14 });
  await setTrip([kept], null);
  await keepAll([kept, gone]);
  await exchange('wifi');
  const [{ phone_id }] = await rows<{ phone_id: string }>(`SELECT phone_id FROM items WHERE id = ${gone}`);
  phone.delete(phone_id);
  await checkPhotos();
  const before = await readLibrary();
  expect(before.dots).toHaveLength(3);
  expect(await notSaved()).toEqual(SAVED);

  mockSettings.account = null;
  await forgetAccount();
  Object.assign(mockSettings, { uploadedTo: null, accountRead: null });
  for (const table of ['kept', 'trips', 'hidden_areas', 'removed']) expect(await rows(`SELECT * FROM ${table}`)).toEqual([]);
  expect([phone.previews.size, phone.uploads.size, phone.pictures.size]).toEqual([0, 0, 0]);
  // The photos on the phone are as before, also with a place that only this phone knows.
  expect(await rows('SELECT id, my_lat, my_trip FROM items ORDER BY taken_at')).toEqual([{ id: kept, my_lat: null, my_trip: null }, { id: mine, my_lat: 38.72, my_trip: null }]);
  expect([server.memories.size, server.trips.size, server.hidden_areas.size]).toEqual([2, 1, 1]);

  mockSettings.account = { id: 'u1' };
  await exchange('wifi');
  const after = await readLibrary();
  const facts = (library: typeof after) => library.dots.map(({ takenAt, lat, lng, memory, phoneId }) => ({ takenAt, lat, lng, memory, phoneId }));
  expect(facts(after)).toEqual(facts(before));
  expect(after.trips.map(({ name, items }) => [name, items.length])).toEqual([['Italy', 2]]);
  expect(after.areas).toHaveLength(1);
});

test('it says what would be lost by logging out', async () => {
  phone.add(NOW - 3 * DAY);
  phone.add(NOW - 2 * DAY);
  await checkPhotos();
  const all = await ids();
  await exchange('none');
  await keepAll(all);
  await upload('none');
  expect(await notSaved()).toEqual({ waiting: 2, lost: 0, changes: false });
  phone.clear();
  phone.add(NOW - 2 * DAY);
  await checkPhotos();
  expect((await notSaved()).lost).toBeGreaterThan(0);
  await exchange('wifi');
  expect(await notSaved()).toEqual(SAVED);
  await setPlace(all.slice(0, 1), { lat: 1, lng: 1 });
  expect(await notSaved()).toEqual({ waiting: 0, lost: 0, changes: true });
});

test('trips and hidden areas from before this update go to the account', async () => {
  const db = new TestDatabase();
  for (const version of VERSIONS.slice(0, 5)) await db.execAsync(version);
  await db.execAsync(`
    INSERT INTO trips (id, name, "from", asked_at) VALUES (1, 'Italy', 1, 1), (2, 'Spain', 5, 1);
    INSERT INTO hidden_areas (name, lat, lng, meters) VALUES ('Home', 1, 1, 500);
    INSERT INTO items (id, video, width, height, seconds, unreadable, is_new, my_trip) VALUES (1, 0, 1, 1, 0, 0, 0, 1), (2, 0, 1, 1, 0, 0, 0, 0);
    INSERT INTO kept (item_id, kept_at, preview, uploaded_at) VALUES (1, 1, 'a', 1), (2, 1, 'b', 1);
  `);
  await db.execAsync(VERSIONS[5]);
  const all = (await db.getAllAsync('SELECT account_id, saved, changes FROM trips UNION ALL SELECT account_id, saved, changes FROM hidden_areas')) as unknown as { account_id: string; saved: number; changes: number }[];
  expect(new Set(all.map(({ account_id }) => account_id)).size).toBe(3);
  all.forEach(row => expect(row).toEqual({ account_id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/), saved: 0, changes: 1 }));
  // The account has not heard which trip the user chose.
  expect(await db.getAllAsync('SELECT changes FROM kept')).toEqual([{ changes: 1 }, { changes: 0 }]);
  await db.execAsync('DELETE FROM kept; DELETE FROM trips');
  expect(await db.getAllAsync('SELECT what, count(*) AS n FROM removed GROUP BY what')).toEqual([{ what: 'memories', n: 2 }, { what: 'trips', n: 2 }]);
});
