import type { LibraryItem } from '../modules/photo-index';
import * as sqlite from '../testing/sqlite';
import { TestPhone } from '../testing/phone';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.now();
const NOWHERE = { lat: undefined, lng: undefined };
const LVIV = { lat: 49.84, lng: 24.03 };

let phone: TestPhone;
let app: ReturnType<typeof openApp>;

/** Starts the app again. Only the phone and the database stay, as after closing it fully. */
function openApp() {
  jest.resetModules();
  jest.doMock('expo-sqlite', () => sqlite);
  jest.doMock('expo-media-library', () => ({ getPermissionsAsync: phone.permission }));
  jest.doMock('../modules/photo-index', () => ({ __esModule: true, default: phone.module }));
  jest.doMock('../src/data/settings', () => ({ useSettings: () => ({}) }));
  return {
    ...(require('../src/data/photos') as typeof import('../src/data/photos')),
    ...(require('../src/data/keeping') as typeof import('../src/data/keeping')),
    ...(require('../src/data/placing') as typeof import('../src/data/placing')),
    ...(require('../src/data/database') as typeof import('../src/data/database')),
    ...(require('../src/data/library') as typeof import('../src/data/library')),
    ...(require('../src/data/trips') as typeof import('../src/data/trips')),
  };
}
async function take(takenAt: number, facts: Partial<LibraryItem> = {}) {
  const name = phone.add(takenAt, facts);
  await app.checkPhotos();
  const { id } = (await (await app.database()).getFirstAsync<{ id: number }>('SELECT id FROM items WHERE phone_id = ?', name))!;
  return { name, id };
}
const start = async (name: string, from: number, until: number | null = null) => (await app.saveTrip({ name, from, until })).id!;
/** The ids in each trip, from new to old. */
const inTrips = async () => Object.fromEntries((await app.readLibrary()).trips.map(({ name, items }) => [name, items.map(({ id }) => id)]));

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  sqlite.deleteAll();
  phone = new TestPhone();
  phone.batchSize = 500;
  app = openApp();
});

test('the date decides, also for photos without a location and photos that the app finds later', async () => {
  const before = await take(NOW - 5 * DAY);
  await start('Italy', NOW - 4 * DAY, NOW - 2 * DAY);
  const first = await take(NOW - 4 * DAY);
  const inside = await take(NOW - 3 * DAY, NOWHERE);
  // The end is not included.
  const after = await take(NOW - 2 * DAY);
  expect(await inTrips()).toEqual({ Italy: [inside.id, first.id] });
  // On the globe they are like all others.
  expect((await app.readLibrary()).dots.map(({ id }) => id).sort()).toEqual([before.id, first.id, after.id].sort());
  app = openApp();
  expect(await inTrips()).toEqual({ Italy: [inside.id, first.id] });
});

test('while it is active, everything new joins it, kept or not', async () => {
  const id = await start('Italy', NOW - HOUR);
  const one = await take(NOW - 1000);
  const two = await take(NOW);
  await app.keepAll([one.id]);
  expect(await app.readLibrary()).toMatchObject({ trips: [{ id, until: null, kept: 1, items: [{ id: two.id }, { id: one.id }] }] });
  await app.endTrip(id);
  const later = await take(Date.now() + HOUR);
  expect(await inTrips()).toEqual({ Italy: [two.id, one.id] });
  expect((await app.readLibrary()).dots.map(item => item.id)).toContain(later.id);
});

test('trips never overlap, and starting one ends the active one', async () => {
  const italy = await start('Italy', NOW - 9 * DAY);
  const spain = await start('Spain', NOW - 5 * DAY);
  expect(await app.readLibrary()).toMatchObject({ trips: [{ id: spain, until: null }, { id: italy, until: NOW - 5 * DAY }] });
  // The active one can only end after it has started.
  expect(await app.saveTrip({ name: 'Peru', from: NOW - 6 * DAY, until: null })).toMatchObject({ clash: { id: spain } });
  expect(await app.saveTrip({ name: 'Peru', from: NOW - 12 * DAY, until: NOW - 8 * DAY })).toMatchObject({ clash: { id: italy } });
  // The older one can't be active again while the newer one exists.
  expect(await app.saveTrip({ id: italy, name: 'Italy', from: NOW - 9 * DAY, until: null })).toMatchObject({ clash: { id: spain } });
  expect((await app.readLibrary()).trips).toHaveLength(2);
  // A trip from the past does not end the active one.
  await start('Peru', NOW - 20 * DAY, NOW - 10 * DAY);
  expect((await app.readLibrary()).trips.map(({ name, until }) => [name, until === null])).toEqual([['Spain', true], ['Italy', false], ['Peru', false]]);
});

