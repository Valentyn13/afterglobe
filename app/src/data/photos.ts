import { Linking, Platform } from 'react-native';
import { getPermissionsAsync, presentPermissionsPicker, requestPermissionsAsync } from 'expo-media-library';
import type { SQLiteDatabase } from 'expo-sqlite';
import PhotoIndex, { type LibraryItem } from '../../modules/photo-index';
import { areaAt, readAreas } from './areas';
import { BY_HAND, database, PLACE, queue, write } from './database';
import { DAY } from './dates';
import { joinMemories } from './joining';
import { createStore } from './store';
import { townAt } from './towns';

/** The globe starts with the photos from this many days before photo access was given. */
const FIRST_DAYS = 14;

export type Access = 'all' | 'limited' | 'none';

export const photoStatus = createStore<{
  /** Null until the app has looked. */
  access: Access | null;
  /** While the app reads photos. */
  reading: { done: number; total: number } | null;
  /** The first photos or an older period are on their way to the globe, so the user should see the progress. Later checks are silent. */
  placing: boolean;
  /** The first check since the app opened has ended. */
  checked: boolean;
  /** Goes up each time the photos in the database change. */
  version: number;
}>({ access: null, reading: null, placing: false, checked: false, version: 0 });

/** Tells the screens to read the database again. */
export const changed = () => photoStatus.set({ version: photoStatus.get().version + 1 });

// ---------------------------------------------------------------- Access

const permission = async (ask: typeof getPermissionsAsync) => {
  const answer = await ask(false, ['photo', 'video']);
  const access: Access = answer.accessPrivileges === 'limited' ? 'limited' : answer.granted ? 'all' : 'none';
  return { access, canAsk: answer.canAskAgain };
};

/** Asks only when access is missing. With selected photos, Android would open its picker again. */
export async function askForPhotos() {
  let { access } = await permission(getPermissionsAsync);
  if (access === 'none') ({ access } = await permission(requestPermissionsAsync));
  // The globe opens next, and must not wait to know what to show.
  photoStatus.set({ access });
}

/** With selected photos: the phone's own list, to select more. */
export async function chooseMorePhotos() {
  await (Platform.OS === 'ios' ? PhotoIndex.chooseMorePhotos() : presentPermissionsPicker(['photo', 'video']));
  await checkPhotos();
}

/** The phone's settings, or the question if the user was never asked. */
export async function changeAccess() {
  const { access, canAsk } = await permission(getPermissionsAsync);
  if (access !== 'none' || !canAsk) return Linking.openSettings();
  await permission(requestPermissionsAsync);
  await checkPhotos();
}

// ---------------------------------------------------------------- Finding photos

/** What the app knows about the phone's library. See the table in database.ts. */
type Known = { start: number; marker: string | null; checked_at: number | null; access: Access | null; places: number | null };
/** From `from` until just before `until`. 0 means no limit. */
export type Range = { from: number; until: number };
type Period = Range & { id: number };

/** One check or scan at a time, so they never mix. */
const inTurn = queue();

/** Finds what is new, changed or deleted on the phone. Run it each time the app opens. */
export const checkPhotos = () =>
  inTurn(async () => {
    try {
      await check();
    } finally {
      photoStatus.set({ checked: true });
    }
  });

async function check() {
  const { access } = await permission(getPermissionsAsync);
  photoStatus.set({ access });
  // Without access the screens hide phone photos, but nothing is deleted.
  if (access === 'none') return;

  const known = await write(async txn => {
    await txn.runAsync('INSERT OR IGNORE INTO library (id, start) VALUES (1, ?)', Date.now() - FIRST_DAYS * DAY);
    return (await txn.getFirstAsync<Known>('SELECT * FROM library'))!;
  });
  const places = PhotoIndex.hasLocationAccess();
  // The phone does not report older photos that the user adds to the selected ones, so read everything again.
  if (!known.marker || access === 'limited' || known.access !== access || known.places !== Number(places)) {
    await readAgain(known, access, places, false);
  } else {
    await readChanges(known, places);
  }
  if (access === 'all') await readPeriods(places);
}

