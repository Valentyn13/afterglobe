import type * as Uploads from '../src/data/uploads';
import { TestPhone } from '../testing/phone';
import { TestServer } from '../testing/server';

const mockPhone = new TestPhone();
const mockServer = new TestServer();
const mockSettings = { account: { id: 'u1' } as { id: string } | null, firstLaunchDone: true, autoUpload: true, uploadKeptUntil: 0, uploadedTo: null as string | null, uploadOnMobile: false };
jest.mock('expo-sqlite', () => require('../testing/sqlite'));
jest.mock('expo-media-library', () => ({ getPermissionsAsync: () => mockPhone.permission() }));
jest.mock('../modules/photo-index', () => ({ __esModule: true, get default() { return mockPhone.module; } }));
jest.mock('../src/data/settings', () => ({ useSettings: () => mockSettings, getSettings: () => mockSettings, saveSettings: (change: object) => Object.assign(mockSettings, change) }));
jest.mock('../src/data/server', () => mockServer.module);
const mockCheckAccount = jest.fn();
jest.mock('../src/data/account', () => ({ checkAccount: mockCheckAccount }));

const phone = mockPhone;
const server = mockServer;
const { upload, tryAgain, uploadAll, uploadStateOf, uploadStatus } = require('../src/data/uploads') as typeof Uploads;
const { keepAll, removeKept } = require('../src/data/keeping') as typeof import('../src/data/keeping');
const { clearPlace, setPlace } = require('../src/data/placing') as typeof import('../src/data/placing');
const { setTrip } = require('../src/data/trips') as typeof import('../src/data/trips');
const { checkPhotos } = require('../src/data/photos') as typeof import('../src/data/photos');
const { database } = require('../src/data/database') as typeof import('../src/data/database');

const DAY = 24 * 60 * 60 * 1000;
type Kept = { id: string; uploaded_at: number | null; tries: number; problem: string | null; changes: number };
const kept = async (item: number) => (await (await database()).getFirstAsync<Kept>('SELECT memory_id AS id, uploaded_at, tries, problem, changes FROM kept WHERE item_id = ?', item))!;
let taken = 0;
async function take(facts: Parameters<TestPhone['add']>[1] = {}) {
  const phoneId = phone.add(Date.now() - DAY + taken++ * 1000, facts);
  await checkPhotos();
  const { id } = (await (await database()).getFirstAsync<{ id: number }>('SELECT id FROM items WHERE phone_id = ?', phoneId))!;
  return { id, phoneId };
}
async function keep(facts?: Parameters<TestPhone['add']>[1]) {
  const photo = await take(facts);
  expect((await keepAll([photo.id])).kept).toEqual([photo.id]);
  return photo;
}
const saved = () => [...server.memories.values()].filter(({ uploaded }) => uploaded);
const sends = () => server.asked.filter(name => name.startsWith('send'));

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  phone.clear();
  phone.uploads.clear();
  phone.send = server.receive;
  Object.assign(server, { memories: new Map(), trips: new Map(), refuse: new Map(), asked: [], online: true, loggedIn: true, room: 500 });
  Object.assign(mockSettings, { account: { id: 'u1' }, autoUpload: true, uploadKeptUntil: 0, uploadedTo: null, uploadOnMobile: false });
  await (await database()).execAsync('DELETE FROM kept; DELETE FROM removed; DELETE FROM items; DELETE FROM library');
});

test('what is kept arrives with its facts, and only that', async () => {
  await take();
  const { id, phoneId } = await keep({ lat: 38.72, lng: -9.14 });
  await upload('wifi');
  expect(saved()).toHaveLength(1);
  expect(saved()[0]).toMatchObject({ id: (await kept(id)).id, fingerprint: `sha of ${phoneId}`, video: false, lat: 38.72, lng: -9.14, my_lat: null, no_trip: false, type: 'image/heic' });
  expect((await kept(id)).uploaded_at).toBeGreaterThan(0);
  expect(uploadStatus.get()).toMatchObject({ sending: null, waitsFor: null });
  await upload('wifi');
  expect(server.memories.size).toBe(1);
  expect(sends()).toEqual(['send small', 'send 1']);
  // The copy is not needed any more.
  expect(phone.uploads.size).toBe(0);
});

test('it is not saved before the server has seen all of it', async () => {
  const { id } = await keep();
  server.refuse.set('finish-upload', 'missing');
  await upload('wifi');
  expect(await kept(id)).toMatchObject({ uploaded_at: null, tries: 1, problem: null });
  await upload('wifi');
  expect((await kept(id)).uploaded_at).not.toBeNull();
  expect(sends()).toHaveLength(2);
});

