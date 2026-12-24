import * as sqlite from '../testing/sqlite';
import { TestPhone } from '../testing/phone';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const daysAgo = (days: number) => NOW - days * DAY;
const JULY = [Date.UTC(2025, 6, 1), Date.UTC(2025, 7, 1)] as const;
const inJuly = (day: number) => Date.UTC(2025, 6, day, 12);

let phone: TestPhone;
let app: ReturnType<typeof openApp>;

/** Starts the app again. Only the phone and the database stay, as after closing it fully. */
function openApp() {
  jest.resetModules();
  jest.doMock('expo-sqlite', () => sqlite);
  jest.doMock('expo-media-library', () => ({ getPermissionsAsync: phone.permission, requestPermissionsAsync: phone.permission }));
  jest.doMock('../modules/photo-index', () => ({ __esModule: true, default: phone.module }));
  jest.doMock('../src/data/settings', () => ({ useSettings: () => ({}) }));
  const photos = require('../src/data/photos') as typeof import('../src/data/photos');
  const keeping = require('../src/data/keeping') as typeof import('../src/data/keeping');
  const { database } = require('../src/data/database') as typeof import('../src/data/database');
  return { ...photos, ...keeping, database };
}

/** Every photo the app knows, for example ['photo/1', 'photo/2 new', 'photo/3 kept', 'gone kept']. */
async function known() {
  const db = await app.database();
  const rows = await db.getAllAsync<{ phone_id: string | null; is_new: number; kept: number }>('SELECT phone_id, is_new, id IN (SELECT item_id FROM kept) AS kept FROM items ORDER BY id');
  return rows.map(row => [row.phone_id ?? 'gone', row.is_new && 'new', row.kept && 'kept'].filter(Boolean).join(' ')).sort();
}
const idOf = async (phoneId: string) => (await (await app.database()).getFirstAsync<{ id: number }>('SELECT id FROM items WHERE phone_id = ?', phoneId))!.id;
const marker = async () => (await (await app.database()).getFirstAsync<{ marker: string }>('SELECT marker FROM library'))!.marker;

beforeEach(() => {
  sqlite.deleteAll();
  phone = new TestPhone();
  app = openApp();
});

describe('which photos count', () => {
  test('the first scan reads only the last 14 days, and nothing is new yet', async () => {
    const recent = [phone.add(daysAgo(1)), phone.add(daysAgo(13))];
    phone.add(daysAgo(15));
    await app.checkPhotos();
    expect(await known()).toEqual(recent);
    const [, from] = phone.asked[0].split(' ');
    expect(Math.abs(Number(from) - (Date.now() - 14 * DAY))).toBeLessThan(5000);
  });

  test('nothing is read without photo access', async () => {
    phone.access = 'none';
    phone.add(daysAgo(1));
    await app.checkPhotos();
    await app.addPeriod(...JULY);
    expect(phone.asked).toEqual([]);
    expect(await known()).toEqual([]);
  });

  test('a new photo is found after the app was closed, also when its own date is older', async () => {
    const first = phone.add(daysAgo(1));
    await app.checkPhotos();
    app = openApp();
    const [today, received] = [phone.add(NOW), phone.add(daysAgo(900))];
    await app.checkPhotos();
    expect(await known()).toEqual([first, `${today} new`, `${received} new`]);
  });

  test('with selected photos, all of them count, and added ones are new', async () => {
    const [old, other, recent] = [phone.add(daysAgo(900)), phone.add(daysAgo(800)), phone.add(daysAgo(1))];
    phone.access = 'limited';
    phone.select(old);
    await app.checkPhotos();
    expect(await known()).toEqual([old]);
    phone.select(other);
    phone.unselect(old);
    await app.checkPhotos();
    expect(await known()).toEqual([`${other} new`]);
    // Full access later: the last 14 days before the first access, and what the user had chosen.
    phone.access = 'all';
    await app.checkPhotos();
    expect(await known()).toEqual([`${other} new`, recent]);
  });

  test('photos that the user is still choosing are not new', async () => {
    const [one, two] = [phone.add(daysAgo(900)), phone.add(daysAgo(1))];
    phone.access = 'limited';
    await app.checkPhotos();
    phone.select(one, two);
    await app.checkPhotos();
    expect(await known()).toEqual([one, two]);
    const added = phone.add(daysAgo(700));
    phone.select(added);
    await app.checkPhotos();
    expect(await known()).toEqual([one, two, `${added} new`]);
  });

  test('photos without a location are kept apart, and places appear when the app may read them', async () => {
    phone.places = false;
    phone.add(daysAgo(1));
    await app.checkPhotos();
    const place = async () => (await app.database()).getFirstAsync('SELECT lat, town FROM items');
    expect(await place()).toEqual({ lat: null, town: null });
    phone.places = true;
    await app.checkPhotos();
    expect(await place()).toEqual({ lat: 49.84, town: 'Lviv' });
    phone.places = false;
    await app.checkPhotos();
    expect(await place()).toEqual({ lat: 49.84, town: 'Lviv' });
  });
});

