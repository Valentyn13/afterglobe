import type { LibraryItem } from '../modules/photo-index';
import * as sqlite from '../testing/sqlite';
import { TestPhone } from '../testing/phone';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.now();
const NOWHERE = { lat: undefined, lng: undefined };
const ROME = { lat: 41.9, lng: 12.49 };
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
  };
}
const idOf = async (phoneId: string) => (await (await app.database()).getFirstAsync<{ id: number }>('SELECT id FROM items WHERE phone_id = ?', phoneId))!.id;
async function take(takenAt = NOW, facts: Partial<LibraryItem> = {}) {
  const name = phone.add(takenAt, facts);
  await app.checkPhotos();
  return { name, id: await idOf(name) };
}
const placeOf = async (id: number) => {
  const { dots, unplaced } = await app.readLibrary();
  const item = [...dots, ...unplaced].find(one => one.id === id);
  return item && (item.town || 'Unplaced');
};

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  sqlite.deleteAll();
  phone = new TestPhone();
  phone.batchSize = 500;
  app = openApp();
});

describe('a place that the user chose', () => {
  test('is only in Afterglobe, and the photo can be kept then', async () => {
    const { id } = await take(NOW, NOWHERE);
    expect((await app.readLibrary()).unplaced).toMatchObject([{ id, lat: null, town: '', located: false }]);
    await app.setPlace([id], ROME);
    expect(await app.readLibrary()).toMatchObject({ unplaced: [], dots: [{ id, ...ROME, town: 'Rome', byHand: true, located: false }] });
    expect((await app.keepAll([id])).kept).toEqual([id]);
    // No function of the phone module that changes a photo exists, and the pretend phone still has no place for it.
    expect((await phone.module.find([{ id: '', takenAt: NOW }]))[0]).toMatchObject({ lat: undefined });
  });

  test('stays after every later check, also when the photo gets another place', async () => {
    const { name, id } = await take(NOW, NOWHERE);
    await app.setPlace([id], ROME);
    phone.edit(name, { ...LVIV, width: 100 });
    await app.checkPhotos();
    expect(await placeOf(id)).toBe('Rome');
    phone.edit(name, NOWHERE);
    await app.checkPhotos();
    expect(await placeOf(id)).toBe('Rome');
    app = openApp();
    await app.checkPhotos();
    expect(await placeOf(id)).toBe('Rome');
    // The phone makes a new list, and every photo gets another name.
    await take(NOW - DAY, LVIV);
    phone.rebuild();
    await app.checkPhotos();
    expect(await placeOf(id)).toBe('Rome');
  });

  test('comes back with a photo that was in the trash, or that the app could not see for a while', async () => {
    const { name, id } = await take(NOW, NOWHERE);
    await app.setPlace([id], ROME);
    phone.trash(name);
    await app.checkPhotos();
    expect(await app.readLibrary()).toMatchObject({ dots: [], unplaced: [] });
    phone.restore(name);
    await app.checkPhotos();
    expect(await app.readLibrary()).toMatchObject({ dots: [{ id, town: 'Rome' }], unplaced: [] });
  });

  test('can be changed and taken back, also for a photo that is not kept', async () => {
    const { id } = await take(NOW, LVIV);
    const before = await app.setPlace([id], ROME);
    expect(await placeOf(id)).toBe('Rome');
    await app.setPlace([id], { lat: 48.86, lng: 2.35 });
    expect(await placeOf(id)).toBe('Paris');
    await app.undoPlace(before);
    expect(await placeOf(id)).toBe('Lviv');
    await app.setPlace([id], ROME);
    await app.clearPlace([id]);
    expect(await placeOf(id)).toBe('Lviv');
    const { id: other } = await take(NOW - 1000, NOWHERE);
    await app.setPlace([other], ROME);
    await app.clearPlace([other]);
    expect(await placeOf(other)).toBe('Unplaced');
  });

  test('a kept memory never loses its only place', async () => {
    const { id } = await take(NOW, NOWHERE);
    const before = await app.setPlace([id], ROME);
    await app.keepAll([id]);
    await app.clearPlace([id]);
    await app.undoPlace(before);
    expect(await placeOf(id)).toBe('Rome');
    await app.removeKept(id);
    expect(await placeOf(id)).toBe('Rome');
  });

  test('stays when the test option shows the first launch again', async () => {
    const chosen = phone.add(NOW - 100 * DAY, NOWHERE);
    const other = phone.add(NOW - 90 * DAY);
    await app.checkPhotos();
    await app.addPeriod(NOW - 120 * DAY, NOW - 80 * DAY);
    await app.setPlace([await idOf(chosen)], ROME);
    await app.forgetPhotos();
    await app.checkPhotos();
    const { dots } = await app.readLibrary();
    expect(dots.map(item => item.phoneId)).toEqual([chosen]);
    expect(dots[0]).toMatchObject({ town: 'Rome', byHand: true });
    expect(dots.map(item => item.phoneId)).not.toContain(other);
  });

  test('stays when stopping a period would take the photo away', async () => {
    await app.checkPhotos();
    const names = [1, 2, 3, 4, 5, 6].map(i => phone.add(NOW - 100 * DAY + i, NOWHERE));
    phone.batchSize = 2;
    let id = 0;
    // The user can already place the first ones while the app still reads.
    const saved = new Promise<void>(resolve => {
      phone.duringScan = batch => {
        if (batch === 1) idOf(names[5]).then(async first => {
          id = first;
          await app.setPlace([id], ROME);
          app.stopPeriod();
          resolve();
        });
      };
    });
    await Promise.all([app.addPeriod(NOW - 101 * DAY, NOW - 99 * DAY), saved]);
    expect(await app.readLibrary()).toMatchObject({ dots: [{ id, town: 'Rome' }], unplaced: [] });
  });

  test('1,200 photos without a place, and 300 of them get one at once', async () => {
    for (let i = 0; i < 1200; i++) phone.add(NOW - i * 60_000, NOWHERE);
    await app.checkPhotos();
    const { unplaced } = await app.readLibrary();
    expect(unplaced).toHaveLength(1200);
    // From new to old.
    expect(unplaced[0].takenAt).toBe(NOW);
    const start = Date.now();
    const chosen = unplaced.slice(100, 400).map(({ id }) => id);
    const before = await app.setPlace(chosen, ROME);
    const after = await app.readLibrary();
    expect(Date.now() - start).toBeLessThan(1000);
    expect([after.unplaced.length, after.dots.length]).toEqual([900, 300]);
    expect(new Set(after.dots.map(({ id }) => id))).toEqual(new Set(chosen));
    await app.undoPlace(before);
    expect((await app.readLibrary()).unplaced).toHaveLength(1200);
  });

  test('the update of the app keeps the places that were chosen before', async () => {
    const { VERSIONS } = app;
    const db = await sqlite.openDatabaseAsync('afterglobe.db');
    await db.execAsync(`${VERSIONS[0]}; PRAGMA user_version = 1;
      INSERT INTO items (id, phone_id, video, width, height, seconds, lat, lng, town_id, town, unreadable, is_new) VALUES (1, 'a', 0, 1, 1, 0, 49.84, 24.03, 'l', 'Lviv', 0, 0), (2, 'b', 0, 1, 1, 0, 49.84, 24.03, 'l', 'Lviv', 0, 0);
      INSERT INTO kept (item_id, kept_at, preview, lat, lng, town_id, town) VALUES (1, 5, 'a.jpg', 41.9, 12.49, 'r', 'Rome'), (2, 6, 'b.jpg', NULL, NULL, NULL, NULL);`);
    expect((await app.readLibrary()).dots).toMatchObject([{ id: 1, town: 'Rome', lat: 41.9, byHand: true }, { id: 2, town: 'Lviv', byHand: false }]);
  });
});

