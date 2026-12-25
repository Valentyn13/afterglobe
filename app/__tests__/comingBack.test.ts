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
const { exchange, upload, uploadStatus } = require('../src/data/uploads') as typeof Uploads;
const { keepAll, removeKept } = require('../src/data/keeping') as typeof import('../src/data/keeping');
const { setPlace } = require('../src/data/placing') as typeof import('../src/data/placing');
const { saveTrip, setTrip } = require('../src/data/trips') as typeof import('../src/data/trips');
const { checkPhotos } = require('../src/data/photos') as typeof import('../src/data/photos');
const { readLibrary } = require('../src/data/library') as typeof import('../src/data/library');
const { database } = require('../src/data/database') as typeof import('../src/data/database');

const START = Date.now() - 24 * 60 * 60 * 1000;
type Facts = Parameters<TestPhone['add']>[1];
const rows = async <T>(sql: string) => (await database()).getAllAsync<T>(sql);
const ids = async () => (await rows<{ id: number }>('SELECT id FROM items ORDER BY taken_at')).map(({ id }) => id);
/** Keeps these on the first phone, and uploads them. */
async function keepOnFirst(...photos: [at: number, facts?: Facts][]) {
  photos.forEach(([at, facts]) => phone.add(START + at, facts));
  await checkPhotos();
  await keepAll(await ids());
  await exchange('wifi');
}
const empty = async () => (await database()).execAsync('DELETE FROM kept; DELETE FROM items; DELETE FROM library; DELETE FROM trips; DELETE FROM removed');
/** From here on, it is another phone with the same account. */
async function changePhone(...photos: [at: number, facts?: Facts][]) {
  await empty();
  phone.clear();
  phone.previews.clear();
  Object.assign(mockSettings, { uploadedTo: null, accountRead: null });
  server.asked = [];
  photos.forEach(([at, facts]) => phone.add(START + at, facts));
}
const memories = () => [...server.memories.values()].sort((a, b) => String(a.taken_at).localeCompare(String(b.taken_at)));
const dots = async () => (await readLibrary()).dots;

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  Object.assign(phone, { access: 'all', send: server.receive, receive: () => {} });
  phone.uploads.clear();
  Object.assign(server, { memories: new Map(), trips: new Map(), refuse: new Map(), asked: [], online: true, loggedIn: true, deleted: false, room: 500 });
  Object.assign(mockSettings, { account: { id: 'u1' }, autoUpload: true, uploadKeptUntil: 0, uploadOnMobile: false });
  await changePhone();
});

test('on a new phone the memories come back, with their places and pictures', async () => {
  await keepOnFirst([0, { lat: 38.72, lng: -9.14 }], [5000, { video: true, seconds: 12, bytes: 5_000_000 }]);
  const [first] = await ids();
  await setPlace([first], { lat: 48.85, lng: 2.35 });
  await setTrip([first], null);
  await upload('wifi');
  await changePhone();
  phone.access = 'none';
  await exchange('wifi');
  const { dots: found, keptPhotos, keptVideos } = await readLibrary();
  expect([keptPhotos, keptVideos]).toEqual([1, 1]);
  expect(found[0]).toMatchObject({ video: true, seconds: 12, takenAt: START + 5000, phoneId: null, lat: 49.84 });
  expect(found[1]).toMatchObject({ video: false, takenAt: START, lat: 48.85, lng: 2.35, byHand: true, located: true, memory: memories()[0].id, cover: { uri: `file:///previews/from ${memories()[0].id}.jpg` } });
  expect(await rows('SELECT my_trip, is_new FROM items ORDER BY taken_at')).toEqual([{ my_trip: 0, is_new: 0 }, { my_trip: null, is_new: 0 }]);
  expect(uploadStatus.get()).toMatchObject({ coming: 0, comingWaitsFor: null });
  expect(mockSettings.accountRead).toBe('u1');
  // Nothing goes back, and a second look adds nothing.
  await exchange('wifi');
  expect(await dots()).toHaveLength(2);
  expect(server.asked.filter(name => !/^(memories|trips|areas|open)/.test(name))).toEqual([]);
});