describe('the marker', () => {
  test('a photo taken before an older period is added, but not checked yet, is still found as new', async () => {
    await app.checkPhotos();
    const before = await marker();
    const july = phone.add(inJuly(5));
    // It is also inside the period, so the scan of the period sees it first.
    const today = phone.add(Date.now());
    await app.addPeriod(JULY[0], NOW + DAY);
    expect(await marker()).toBe(before);
    // Today is on the globe without the period, so it waits for the next check.
    expect(await known()).toEqual([july]);
    app = openApp();
    await app.checkPhotos();
    expect(await known()).toEqual([`${july} new`, `${today} new`]);
    expect(await marker()).not.toBe(before);
  });

  test('and also when the phone rebuilds its list before that check', async () => {
    await app.checkPhotos();
    phone.add(Date.now());
    await app.addPeriod(JULY[0], NOW + DAY);
    phone.add(daysAgo(900));
    phone.rebuild();
    await app.checkPhotos();
    expect(await known()).toEqual([expect.stringMatching(/ new$/)]);
  });

  test('a photo taken during the first scan is not lost', async () => {
    const first = [1, 2, 3].map(day => phone.add(daysAgo(day)));
    let late = '';
    phone.duringScan = batch => {
      if (batch === 0) late = phone.add(NOW);
    };
    await app.checkPhotos();
    phone.duringScan = () => {};
    expect(await known()).toEqual(first);
    await app.checkPhotos();
    expect(await known()).toEqual([...first, `${late} new`]);
  });

  test('it is not saved when saving the changes fails', async () => {
    await app.checkPhotos();
    const before = await marker();
    const id = phone.add(NOW, { width: null as never });
    await expect(app.checkPhotos()).rejects.toThrow();
    expect(await marker()).toBe(before);
    phone.edit(id, { width: 100 });
    await app.checkPhotos();
    expect(await known()).toEqual([`${id} new`]);
  });

  test('a first scan that was cut off starts again with the same first day', async () => {
    const all = [1, 2, 3, 4].map(day => phone.add(daysAgo(day)));
    phone.duringScan = batch => {
      if (batch === 1) throw new Error('closed');
    };
    await expect(app.checkPhotos()).rejects.toThrow('closed');
    phone.duringScan = () => {};
    app = openApp();
    await app.checkPhotos();
    expect(await known()).toEqual(all);
    const scans = phone.asked.filter(what => what.startsWith('scan'));
    expect(scans).toHaveLength(2);
    expect(scans[0]).toBe(scans[1]);
  });
});