describe('hidden areas', () => {
  const home = { ...LVIV, meters: 1000, name: 'Home' };

  test('nothing from inside is in the library, except in what counts for the limits', async () => {
    const inside = await take(NOW, LVIV);
    const keptInside = await take(NOW - 1000, LVIV);
    const video = await take(NOW - 2000, { ...LVIV, video: true, seconds: 9 });
    const outside = await take(NOW - 3000, ROME);
    await app.keepAll([keptInside.id, video.id, outside.id]);
    await (await app.database()).runAsync('UPDATE items SET is_new = 1 WHERE id = ?', inside.id);
    expect(await app.readLibrary()).toMatchObject({ keptPhotos: 2, keptVideos: 1, newCount: 1 });

    await app.saveArea(home);
    const library = await app.readLibrary();
    expect(library).toMatchObject({ keptPhotos: 1, keptVideos: 0, used: { photos: 2, videos: 1 }, newCount: 0, newGroups: [], unplaced: [], dots: [{ id: outside.id }], places: [{ place: 'Rome', kept: 1 }] });
    expect(JSON.stringify({ ...library, areas: [] })).not.toMatch(/Lviv/);

    // Nothing was deleted: it all comes back.
    const [{ id }] = library.areas;
    await app.saveArea({ ...home, id, ...ROME, name: 'Rome' });
    expect(await app.readLibrary()).toMatchObject({ keptPhotos: 1, keptVideos: 1, newCount: 1, areas: [{ id, name: 'Rome' }] });
    await app.removeArea(id);
    expect(await app.readLibrary()).toMatchObject({ keptPhotos: 2, keptVideos: 1, newCount: 1, areas: [] });
    expect(phone.previews.size).toBe(3);
  });

  test('also what is taken, placed or moved there later', async () => {
    await app.checkPhotos();
    await app.saveArea(home);
    const { id: taken } = await take(NOW, LVIV);
    const { id: placed } = await take(NOW - 1000, NOWHERE);
    const { id: moved } = await take(NOW - 2000, ROME);
    await app.keepAll([moved]);
    expect(await placeOf(taken)).toBeUndefined();
    await app.setPlace([placed, moved], LVIV);
    expect(await app.readLibrary()).toMatchObject({ dots: [], unplaced: [], newCount: 0, keptPhotos: 0, used: { photos: 1 } });
    // The place in the photo itself can be inside, too.
    await app.setPlace([taken], ROME);
    expect(await placeOf(taken)).toBe('Rome');
    expect(await app.clearPlace([taken])).toMatchObject({ name: 'Home' });
  });

  test('adding older photos does not count them', async () => {
    await app.checkPhotos();
    await app.saveArea(home);
    phone.add(NOW - 100 * DAY, LVIV);
    phone.add(NOW - 100 * DAY, ROME);
    phone.add(NOW - 100 * DAY, NOWHERE);
    expect(await app.addPeriod(NOW - 101 * DAY, NOW - 99 * DAY)).toEqual({ found: 2, placed: 1 });
  });

  test.each([
    ['over the date line', { lat: -16.8, lng: 179.99 }, 5000, [{ lat: -16.8, lng: -179.98 }, { lat: -16.83, lng: 179.98 }], [{ lat: -16.8, lng: -179.9 }, { lat: -16.8, lng: 0 }]],
    ['over the date line from the other side', { lat: 65, lng: -179.99 }, 2000, [{ lat: 65, lng: 179.98 }], [{ lat: 65, lng: 179.9 }]],
    // Close to a pole, a small distance covers many degrees to the east.
    ['near the North Pole', { lat: 89.99, lng: 0 }, 5000, [{ lat: 89.99, lng: 180 }, { lat: 89.98, lng: 90 }, { lat: 90, lng: 77 }], [{ lat: 89.94, lng: 0 }, { lat: 89.95, lng: 180 }]],
    ['near the South Pole', { lat: -89.995, lng: -170 }, 1000, [{ lat: -89.997, lng: 10 }, { lat: -90, lng: 0 }], [{ lat: -89.98, lng: -170 }]],
    ['in Svalbard', { lat: 78.22, lng: 15.65 }, 1000, [{ lat: 78.22, lng: 15.69 }], [{ lat: 78.22, lng: 15.7 }, { lat: 78.23, lng: 15.65 }]],
    ['on the equator', { lat: 0.001, lng: 9.45 }, 200, [{ lat: -0.0005, lng: 9.45 }], [{ lat: -0.002, lng: 9.45 }]],
  ])('%s', async (_, area, meters, inside, outside) => {
    const ids: number[] = [];
    for (const [i, place] of [...inside, ...outside].entries()) ids.push((await take(NOW - i * 1000, place)).id);
    await app.saveArea({ ...area, meters, name: 'Here' });
    const shown = (await app.readLibrary()).dots.map(({ id }) => id);
    expect(shown).toEqual(ids.slice(inside.length));
  });
});