test('the choice of the user wins over the date, also after the days change', async () => {
  const trip = await start('Italy', NOW - 3 * DAY, NOW - DAY);
  const inside = await take(NOW - 2 * DAY);
  const outside = await take(NOW - 6 * DAY);
  const undated = await take(NOW - 6 * DAY, { takenAt: undefined, width: 12 });
  await app.setTrip([inside.id], null);
  await app.setTrip([outside.id, undated.id], trip);
  expect(await inTrips()).toEqual({ Italy: [outside.id, undated.id] });
  await app.saveTrip({ id: trip, name: 'Rome', from: NOW - 2.5 * DAY, until: NOW });
  expect(await inTrips()).toEqual({ Rome: [outside.id, undated.id] });
  app = openApp();
  await app.checkPhotos();
  expect(await inTrips()).toEqual({ Rome: [outside.id, undated.id] });
});

test('the choice stays when a photo was in the trash', async () => {
  const trip = await start('Italy', NOW - DAY);
  const { name, id } = await take(NOW - 5 * DAY);
  await app.setTrip([id], trip);
  phone.trash(name);
  await app.checkPhotos();
  expect(await inTrips()).toEqual({ Italy: [] });
  phone.restore(name);
  await app.checkPhotos();
  expect(await inTrips()).toEqual({ Italy: [id] });
});

test('deleting a trip deletes nothing else', async () => {
  const trip = await start('Italy', NOW - DAY);
  const kept = await take(NOW - HOUR);
  const other = await take(NOW - 5 * DAY);
  await app.keepAll([kept.id]);
  await app.setTrip([other.id], trip);
  await app.deleteTrip(trip);
  const { trips, dots, keptPhotos } = await app.readLibrary();
  expect(trips).toEqual([]);
  expect(dots.map(item => item.id).sort()).toEqual([kept.id, other.id].sort());
  expect(keptPhotos).toBe(1);
  // The next trip can get the same number in the database, and must not take these photos.
  await start('Spain', NOW + DAY, NOW + 2 * DAY);
  expect(await inTrips()).toEqual({ Spain: [] });
});

test('a kept memory stays in the trip when the original is gone, and a phone photo does not', async () => {
  await start('Italy', NOW - DAY);
  const kept = await take(NOW - HOUR);
  const other = await take(NOW - 2 * HOUR);
  await app.keepAll([kept.id]);
  phone.delete(kept.name);
  phone.delete(other.name);
  await app.checkPhotos();
  expect(await inTrips()).toEqual({ Italy: [kept.id] });
});

test('nothing from a hidden area is in a trip or its numbers', async () => {
  await start('Italy', NOW - DAY);
  const home = await take(NOW - HOUR);
  await app.keepAll([home.id]);
  await app.saveArea({ name: 'Home', ...LVIV, meters: 1000 });
  expect((await app.readLibrary()).trips).toMatchObject([{ items: [], kept: 0 }]);
});

test('without photo access a trip shows only its kept memories', async () => {
  await start('Italy', NOW - DAY);
  const kept = await take(NOW - HOUR);
  await take(NOW - 2 * HOUR);
  await app.keepAll([kept.id]);
  phone.access = 'none';
  await app.checkPhotos();
  expect(await inTrips()).toEqual({ Italy: [kept.id] });
});

test('the dates of a trip', () => {
  const now = new Date(2026, 11, 24, 12).getTime();
  const at = (year: number, month: number, day: number, hour = 0) => new Date(year, month, day, hour).getTime();
  const says = (from: number, until: number | null) => app.formatTrip({ from, until }, now);
  expect(says(at(2026, 11, 20, 9), null)).toBe('Since 20 December');
  expect(says(at(2025, 11, 20), null)).toBe('Since 20 December 2025');
  expect(says(at(2026, 4, 10), at(2026, 4, 19))).toBe('10 to 18 May');
  expect(says(at(2025, 4, 10, 15), at(2025, 4, 18, 9))).toBe('10 to 18 May 2025');
  expect(says(at(2025, 11, 28), at(2026, 0, 4))).toBe('28 December 2025 to 3 January 2026');
  expect(says(at(2026, 4, 10, 9), at(2026, 4, 10, 9))).toBe('10 May');
});

test('an update from the version without trips keeps everything', async () => {
  const old = await sqlite.openDatabaseAsync('afterglobe.db');
  for (const version of app.VERSIONS.slice(0, 2)) await old.execAsync(version);
  await old.execAsync(`
    INSERT INTO items (id, phone_id, video, taken_at, width, height, seconds, lat, lng, unreadable, is_new, my_lat, my_lng) VALUES (7, NULL, 0, ${NOW - DAY}, 1, 1, 0, 1, 2, 0, 0, 3, 4);
    INSERT INTO kept (item_id, kept_at, preview) VALUES (7, 1, 'seven.jpg');
    PRAGMA user_version = 2`);
  await start('Italy', NOW - 2 * DAY);
  expect(await app.readLibrary()).toMatchObject({ keptPhotos: 1, dots: [{ id: 7, lat: 3, lng: 4, byHand: true }], trips: [{ kept: 1, items: [{ id: 7 }] }] });
});