test('an interrupted video continues with the parts that are missing, and the same file', async () => {
  const { id } = await keep({ video: true, seconds: 40, bytes: 35_000_000 });
  let left = 3;
  phone.send = (...all) => {
    if (!left--) throw new Error('No connection');
    return server.receive(...all);
  };
  await upload('wifi');
  expect(await kept(id)).toMatchObject({ uploaded_at: null, tries: 0 });
  expect(phone.uploads.size).toBe(1);
  phone.send = server.receive;
  const progress: number[] = [];
  const stop = uploadStatus.follow(() => { const { sending } = uploadStatus.get(); if (sending?.done) progress.push(sending.done); });
  await upload('wifi');
  stop();
  expect(sends()).toEqual(['send small', 'send 1', 'send 2', 'send 3', 'send 4']);
  expect(progress[0]).toBeCloseTo(20 / 35);
  expect(saved()[0]).toMatchObject({ video: true, seconds: 40 });
});

test('without Wi-Fi it waits, unless the user allows mobile data', async () => {
  await keep();
  await upload('mobile');
  expect(uploadStatus.get().waitsFor).toBe('wifi');
  await upload('none');
  expect(uploadStatus.get().waitsFor).toBe('internet');
  expect(server.asked).toEqual([]);
  mockSettings.uploadOnMobile = true;
  await upload('mobile');
  expect(saved()).toHaveLength(1);
  expect(uploadStatus.get().waitsFor).toBeNull();
});

test('leaving the Wi-Fi stops a large file', async () => {
  await keep({ video: true, seconds: 40, bytes: 35_000_000 });
  phone.send = (...all) => {
    if (sends().length === 2) upload('mobile');
    return server.receive(...all);
  };
  await upload('wifi');
  expect(sends()).toEqual(['send small', 'send 1', 'send 2']);
  expect(saved()).toHaveLength(0);
});

test('nothing is sent when automatic upload is off, or without a login', async () => {
  await keep();
  mockSettings.autoUpload = false;
  await upload('wifi');
  mockSettings.autoUpload = true;
  mockSettings.account = null;
  await upload('wifi');
  expect(server.asked).toEqual([]);
});

test('with automatic upload off, Upload sends what is there, and nothing that is kept later', async () => {
  mockSettings.autoUpload = false;
  const first = await keep();
  await upload('mobile');
  expect(uploadStateOf(first.id, uploadStatus.get())).toBe('local');
  expect(uploadStatus.get().waitsFor).toBeNull();
  // The user asked for it, so it goes when the Wi-Fi is back.
  await uploadAll();
  expect(uploadStateOf(first.id, uploadStatus.get())).toBe('waiting');
  expect(uploadStatus.get().waitsFor).toBe('wifi');
  jest.advanceTimersByTime(1000);
  const later = await keep();
  await upload('wifi');
  expect(saved()).toHaveLength(1);
  expect(uploadStateOf(first.id, uploadStatus.get())).toBeUndefined();
  expect(uploadStateOf(later.id, uploadStatus.get())).toBe('local');
});

test('turning automatic upload off stops a large file', async () => {
  const { id } = await keep({ video: true, seconds: 40, bytes: 35_000_000 });
  phone.send = (...all) => {
    if (sends().length === 1) mockSettings.autoUpload = false;
    return server.receive(...all);
  };
  await upload('wifi');
  expect(sends()).toEqual(['send small', 'send 1']);
  await upload('wifi');
  expect(uploadStateOf(id, uploadStatus.get())).toBe('local');
});

test('the screens can follow each step', async () => {
  const [video, photo] = [await keep({ video: true, seconds: 40, bytes: 35_000_000 }), await keep()];
  const steps: string[] = [];
  const stop = uploadStatus.follow(() => {
    const now = uploadStatus.get();
    const step = [video, photo].map(({ id }) => uploadStateOf(id, now) ?? 'saved').join();
    if (steps[steps.length - 1] !== step) steps.push(step);
  });
  await upload('wifi');
  stop();
  expect(steps).toEqual(['waiting,waiting', 'preparing,waiting', 'uploading,waiting', 'saved,waiting', 'saved,preparing', 'saved,uploading', 'saved,saved']);
});