test('distances are right', () => {
  const { metersBetween } = require('../src/data/areas') as typeof import('../src/data/areas');
  // Lviv to Kyiv is about 467 km.
  expect(metersBetween({ lat: 49.8397, lng: 24.0297 }, { lat: 50.4501, lng: 30.5234 }) / 1000).toBeCloseTo(467, -1);
  expect(metersBetween({ lat: 0, lng: 0 }, { lat: 0, lng: 180 }) / 1000).toBeCloseTo(20015, 0);
  expect(metersBetween(LVIV, LVIV)).toBe(0);
});

describe('suggestions', () => {
  const morning = new Date(2026, 4, 14, 9).getTime();
  const at = async (hours: number, facts: Partial<LibraryItem>) => phone.add(morning + hours * HOUR, facts);
  const suggested = async () => {
    const { suggest } = require('../src/data/suggest') as typeof import('../src/data/suggest');
    const db = await app.database();
    await db.runAsync('DELETE FROM periods');
    await app.addPeriod(morning - 5 * DAY, morning + 5 * DAY);
    const { dots, unplaced } = await app.readLibrary();
    return suggest(unplaced, dots).map(({ town }) => town);
  };

  test('come from the same day, and the closest in time is first', async () => {
    await app.checkPhotos();
    await at(0, LVIV);
    await at(1, LVIV);
    await at(9, ROME);
    await at(8, NOWHERE);
    await at(30, { lat: 48.86, lng: 2.35 });
    expect(await suggested()).toEqual(['Rome', 'Lviv']);
  });

  test('do not name a place in a hidden area, and nothing is placed by itself', async () => {
    await app.checkPhotos();
    await at(0, LVIV);
    await at(1, NOWHERE);
    await app.saveArea({ ...LVIV, meters: 500, name: 'Home' });
    expect(await suggested()).toEqual([]);
    await app.checkPhotos();
    expect((await app.readLibrary()).unplaced).toHaveLength(1);
  });
});