describe('older periods', () => {
  test('adds only the chosen period, and does not read any part of it twice', async () => {
    await app.checkPhotos();
    phone.add(inJuly(0));
    const july = [phone.add(JULY[0]), phone.add(inJuly(20))];
    const august = phone.add(JULY[1]);
    await app.addPeriod(...JULY);
    expect(await known()).toEqual(july);
    phone.asked = [];
    await app.addPeriod(...JULY);
    await app.addPeriod(inJuly(10), inJuly(12));
    expect(phone.asked).toEqual([]);
    await app.addPeriod(inJuly(10), JULY[1] + 10 * DAY);
    expect(phone.asked).toEqual([`scan ${JULY[1]} ${JULY[1] + 10 * DAY}`]);
    expect(await known()).toEqual([...july, august]);
  });

  test('says what was found, and never reads the first 2 weeks again', async () => {
    phone.add(daysAgo(2));
    await app.checkPhotos();
    phone.add(inJuly(3));
    phone.add(inJuly(4), { lat: undefined, lng: undefined });
    phone.asked = [];
    const start = (await app.onGlobe())[0].from;
    expect(await app.addPeriod(JULY[0], NOW + DAY)).toEqual({ found: 3, placed: 2 });
    expect(phone.asked).toEqual([`scan ${JULY[0]} ${start}`]);
    expect(await app.addPeriod(...JULY)).toBeNull();
    expect(await app.addPeriod(daysAgo(3), NOW)).toBeNull();
    expect(await app.addPeriod(Date.UTC(2019, 0), Date.UTC(2020, 0))).toEqual({ found: 0, placed: 0 });
  });

  test('the user sees the progress of the first scan and of older periods, but not of later checks', async () => {
    const seen: boolean[] = [];
    phone.duringScan = () => { seen.push(app.photoStatus.get().placing); };
    phone.add(daysAgo(2));
    await app.checkPhotos();
    phone.add(inJuly(3));
    await app.addPeriod(...JULY);
    expect(seen).toEqual([true, true]);
    seen.length = 0;
    phone.rebuild();
    await app.checkPhotos();
    expect(seen).toEqual([false, false]);
    expect(app.photoStatus.get()).toMatchObject({ placing: false, reading: null, checked: true });
  });

  test('stopping takes back what was added, but not what was already there', async () => {
    const recent = phone.add(daysAgo(1));
    await app.checkPhotos();
    [1, 2, 3, 4, 5, 6].forEach(day => phone.add(inJuly(day)));
    phone.duringScan = batch => {
      if (batch === 1) app.stopPeriod();
    };
    expect(await app.addPeriod(...JULY)).toBeNull();
    expect(await known()).toEqual([recent]);
    phone.duringScan = () => {};
    await app.addPeriod(...JULY);
    expect(await known()).toHaveLength(7);
  });

  test('a period that was cut off continues when the app opens again', async () => {
    await app.checkPhotos();
    const july = [1, 2, 3, 4, 5].map(day => phone.add(inJuly(day)));
    await app.checkPhotos();
    await (await app.database()).execAsync('DELETE FROM items');
    phone.duringScan = batch => {
      if (batch === 1) throw new Error('closed');
    };
    await expect(app.addPeriod(...JULY)).rejects.toThrow('closed');
    phone.duringScan = () => {};
    app = openApp();
    await app.checkPhotos();
    expect(await known()).toEqual(july);
  });

  test.each([
    ['nothing', [], [[0, 10]]],
    ['a part in the middle', [[4, 6]], [[0, 4], [6, 10]]],
    ['parts that overlap', [[2, 5], [4, 7]], [[0, 2], [7, 10]]],
    ['both ends', [[-5, 1], [9, 20]], [[1, 9]]],
    ['everything', [[-5, 20]], []],
    ['parts outside', [[-5, 0], [10, 12]], [[0, 10]]],
  ])('0 to 10 without %s', (_, parts, left) => {
    const range = ([from, until]: number[]) => ({ from, until });
    expect(app.withoutParts({ from: 0, until: 10 }, parts.map(range))).toEqual(left.map(range));
  });
});