test('the same photo on the phone shows once, whichever is first', async () => {
  await keepOnFirst([0.7], [5000, { width: 3000, height: 4000 }]);
  // Another system can turn the size around, and rounds the time.
  const photos: [number, Facts][] = [[0.2, {}], [5000, {}], [9000, {}]];
  for (const order of [[checkPhotos, () => exchange('wifi')], [() => exchange('wifi'), checkPhotos]]) {
    await changePhone(...photos);
    for (const step of order) await step();
    const found = await dots();
    expect(found.map(({ takenAt, memory, phoneId }) => [Math.floor(takenAt! - START), !!memory, !!phoneId])).toEqual([[9000, false, true], [5000, true, true], [0, true, true]]);
    expect(await rows('SELECT count(*) AS n FROM items')).toEqual([{ n: 3 }]);
  }
  // Removing it takes it out of the account, and the photo stays.
  await removeKept((await dots()).find(({ memory }) => memory)!.id);
  await upload('wifi');
  expect(server.memories.size).toBe(1);
  expect(await dots()).toHaveLength(3);
});

test('it takes a photo only when it is sure', async () => {
  const at = 1000 - (START % 1000);
  await keepOnFirst([at + 300, { bytes: 111 }]);
  const linked = async () => (await dots()).filter(({ memory, phoneId }) => memory && phoneId).map(({ takenAt }) => takenAt! - START - at);
  const see = async (...photos: [number, Facts][]) => {
    await changePhone(...photos.map(([ms, facts]): [number, Facts] => [at + ms, facts]));
    await exchange('wifi');
    await checkPhotos();
    return linked();
  };
  // The next photo of a series is another one.
  expect(await see([400, {}])).toEqual([]);
  expect(await see([300, { width: 1000 }])).toEqual([]);
  expect(await see([300, { video: true, seconds: 3 }])).toEqual([]);
  // This phone knows only the second.
  expect(await see([0, {}])).toEqual([0]);
  expect(await see([0, {}], [0, {}])).toEqual([]);
  // An edited copy has the same date, but the original is the same file.
  expect(await see([300, { bytes: 222 }], [300, { bytes: 333 }])).toEqual([]);
  expect(await see([300, { bytes: 222 }], [300, { bytes: 111 }])).toEqual([300]);
  expect(await rows('SELECT bytes FROM items WHERE id IN (SELECT item_id FROM kept)')).toEqual([{ bytes: 111 }]);
});

test('what the user said about the photo on this phone is not lost', async () => {
  await keepOnFirst([0]);
  await changePhone([0]);
  await checkPhotos();
  await setPlace(await ids(), { lat: 48.85, lng: 2.35 });
  await exchange('wifi');
  expect(await dots()).toMatchObject([{ lat: 48.85, memory: memories()[0].id }]);
  await upload('wifi');
  expect(memories()[0]).toMatchObject({ my_lat: 48.85 });
});

test('a change on the other phone arrives, unless this phone has a newer one', async () => {
  await keepOnFirst([0], [5000]);
  const [first, second] = await ids();
  const trip = (await saveTrip({ name: 'Here', from: START - 1000, until: START + 1000 })).id!;
  await setTrip([first], trip);
  await upload('wifi');
  Object.assign(memories()[0], { my_lat: 1, my_lng: 2, my_town_id: '3', my_town: 'There' });
  Object.assign(memories()[1], { my_lat: 1, my_lng: 2, my_town_id: '3', my_town: 'There' });
  server.refuse.set('change', 'failed');
  await setPlace([second], { lat: 48.85, lng: 2.35 });
  await exchange('wifi');
  // The account refused the first time. It hears about it again in the same round.
  expect(await rows('SELECT my_lat, my_trip, changes FROM items JOIN kept ON item_id = id ORDER BY taken_at')).toEqual([{ my_lat: 1, my_trip: trip, changes: 0 }, { my_lat: 48.85, my_trip: null, changes: 0 }]);
  expect(memories().map(({ my_lat }) => my_lat)).toEqual([1, 48.85]);
});

test('what was removed on the other phone goes here too, but never a photo on the phone', async () => {
  await keepOnFirst([0], [5000]);
  await changePhone([0]);
  await exchange('wifi');
  await checkPhotos();
  expect((await dots()).filter(({ cover }) => cover)).toHaveLength(2);
  server.memories.clear();
  await exchange('wifi');
  const left = await dots();
  expect(left).toMatchObject([{ takenAt: START, phoneId: expect.any(String) }]);
  expect(left[0].cover).toBeUndefined();
  expect(phone.previews.size).toBe(0);
  expect(await rows('SELECT * FROM removed')).toEqual([]);
});