async function readChanges(known: Known, places: boolean) {
  const db = await database();
  const rows = await db.getAllAsync<Row>(ROWS);
  const changes = await PhotoIndex.changesSince(known.marker!, rows.flatMap(row => row.phone_id ?? []));
  if (changes.rescan) return readAgain(known, 'all', places, changes.idsChanged);

  const { added, updated } = changes;
  const deleted = new Set(changes.deletedIds);
  // A photo that left the trash, or was not finished during the last check, is only in "updated".
  const belongs = inside([{ from: known.start, until: 0 }, ...(await donePeriods())]);
  const newIds = new Set(added.map(item => item.id));
  const others = [...updated.filter(item => !belongs(item)), ...(await search(rows.filter(row => stays(row) && deleted.has(row.phone_id!))))];
  const ids = new Set([...added, ...updated, ...others].map(item => item.id));

  await write(async txn => {
    await merge(txn, {
      rows: (await txn.getAllAsync<Row>(ROWS)).filter(row => !row.phone_id || ids.has(row.phone_id) || deleted.has(row.phone_id)),
      items: [...added, ...updated.filter(belongs)],
      others,
      places,
      isNew: () => true,
      // It can already be here from an older period that was read before this check. It is still new.
      renew: newIds,
    });
    // Only now, together with the changes, so none of them can be missed.
    await saveMarker(txn, changes.token, 'all', places);
  });
  changed();
}

/** The first scan, and later ones when the phone can't say what changed. It follows the same rules, and never reads the whole library. */
async function readAgain(known: Known, access: Access, places: boolean, idsChanged: boolean) {
  const first = !known.marker;
  const ranges: Range[] = access === 'limited' ? [{ from: 0, until: 0 }] : [{ from: known.start, until: 0 }, ...(await donePeriods())];
  const found = new Map<string, LibraryItem>();
  let marker: string | undefined;
  photoStatus.set({ placing: first });
  try {
    for (const range of ranges) {
      const result = await scan(range, async items => {
        items.forEach(item => found.set(item.id, item));
        // The first dots appear before the scan ends.
        if (first) await add(items, places);
      });
      marker ??= result.token;
    }
  } finally {
    photoStatus.set({ placing: false });
  }

  const rows = await (await database()).getAllAsync<Row>(ROWS);
  // A photo that came to the phone later can have an older date than all of these periods.
  const others = access === 'limited' ? [] : await search(rows.filter(row => row.phone_id && (idsChanged || !found.has(row.phone_id))));
  await write(async txn => {
    await merge(txn, {
      rows: await txn.getAllAsync<Row>(ROWS),
      items: [...found.values()],
      others,
      places,
      idsChanged,
      isNew: item => !first && (access === 'limited' || (item.takenAt ?? 0) >= (known.checked_at ?? 0)),
    });
    // An iPhone gives limited access before the user has chosen the photos. The first scan is then still to come.
    await saveMarker(txn, access === 'limited' && !found.size ? null : marker!, access, places);
  });
  changed();
}

const saveMarker = (txn: SQLiteDatabase, marker: string | null, access: Access, places: boolean) =>
  txn.runAsync('UPDATE library SET marker = ?, checked_at = ?, access = ?, places = ?', marker, Date.now(), access, Number(places));

// ---------------------------------------------------------------- Older periods

/** Test option: the next check is like the first one ever. Kept memories stay, and so do the places and trips that the user chose. */
export const forgetPhotos = () =>
  inTurn(async () => {
    await write(txn => txn.execAsync(`DELETE FROM items WHERE NOT ${BY_HAND} AND id NOT IN (SELECT item_id FROM kept); DELETE FROM periods; DELETE FROM library`));
    photoStatus.set({ checked: false });
    changed();
  });

let readingPeriod: { id: number; scan: number; stopped: boolean } | null = null;