describe('deleted photos', () => {
  test('a deleted photo disappears, and comes back from the trash', async () => {
    const [one, two] = [phone.add(daysAgo(1)), phone.add(daysAgo(2))];
    await app.checkPhotos();
    phone.trash(one);
    await app.checkPhotos();
    expect(await known()).toEqual([two]);
    phone.restore(one);
    await app.checkPhotos();
    expect(await known()).toEqual([`${one} new`, two]);
  });

  test('a kept memory stays when its photo is deleted, and finds it again', async () => {
    const id = phone.add(daysAgo(1));
    await app.checkPhotos();
    await app.keepAll([await idOf(id)]);
    phone.trash(id);
    await app.checkPhotos();
    expect(await known()).toEqual(['gone kept']);
    expect(phone.previews.size).toBe(1);
    phone.restore(id);
    await app.checkPhotos();
    expect(await known()).toEqual([`${id} kept`]);
  });

  test('a photo that moves to another folder or card gets a new id, but stays the same memory', async () => {
    const facts = { bytes: 5 };
    const [kept, plain] = [phone.add(daysAgo(1), facts), phone.add(daysAgo(2), facts)];
    await app.checkPhotos();
    await app.keepAll([await idOf(kept)]);
    phone.delete(kept);
    phone.delete(plain);
    const moved = [phone.add(daysAgo(1), facts), phone.add(daysAgo(2), facts)];
    await app.checkPhotos();
    expect(await known()).toEqual([`${moved[0]} kept`, moved[1]]);
  });

  test('a kept memory keeps its place when the user takes the location out of the photo', async () => {
    const [kept, plain] = [phone.add(daysAgo(1)), phone.add(daysAgo(2))];
    await app.checkPhotos();
    await app.keepAll([await idOf(kept)]);
    for (const id of [kept, plain]) phone.edit(id, { lat: undefined, lng: undefined });
    await app.checkPhotos();
    const places = await (await app.database()).getAllAsync<{ lat: number | null }>('SELECT lat FROM items ORDER BY id DESC');
    expect(places.map(({ lat }) => lat).sort()).toEqual([49.84, null]);
  });

  test('losing photo access deletes nothing', async () => {
    const [one, two] = [phone.add(daysAgo(1)), phone.add(daysAgo(2))];
    await app.checkPhotos();
    await app.keepAll([await idOf(one)]);
    phone.access = 'none';
    await app.checkPhotos();
    expect(await known()).toEqual([`${one} kept`, two]);
  });
});

describe('when the phone rebuilds its list', () => {
  test('the same rules apply, kept memories stay with their photo, and old photos are not added', async () => {
    const recent = [phone.add(daysAgo(1)), phone.add(daysAgo(2))];
    phone.add(daysAgo(400));
    const july = phone.add(inJuly(5));
    await app.checkPhotos();
    await app.addPeriod(...JULY);
    const received = phone.add(daysAgo(900));
    await app.checkPhotos();
    await app.keepAll([await idOf(recent[0])]);
    const database = await app.database();
    const facts = () => database.getAllAsync('SELECT id, taken_at, bytes FROM items ORDER BY id');
    const before = await facts();
    const kept = await idOf(recent[0]);

    phone.rebuild();
    const added = phone.add(Date.now());
    await app.checkPhotos();

    const after = await facts();
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after).toHaveLength(before.length + 1);
    expect((await known()).filter(name => name.endsWith('new'))).toHaveLength(2);
    expect(await known()).toContain(`${added} new`);
    expect((await database.getFirstAsync<{ item_id: number }>('SELECT item_id FROM kept'))!.item_id).toBe(kept);
    expect(await database.getFirstAsync('SELECT phone_id FROM items WHERE id = ?', kept)).not.toEqual({ phone_id: recent[0] });
    expect([july, received]).toHaveLength(2);
  });

  test('a photo that was deleted before the rebuild is gone', async () => {
    const [one, two] = [phone.add(daysAgo(1)), phone.add(daysAgo(2))];
    await app.checkPhotos();
    await app.keepAll([await idOf(one)]);
    phone.delete(one);
    phone.rebuild();
    await app.checkPhotos();
    expect(await known()).toEqual(['gone kept', two]);
  });
});

test('3,000 photos are saved in small steps, and the first ones before the scan ends', async () => {
  for (let i = 0; i < 3000; i++) phone.add(NOW - i * 60_000, { lat: 49 + (i % 100) / 100 });
  phone.batchSize = 200;
  let duringFirst = 0;
  phone.duringScan = async batch => {
    if (batch === 5) duringFirst = (await known()).length;
  };
  await app.checkPhotos();
  expect(await known()).toHaveLength(3000);
  expect(duringFirst).toBeGreaterThan(0);
  expect(duringFirst).toBeLessThan(3000);
});

test('what the user saw under New is gone at the next visit, and not before', async () => {
  phone.add(daysAgo(1));
  await app.checkPhotos();
  const seen = phone.add(NOW);
  await app.checkPhotos();
  await app.seenNew();
  // Looking at it, or a change in the photo, does not take it away or bring it back.
  phone.edit(seen, { bytes: 9 });
  await app.checkPhotos();
  expect((await known()).filter(name => name.endsWith('new'))).toEqual([`${seen} new`]);
  const later = phone.add(NOW);
  await app.checkPhotos();
  await app.startVisit();
  expect((await known()).filter(name => name.endsWith('new'))).toEqual([`${later} new`]);
});
