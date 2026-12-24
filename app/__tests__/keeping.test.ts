import type * as Keeping from '../src/data/keeping';
import type * as Photos from '../src/data/photos';
import { thatFit, tooLong } from '../src/data/limits';
import { TestPhone } from '../testing/phone';

const mockPhone = new TestPhone();
jest.mock('expo-sqlite', () => require('../testing/sqlite'));
jest.mock('expo-media-library', () => ({ getPermissionsAsync: () => mockPhone.permission() }));
jest.mock('../modules/photo-index', () => ({ __esModule: true, get default() { return mockPhone.module; } }));
jest.mock('../src/data/settings', () => ({ useSettings: () => ({}) }));

const phone = mockPhone;
const { keepAll, removeKept } = require('../src/data/keeping') as typeof Keeping;
const { setPlace } = require('../src/data/placing') as typeof import('../src/data/placing');
const { checkPhotos } = require('../src/data/photos') as typeof Photos;
const { database } = require('../src/data/database') as typeof import('../src/data/database');
const { readLibrary } = require('../src/data/library') as typeof import('../src/data/library');

const DAY = 24 * 60 * 60 * 1000;
const idOf = async (phoneId: string) => (await (await database()).getFirstAsync<{ id: number }>('SELECT id FROM items WHERE phone_id = ?', phoneId))!.id;
const keptIds = async () => (await (await database()).getAllAsync<{ item_id: number }>('SELECT item_id FROM kept ORDER BY item_id')).map(row => row.item_id);
/** The app's ids of new photos on the phone. */
async function take(amount: number, facts: Parameters<TestPhone['add']>[1] = {}) {
  const names = Array.from({ length: amount }, (_, i) => phone.add(Date.now() - DAY - i * 1000, facts));
  await checkPhotos();
  return Promise.all(names.map(idOf));
}
/** Pretends that this many were kept before. */
async function keptBefore(amount: number, facts: Parameters<TestPhone['add']>[1] = {}) {
  const ids = await take(amount, facts);
  const db = await database();
  for (const id of ids) await db.runAsync("INSERT INTO kept (item_id, kept_at, preview) VALUES (?, 1, 'x.jpg')", id);
  return ids;
}
const VIDEO = { video: true, seconds: 20 };

beforeEach(async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  phone.clear();
  phone.previews.clear();
  phone.full = false;
  phone.batchSize = 500;
  await (await database()).execAsync('DELETE FROM kept; DELETE FROM items; DELETE FROM library');
});

test('keeping twice stores it once, and removing it leaves the phone alone', async () => {
  const [id] = await take(1);
  const results = await Promise.all([keepAll([id]), keepAll([id, id])]);
  expect(results).toEqual([{ kept: [id], failed: [], refused: [] }, { kept: [id, id], failed: [], refused: [] }]);
  expect(await keptIds()).toEqual([id]);
  expect(phone.previews.size).toBe(1);
  await removeKept(id);
  expect(await keptIds()).toEqual([]);
  expect(phone.previews.size).toBe(0);
  await checkPhotos();
  expect((await readLibrary()).dots.map(item => item.id)).toEqual([id]);
});

test('removing a memory without an original removes it fully', async () => {
  const name = phone.add(Date.now());
  await checkPhotos();
  const id = await idOf(name);
  await keepAll([id]);
  phone.delete(name);
  await checkPhotos();
  expect((await readLibrary()).dots).toMatchObject([{ id, phoneId: null, cover: { uri: expect.stringContaining('file:///previews/') } }]);
  await removeKept(id);
  expect((await readLibrary()).dots).toEqual([]);
});