test('when the account itself is gone, the memories stay', async () => {
  await keepOnFirst([0], [5000]);
  server.deleted = true;
  await exchange('wifi');
  expect(await dots()).toHaveLength(2);
  expect((await dots()).every(({ cover }) => cover)).toBe(true);
});

test('what was removed here does not come back, also when the account does not know yet', async () => {
  await keepOnFirst([0], [5000]);
  await changePhone();
  await exchange('wifi');
  await removeKept((await ids())[0]);
  server.refuse.set('remove', 'failed');
  await exchange('wifi');
  expect(await dots()).toHaveLength(1);
  await exchange('wifi');
  expect(server.memories.size).toBe(1);
});

test('the pictures wait for Wi-Fi, but the places show at once', async () => {
  await keepOnFirst([0], [5000]);
  await changePhone([0]);
  const used: boolean[] = [];
  phone.receive = (_, mobile) => { used.push(mobile); };
  await exchange('mobile');
  await checkPhotos();
  expect(uploadStatus.get()).toMatchObject({ coming: 2, comingWaitsFor: 'wifi' });
  // The phone has the first photo itself.
  expect((await dots()).map(({ cover }) => cover)).toEqual([{ phoneId: '' }, { phoneId: expect.stringContaining('photo/') }]);
  await exchange('none');
  expect(uploadStatus.get().comingWaitsFor).toBe('internet');
  expect(used).toEqual([]);
  mockSettings.uploadOnMobile = true;
  await exchange('mobile');
  expect(used).toEqual([true, true]);
  expect(uploadStatus.get()).toMatchObject({ coming: 0, comingWaitsFor: null });
});

test('a picture that does not come is asked for again, and stops nothing', async () => {
  await keepOnFirst([0], [5000], [9000]);
  await changePhone([20_000]);
  const bad = memories()[1].id;
  phone.receive = link => { if (link.startsWith(bad)) throw new Error('No connection'); };
  await exchange('wifi');
  expect(uploadStatus.get().coming).toBe(1);
  await checkPhotos();
  await keepAll((await ids()).slice(-1));
  await upload('wifi');
  expect(server.memories.size).toBe(4);
  phone.receive = () => {};
  await exchange('wifi');
  expect(uploadStatus.get().coming).toBe(0);
  expect(phone.previews.size).toBe(4);
});

test('leaving the Wi-Fi stops the pictures', async () => {
  await keepOnFirst(...Array.from({ length: 12 }, (_, i): [number] => [i * 5000]));
  await changePhone();
  phone.receive = () => { upload('mobile'); };
  await exchange('wifi');
  expect(uploadStatus.get()).toMatchObject({ comingWaitsFor: 'wifi' });
  expect(uploadStatus.get().coming).toBeGreaterThanOrEqual(8);
});

test('one that the app did not recognize is found when it is kept again', async () => {
  await keepOnFirst([0]);
  const { fingerprint } = memories()[0];
  // The same file, but this phone has another date.
  await changePhone([60_000, { copyOf: fingerprint.replace('sha of ', '') }]);
  await exchange('wifi');
  await checkPhotos();
  expect(await dots()).toHaveLength(2);
  await keepAll((await ids()).slice(-1));
  await upload('wifi');
  expect(server.memories.size).toBe(1);
  expect(await dots()).toMatchObject([{ memory: memories()[0].id, phoneId: expect.any(String) }]);
  expect(phone.previews.size).toBe(1);
  expect(await rows('SELECT * FROM removed')).toEqual([]);
});

test('another account gets nothing that has no picture here', async () => {
  await keepOnFirst([0], [5000]);
  await changePhone();
  await exchange('mobile');
  expect(await dots()).toHaveLength(2);
  server.memories.clear();
  mockSettings.account = { id: 'u2' };
  await exchange('wifi');
  expect(await dots()).toEqual([]);
  expect(server.memories.size).toBe(0);
});

test('without an answer from the account, nothing changes and uploading goes on', async () => {
  await keepOnFirst([0]);
  await changePhone([9000]);
  await checkPhotos();
  await keepAll(await ids());
  server.refuse.set('memories', 'failed');
  await exchange('wifi');
  expect(server.memories.size).toBe(2);
  expect(mockSettings.accountRead).toBeNull();
  await exchange('wifi');
  expect(await dots()).toHaveLength(2);
});