/**
 * Reads older photos and puts them on the globe. What is already there is not read twice.
 * Returns how many photos the period has, without the ones in hidden areas, or null when nothing was read or the user stopped it.
 */
export const addPeriod = (from: number, until: number) =>
  inTurn(async () => {
    if (photoStatus.get().access !== 'all') return null;
    const db = await database();
    if (!withoutParts({ from, until }, await onGlobe()).length) return null;
    const { lastInsertRowId: id } = await write(txn => txn.runAsync('INSERT INTO periods ("from", until, done) VALUES (?, ?, 0)', from, until));
    await readPeriods(PhotoIndex.hasLocationAccess());
    if (!(await db.getFirstAsync('SELECT id FROM periods WHERE id = ?', id))) return null;
    const areas = await readAreas(db);
    const items = await db.getAllAsync<{ lat: number | null; lng: number }>(`SELECT ${PLACE} FROM items WHERE phone_id IS NOT NULL AND taken_at >= ? AND taken_at < ?`, from, until);
    const shown = items.filter(({ lat, lng }) => lat == null || !areaAt(areas, { lat, lng }));
    return { found: shown.length, placed: shown.filter(({ lat }) => lat != null).length };
  });

/** Stops reading, and takes back what was already added. */
export function stopPeriod() {
  if (!readingPeriod) return;
  readingPeriod.stopped = true;
  PhotoIndex.stopScan(readingPeriod.scan);
}

const donePeriods = async () => (await database()).getAllAsync<Range>('SELECT "from", until FROM periods WHERE done');

/** Every period on the globe: the older ones, and everything since the first day. */
export async function onGlobe(): Promise<Range[]> {
  const known = await (await database()).getFirstAsync<{ start: number }>('SELECT start FROM library');
  return [...(known ? [{ from: known.start, until: Infinity }] : []), ...(await donePeriods())];
}

/** Also continues a period when the app was closed while reading it. */
async function readPeriods(places: boolean) {
  const db = await database();
  for (const period of await db.getAllAsync<Period>('SELECT * FROM periods WHERE NOT done')) {
    readingPeriod = { id: period.id, scan: 0, stopped: false };
    photoStatus.set({ placing: true });
    try {
      for (const range of withoutParts(period, await onGlobe())) {
        if (readingPeriod.stopped) break;
        // The marker of this scan is not used. It would skip photos taken since the last check.
        await scan(range, items => add(items, places, period.id), id => { readingPeriod!.scan = id; });
      }
    } finally {
      photoStatus.set({ placing: false });
    }
    const { stopped } = readingPeriod;
    readingPeriod = null;
    await write(async txn => {
      if (stopped) {
        await txn.runAsync(`DELETE FROM items WHERE period_id = ? AND NOT is_new AND NOT ${BY_HAND} AND id NOT IN (SELECT item_id FROM kept)`, period.id);
        await txn.runAsync('DELETE FROM periods WHERE id = ?', period.id);
      } else {
        await txn.runAsync('UPDATE periods SET done = 1 WHERE id = ?', period.id);
      }
    });
    changed();
  }
}

/** What is left of a range after the parts are taken out. */
export function withoutParts(range: Range, parts: Range[]) {
  let left = [range];
  for (const part of parts) {
    left = left.flatMap(({ from, until }) => [
      { from, until: Math.min(until, part.from) },
      { from: Math.max(from, part.until), until },
    ]).filter(({ from, until }) => from < until);
  }
  return left;
}

const inside = (ranges: Range[]) => ({ takenAt }: LibraryItem) =>
  takenAt != null && ranges.some(({ from, until }) => takenAt >= from && (!until || takenAt < until));

// ---------------------------------------------------------------- Reading

let lastScan = 0;