describe('limits', () => {
  test('500 photos: a selection that goes over keeps only what fits', async () => {
    await keptBefore(498);
    const ids = await take(4);
    const result = await keepAll(ids);
    expect(result).toEqual({ kept: ids.slice(0, 2), failed: [], refused: ids.slice(2).map(id => ({ id, why: 'full' })) });
    expect(await keptIds()).toHaveLength(500);
    expect(phone.previews.size).toBe(2);
    // One that was kept before is not one more.
    expect((await keepAll([ids[0]])).kept).toEqual([ids[0]]);
    // Videos have their own limit.
    const [video] = await take(1, VIDEO);
    expect((await keepAll([video])).kept).toEqual([video]);
    await removeKept(ids[0]);
    expect((await keepAll([ids[3]])).kept).toEqual([ids[3]]);
  });

  test('50 videos, also from two selections at the same time', async () => {
    await keptBefore(49, VIDEO);
    const ids = await take(2, VIDEO);
    const [first, second] = await Promise.all([keepAll([ids[0]]), keepAll([ids[1]])]);
    expect(first.kept).toEqual([ids[0]]);
    expect(second.refused).toEqual([{ id: ids[1], why: 'full' }]);
    const [photo] = await take(1);
    expect((await keepAll([photo])).kept).toEqual([photo]);
  });

  test('videos of up to 1 minute, as the user sees the length', async () => {
    expect([59, 60, 60.4, 60.5, 61].map(seconds => tooLong({ video: true, seconds }))).toEqual([false, false, false, true, true]);
    expect(tooLong({ video: false, seconds: 90 })).toBe(false);
    const [long] = await take(1, { video: true, seconds: 84 });
    expect((await keepAll([long])).refused).toEqual([{ id: long, why: 'long' }]);
    expect(phone.previews.size).toBe(0);
  });

  test('thatFit takes the first ones of each kind', () => {
    const photo = { video: false, seconds: 0 };
    const video = { video: true, seconds: 5 };
    expect(thatFit([photo, video, photo, video, photo], { photos: 498, videos: 49 })).toEqual([photo, video, photo]);
    expect(thatFit([photo], { photos: 500, videos: 0 })).toEqual([]);
  });
});

test('a photo without a place is not kept', async () => {
  const [id] = await take(1, { lat: undefined, lng: undefined });
  expect((await keepAll([id])).refused).toEqual([{ id, why: 'noPlace' }]);
  expect(await keptIds()).toEqual([]);
});

describe('when a copy cannot be saved', () => {
  test('nothing is kept, the others are, and trying again works', async () => {
    const [one, two] = await take(2);
    await keepAll([one]);
    phone.full = true;
    expect(await keepAll([one, two])).toEqual({ kept: [one], failed: [two], refused: [] });
    expect(await keptIds()).toEqual([one]);
    phone.full = false;
    expect((await keepAll([two])).kept).toEqual([two]);
  });

  test('it does not try hundreds of photos on a full phone, and all of them can be tried again', async () => {
    const ids = await take(20);
    const save = jest.spyOn(phone.module, 'savePreview');
    phone.full = true;
    expect((await keepAll(ids)).failed).toEqual(ids);
    expect(save).toHaveBeenCalledTimes(5);
    save.mockRestore();
    phone.full = false;
    expect((await keepAll(ids)).kept).toEqual(ids);
  });

  test('a photo that was deleted meanwhile leaves no copy behind', async () => {
    const [id] = await take(1);
    const save = phone.module.savePreview;
    phone.module.savePreview = async name => {
      const copy = await save(name);
      await (await database()).runAsync('DELETE FROM items WHERE id = ?', id);
      return copy;
    };
    const result = await keepAll([id]);
    phone.module.savePreview = save;
    expect(result.failed).toEqual([id]);
    expect(await keptIds()).toEqual([]);
    expect(phone.previews.size).toBe(0);
  });

  test('an error in the database leaves no copy behind', async () => {
    const [id] = await take(1);
    const db = await database();
    await db.execAsync("CREATE TRIGGER broken BEFORE INSERT ON kept BEGIN SELECT raise(ABORT, 'disk full'); END");
    const result = await keepAll([id]);
    await db.execAsync('DROP TRIGGER broken');
    expect(result.failed).toEqual([id]);
    expect(phone.previews.size).toBe(0);
  });
});

test('a moved memory keeps its new place when its photo changes', async () => {
  const name = phone.add(Date.now());
  await checkPhotos();
  const id = await idOf(name);
  await keepAll([id]);
  await setPlace([id], { lat: 41.9, lng: 12.49 });
  phone.edit(name, { lat: 50.45, lng: 30.52 });
  await checkPhotos();
  expect((await readLibrary()).dots).toMatchObject([{ id, lat: 41.9, lng: 12.49, town: 'Rome' }]);
});