test('another account has nothing of this phone, so everything goes there again', async () => {
  const { id } = await keep();
  await upload('wifi');
  const before = (await kept(id)).id;
  const gone = await keep();
  await upload('wifi');
  mockSettings.account = null;
  await removeKept(gone.id);
  server.memories.clear();
  server.asked = [];
  mockSettings.account = { id: 'u2' };
  await upload('wifi');
  expect(saved()).toHaveLength(1);
  expect((await kept(id)).id).not.toBe(before);
  // What was removed belonged to the other one.
  expect(server.asked.filter(name => name.startsWith('remove'))).toEqual([]);
  // The same person comes back: nothing is sent twice.
  mockSettings.account = null;
  mockSettings.account = { id: 'u2' };
  await upload('wifi');
  expect(sends()).toHaveLength(2);
});

test('logging out stops it, and an ended login asks to log in again', async () => {
  const [first] = [await keep(), await keep()];
  phone.send = (...all) => {
    mockSettings.account = null;
    return server.receive(...all);
  };
  await upload('wifi');
  expect((await kept(first.id)).uploaded_at).toBeNull();
  expect(sends()).toHaveLength(1);
  mockSettings.account = { id: 'u1' };
  server.loggedIn = false;
  await upload('wifi');
  expect(mockCheckAccount).toHaveBeenCalled();
});

test('one that cannot be uploaded does not stop the others', async () => {
  const [bad, good] = [await keep(), await keep()];
  server.refuse.set('start-upload', 'big');
  await upload('wifi');
  expect(await kept(bad.id)).toMatchObject({ uploaded_at: null, problem: 'big' });
  expect((await kept(good.id)).uploaded_at).not.toBeNull();
  // Not by itself, only when the user wants it.
  await upload('wifi');
  expect(saved()).toHaveLength(1);
  await tryAgain();
  expect(saved()).toHaveLength(2);
});

test('after five failures the user decides', async () => {
  const { id } = await keep();
  for (let i = 1; i <= 5; i++) {
    server.refuse.set('start-upload', 'failed');
    await upload('wifi');
    expect(await kept(id)).toMatchObject({ tries: i, problem: i < 5 ? null : 'failed' });
  }
});

test('a full account: removing one makes room', async () => {
  const [first, second] = [await keep(), await keep()];
  server.room = 1;
  await upload('wifi');
  expect(await kept(second.id)).toMatchObject({ uploaded_at: null, problem: 'full' });
  await removeKept(first.id);
  await upload('wifi');
  expect((await kept(second.id)).uploaded_at).not.toBeNull();
  expect(saved()).toHaveLength(1);
});

test('removing reaches the account, also later and while it is on its way', async () => {
  const { id } = await keep();
  await upload('wifi');
  await removeKept(id);
  await upload('none');
  expect(server.memories.size).toBe(1);
  // It is little, so it does not wait for Wi-Fi.
  await upload('mobile');
  expect(server.memories.size).toBe(0);

  const other = await keep({ video: true, seconds: 40, bytes: 35_000_000 });
  phone.send = async (...all) => {
    if (sends().at(-1) === 'send 1') await removeKept(other.id);
    return server.receive(...all);
  };
  await upload('wifi');
  await upload('wifi');
  expect(server.memories.size).toBe(0);
  expect(phone.uploads.size).toBe(0);
});

test('the same file twice is one memory, until both are removed', async () => {
  const first = await keep();
  const second = await keep({ copyOf: first.phoneId });
  await upload('wifi');
  expect(server.memories.size).toBe(1);
  expect((await kept(first.id)).id).toBe((await kept(second.id)).id);
  await removeKept(first.id);
  await upload('wifi');
  expect(server.memories.size).toBe(1);
  await removeKept(second.id);
  await upload('wifi');
  expect(server.memories.size).toBe(0);
});

test('a new place, and taking it back, reach the account', async () => {
  const { id } = await keep();
  await upload('wifi');
  await setPlace([id], { lat: 48.85, lng: 2.35 });
  await setTrip([id], null);
  await upload('mobile');
  expect(saved()[0]).toMatchObject({ my_lat: 48.85, my_lng: 2.35, no_trip: true });
  expect((await kept(id)).changes).toBe(0);
  await clearPlace([id]);
  await upload('wifi');
  expect(saved()[0]).toMatchObject({ my_lat: null, my_town: null, no_trip: true });
  const before = server.asked.length;
  await upload('wifi');
  expect(server.asked).toHaveLength(before);
});

test('when the original is gone, the small copy is uploaded', async () => {
  const [photo, video] = [await keep(), await keep({ video: true, seconds: 12 })];
  phone.delete(photo.phoneId);
  phone.delete(video.phoneId);
  await checkPhotos();
  await upload('wifi');
  expect(saved().map(({ video: isVideo, seconds, type }) => ({ isVideo, seconds, type }))).toEqual([0, 1].map(() => ({ isVideo: false, seconds: 0, type: 'image/jpeg' })));
});