/** Sends the items of one range in batches. It returns when all of them are saved. */
async function scan({ from, until }: Range, onItems: (items: LibraryItem[]) => Promise<void>, onStart?: (id: number) => void) {
  const id = ++lastScan;
  onStart?.(id);
  let received = 0;
  let saving = Promise.resolve();
  const listener = PhotoIndex.addListener('onBatch', batch => {
    if (batch.scan !== id) return;
    received += batch.items.length;
    saving = saving.then(() => onItems(batch.items)).then(() => photoStatus.set({ reading: { done: batch.done, total: batch.total } }));
    // It is thrown below. This only stops a warning when the scan itself also fails.
    saving.catch(() => {});
  });
  try {
    const result = await PhotoIndex.scan(id, from, until);
    // The last batches can arrive just after the scan reports that it is done.
    const deadline = Date.now() + 10_000;
    while (received < result.sent && Date.now() < deadline) await new Promise<void>(resolve => setTimeout(resolve, 20));
    if (received < result.sent) throw new Error(`Only ${received} of ${result.sent} photos arrived`);
    await saving;
    return result;
  } finally {
    listener.remove();
    photoStatus.set({ reading: null });
  }
}

const search = async (rows: Row[]) => (rows.length ? PhotoIndex.find(rows.map(row => ({ id: row.phone_id!, takenAt: row.taken_at }))) : []);

/** Saves one batch of the first scan or an older period. */
async function add(items: LibraryItem[], places: boolean, periodId?: number) {
  const ids = JSON.stringify(items.map(item => item.id));
  await write(async txn => {
    const rows = await txn.getAllAsync<Row>(`${ROWS} WHERE phone_id IS NULL OR phone_id IN (SELECT value FROM json_each(?))`, ids);
    await merge(txn, { rows, items, others: [], places, isNew: () => false, periodId });
  });
  changed();
}

// ---------------------------------------------------------------- Matching

type Row = { id: number; phone_id: string | null; video: number; taken_at: number | null; width: number; height: number; seconds: number; bytes: number | null; kept: number; chosen: number };
/** It stays in the database when the photo is gone: a kept memory, or a place or trip that the user chose. The photo can come back. */
const stays = ({ kept, chosen }: Row) => kept || chosen;
const ROWS = `SELECT id, phone_id, video, taken_at, width, height, seconds, bytes, item_id IS NOT NULL AS kept, ${BY_HAND} AS chosen FROM items LEFT JOIN kept ON item_id = id`;

type Merge = {
  /** What the app knew. A photo in here that was not found again is gone from the phone. */
  rows: Row[];
  /** What was found. Everything the app did not know yet is added. */
  items: LibraryItem[];
  /** Also found, but only used to recognise what the app knew. */
  others: LibraryItem[];
  /** False when the phone hides the places. The app then keeps the places it knows. */
  places: boolean;
  /** An id can now belong to another photo. */
  idsChanged?: boolean;
  isNew: (item: LibraryItem) => boolean;
  /** Ids that become new again. */
  renew?: Set<string>;
  periodId?: number;
};

async function merge(txn: SQLiteDatabase, { rows, items, others, places, idsChanged, isNew, renew, periodId }: Merge) {
  const { pairs, lost, left } = match(rows, [...others, ...items], idsChanged);

  const gone = JSON.stringify(lost.filter(row => row.phone_id).map(row => row.id));
  await txn.runAsync(`DELETE FROM items WHERE id IN (SELECT value FROM json_each(?)) AND NOT ${BY_HAND} AND id NOT IN (SELECT item_id FROM kept)`, gone);
  await txn.runAsync('UPDATE items SET phone_id = NULL WHERE id IN (SELECT value FROM json_each(?))', gone);

  // Two photos can have swapped ids, so first free the old ones.
  const moved = pairs.filter(([row, item]) => row.phone_id !== item.id).map(([row]) => row.id);
  await txn.runAsync('UPDATE items SET phone_id = NULL WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(moved));

  const value = (item: LibraryItem, kept = false) => {
    const town = item.lat != null && item.lng != null ? townAt(item.lat, item.lng) : null;
    // A memory must not lose its place when the user takes the location out of the photo.
    return { ...item, townId: town?.id, town: town?.name, placeKnown: places && !item.unreadable && (!kept || !!town) };
  };
  await txn.runAsync(
    `UPDATE items SET
      phone_id = v ->> 'id', taken_at = v ->> 'takenAt', width = v ->> 'width', height = v ->> 'height', seconds = v ->> 'seconds', bytes = v ->> 'bytes',
      lat = iif(v ->> 'placeKnown', v ->> 'lat', lat), lng = iif(v ->> 'placeKnown', v ->> 'lng', lng),
      town_id = iif(v ->> 'placeKnown', v ->> 'townId', town_id), town = iif(v ->> 'placeKnown', v ->> 'town', town),
      unreadable = coalesce(v ->> 'unreadable', 0), is_new = iif(v ->> 'isNew', 1, is_new)
    FROM (SELECT value AS v FROM json_each(?)) WHERE id = v ->> 'row'`,
    JSON.stringify(pairs.map(([row, item]) => ({ ...value(item, !!row.kept), row: row.id, isNew: row.phone_id === item.id && !row.kept && !!renew?.has(item.id) }))),
  );

  const toAdd = new Set(items);
  await txn.runAsync(
    `INSERT INTO items (phone_id, video, taken_at, width, height, seconds, bytes, lat, lng, town_id, town, unreadable, is_new, period_id)
    SELECT v ->> 'id', v ->> 'video', v ->> 'takenAt', v ->> 'width', v ->> 'height', v ->> 'seconds', v ->> 'bytes', v ->> 'lat', v ->> 'lng',
      v ->> 'townId', v ->> 'town', coalesce(v ->> 'unreadable', 0), v ->> 'isNew', ?
    FROM (SELECT value AS v FROM json_each(?))`,
    periodId ?? null,
    JSON.stringify(left.filter(item => toAdd.has(item)).map(item => ({ ...value(item), isNew: isNew(item) }))),
  );
  await joinMemories(txn);
}

/** The same photo looks the same, also when the phone gives it another id. */
const look = (photo: { video: number | boolean; width: number; height: number; seconds: number; bytes?: number | null }, takenAt?: number | null) =>
  [Number(photo.video), takenAt, photo.width, photo.height, photo.seconds, photo.bytes ?? ''].join();

function match(rows: Row[], items: LibraryItem[], idsChanged = false) {
  const left = new Map(items.map(item => [item.id, item]));
  const pairs: [Row, LibraryItem][] = [];
  const pair = (row: Row, item: LibraryItem) => {
    pairs.push([row, item]);
    left.delete(item.id);
  };
  const others = rows.filter(row => {
    const item = left.get(row.phone_id ?? '');
    if (!item || (idsChanged && (item.takenAt !== row.taken_at || item.video !== !!row.video))) return true;
    pair(row, item);
    return false;
  });
  const byLook = new Map<string, LibraryItem[]>();
  for (const item of left.values()) {
    const key = look(item, item.takenAt);
    byLook.set(key, [...(byLook.get(key) ?? []), item]);
  }
  // Without a date, two photos look the same too easily.
  const lost = others.sort((a, b) => stays(b) - stays(a)).filter(row => {
    const item = row.taken_at != null && byLook.get(look(row, row.taken_at))?.shift();
    if (item) pair(row, item);
    return !item;
  });
  return { pairs, lost, left: [...left.values()] };
}

// ---------------------------------------------------------------- New

// In the database, 1 means new, and 2 means new but the user has seen it under New.

/** The user looks at what is new. It stays there until the next visit. */
export const seenNew = () => write(txn => txn.runAsync('UPDATE items SET is_new = 2 WHERE is_new = 1'));

/** What the user saw in an earlier visit is not new any more. */
export async function startVisit() {
  const { changes } = await write(txn => txn.runAsync('UPDATE items SET is_new = 0 WHERE is_new = 2'));
  if (changes) changed();
}
