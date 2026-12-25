import PhotoIndex, { type UploadFile } from '../../modules/photo-index';
import { Failure, read, Stop, type Check } from './answers';
import { deletePreviews, readAccount, receivePictures } from './comingBack';
import { database, NEW_ID, write } from './database';
import { changed as photosChanged } from './photos';
import { callServer, changeMemory, removeRow, type Answer } from './server';
import { getSettings, saveSettings } from './settings';
import { createStore } from './store';
import { tellTripsAndAreas } from './tripsAndAreas';

// Sends kept memories to the account: first the server gives links, then the phone sends the files straight to the
// storage, and only when the server has seen all of them, the memory counts as saved. Before that, each round looks for
// what other phones have done. See comingBack.ts.

type Status = {
  /** The kept memories that are not in the account yet, also from hidden areas. `wanted`: it is sent without asking. */
  missing: ReadonlyMap<number, { problem: string | null; wanted: boolean }>;
  /** The memory that is on its way, and how much of it has arrived, from 0 to 1. Null while its file is prepared. */
  sending: { itemId: number; done: number | null } | null;
  /** Why nothing is sent now, although something waits. */
  waitsFor: 'wifi' | 'internet' | null;
  /** How many memories came from the account, but their small pictures did not yet. */
  coming: number;
  /** Why these pictures do not come now. */
  comingWaitsFor: 'wifi' | 'internet' | null;
};
export const uploadStatus = createStore<Status>({ missing: new Map(), sending: null, waitsFor: null, coming: 0, comingWaitsFor: null });

const show = (change: Partial<Status>) => uploadStatus.set(change);

/** `local`: it stays on the phone until the user taps Upload. */
export type UploadState = 'local' | 'waiting' | 'preparing' | 'uploading' | 'failed';
/** Nothing means that it is safe in the account. */
export function uploadStateOf(itemId: number, { missing, sending }: Pick<Status, 'missing' | 'sending'>): UploadState | undefined {
  const item = missing.get(itemId);
  if (!item) return undefined;
  if (sending?.itemId === itemId) return sending.done == null ? 'preparing' : 'uploading';
  if (item.problem) return 'failed';
  return item.wanted ? 'waiting' : 'local';
}

/** Never 100, because only the server can say that everything has arrived. */
export const percentOf = ({ sending }: Pick<Status, 'sending'>) => Math.min(99, Math.round((sending?.done ?? 0) * 100));

/** What was kept until then is sent. */
const until = () => {
  const { autoUpload, uploadKeptUntil } = getSettings();
  return autoUpload ? Number.MAX_SAFE_INTEGER : uploadKeptUntil;
};

async function news() {
  const db = await database();
  const { coming } = (await db.getFirstAsync<{ coming: number }>("SELECT count(*) AS coming FROM kept WHERE preview = ''"))!;
  if (coming !== uploadStatus.get().coming) show({ coming });
  const rows = await db.getAllAsync<{ item_id: number; kept_at: number; problem: string | null }>('SELECT item_id, kept_at, problem FROM kept WHERE uploaded_at IS NULL');
  if (!rows.length && !uploadStatus.get().missing.size) return;
  show({ missing: new Map(rows.map(({ item_id, kept_at, problem }) => [item_id, { problem, wanted: kept_at <= until() }])) });
}

export type Connection = 'none' | 'wifi' | 'mobile';
let connection: Connection = 'none';

/** Trying again changes nothing here, until the user does something. */
const FINAL = ['full', 'big', 'long', 'noPlace', 'invalid'];
/** After this many failures the user has to say when to try again. */
const TRIES = 5;
const TRY_AGAIN = 60_000;

type Link = { url: string; type: string };
type Part = { number: number; bytes: number; url: string };
/** Null means that this file has arrived. */
type Started = { id: string } & ({ uploaded: true } | { uploaded: false; part_size: number; small: Link | null; original: Link | { parts: Part[]; type: string } | null });

type Place = { my_lat: number | null; my_lng: number | null; my_town_id: string | null; my_town: string | null; my_trip: number | null; /** The id of that trip in the account. */ trip: string | null };
type Waiting = Place & {
  item_id: number; memory_id: string; kept_at: number; preview: string; tries: number; trip_waits: number;
  phone_id: string | null; video: number; taken_at: number | null; width: number; height: number; seconds: number;
  lat: number | null; lng: number | null; town_id: string | null; town: string | null;
};

const MINE = 'my_lat, my_lng, my_town_id, my_town, my_trip, iif(saved, account_id, NULL) AS trip';
const KEPT = 'kept JOIN items ON items.id = item_id LEFT JOIN trips ON trips.id = my_trip';

let running: Promise<void> | undefined;
let again = false;
/** The next round asks the account for what other phones have done. */
let look = true;
let timer: ReturnType<typeof setTimeout> | undefined;

/** The user opened the app, logged in or is online again: first see what is new in the account, and then send what waits. */
export function exchange(now: Connection) {
  look = true;
  return upload(now);
}

/** Sends everything that waits. While it runs, a second call only makes it look once more at the end. */
export function upload(now: Connection = connection): Promise<void> {
  connection = now;
  again = true;
  // A large file can be on its way for minutes, and the user sees at once what else waits.
  if (running) news().catch(error => console.warn(error));
  running ??= (async () => {
    while (again) {
      again = false;
      clearTimeout(timer);
      try {
        await round();
      } catch (error) {
        if (!(error instanceof Stop)) console.warn('Uploading stopped', error);
        later();
      }
      show({ sending: null });
    }
    running = undefined;
  })();
  return running;
}

function later() {
  clearTimeout(timer);
  timer = setTimeout(() => exchange(connection), TRY_AGAIN);
}

/** The user wants the ones that failed to be tried again. */
export async function tryAgain() {
  await write(txn => txn.runAsync('UPDATE kept SET problem = NULL, tries = 0 WHERE uploaded_at IS NULL'));
  return upload();
}

/** The user wants everything that is only on the phone to be uploaded now. */
export function uploadAll() {
  saveSettings({ uploadKeptUntil: Date.now() });
  return tryAgain();
}

/** Someone logged in with another account, which has nothing of what is on this phone. */
async function startWith(accountId: string) {
  const { uploadedTo } = getSettings();
  if (uploadedTo === accountId) return;
  if (uploadedTo) {
    await write(async txn => {
      // There is nothing of these on the phone.
      const nothing = await txn.getAllAsync<{ item_id: number }>("SELECT item_id FROM kept WHERE preview = ''");
      await txn.runAsync("DELETE FROM kept WHERE preview = ''");
      await txn.runAsync('DELETE FROM items WHERE phone_id IS NULL AND id IN (SELECT value FROM json_each(?))', JSON.stringify(nothing.map(({ item_id }) => item_id)));
      await txn.runAsync(`UPDATE kept SET memory_id = ${NEW_ID}, uploaded_at = NULL, problem = NULL, tries = 0, changes = 0, account_bytes = NULL`);
      for (const table of ['trips', 'hidden_areas']) await txn.runAsync(`UPDATE ${table} SET account_id = ${NEW_ID}, saved = 0, changes = 1`);
      await txn.runAsync('DELETE FROM removed');
    });
    photosChanged();
  }
  // The user can have logged out in the meantime.
  if (getSettings().account?.id === accountId) saveSettings({ uploadedTo: accountId });
}

const nameOf = ({ item_id, kept_at }: Pick<Waiting, 'item_id' | 'kept_at'>) => `${item_id}-${Math.round(kept_at)}`;

async function round() {
  const { account, firstLaunchDone } = getSettings();
  if (!account || !firstLaunchDone) return;
  /** The user can log out, or leave the Wi-Fi, at any moment. */
  const check: Check = () => {
    if (getSettings().account?.id !== account.id) throw new Stop('The user has logged out');
    if (connection === 'none') throw new Stop('No internet');
  };
  await startWith(account.id);
  await news();
  const db = await database();
  const WAITING = 'uploaded_at IS NULL AND problem IS NULL AND kept_at <= ?';
  const somethingWaits = async () => !!(await db.getFirstAsync(`SELECT 1 FROM kept WHERE ${WAITING}`, until()));

  if (connection === 'none') return show({ waitsFor: (await somethingWaits()) ? 'internet' : null, comingWaitsFor: 'internet' });
  await tellChanges(check);
  await receive(check);

  /** Each memory gets one chance in a round. */
  const seen = new Set<number>();
  for (;;) {
    const noWifi = connection === 'mobile' && !getSettings().uploadOnMobile;
    show({ waitsFor: noWifi && (await somethingWaits()) ? 'wifi' : null });
    if (noWifi) return;
    // The ones that failed before go last, so they never block the others.
    const all = await db.getAllAsync<Waiting>(`SELECT item_id, memory_id, kept_at, preview, tries, phone_id, video, taken_at, width, height, seconds, lat, lng, town_id, town, ${MINE}, saved IS 0 AS trip_waits FROM ${KEPT} WHERE ${WAITING} ORDER BY tries, kept_at`, until());
    await PhotoIndex.clearUploads(all.map(nameOf));
    const next = all.find(({ item_id }) => !seen.has(item_id));
    if (!next) {
      if (all.length) later();
      return;
    }
    seen.add(next.item_id);
    show({ sending: { itemId: next.item_id, done: null } });
    try {
      await send(next, check);
    } catch (error) {
      if (!(error instanceof Failure)) throw error;
      const problem = FINAL.includes(error.message) ? error.message : next.tries + 1 >= TRIES ? 'failed' : null;
      console.warn('A memory could not be uploaded', error.message);
      await write(txn => txn.runAsync('UPDATE kept SET tries = tries + 1, problem = ? WHERE item_id = ? AND kept_at = ?', problem, next.item_id, next.kept_at));
      // Its trip was deleted on another phone.
      if (error.message === 'trip') look = again = true;
    }
    await news();
    show({ sending: null });
    check();
    await tellChanges(check);
  }
}

/** What would be lost when the user logs out now. `lost`: memories without the original on this phone. `changes`: only what the user changed or removed is missing. */
export async function notSaved() {
  const db = await database();
  const memories = (await db.getFirstAsync<{ waiting: number; lost: number }>('SELECT count(*) AS waiting, coalesce(sum(phone_id IS NULL), 0) AS lost FROM kept JOIN items ON items.id = item_id WHERE uploaded_at IS NULL'))!;
  const TOLD = ['kept WHERE uploaded_at IS NOT NULL AND changes > 0', 'trips WHERE changes > 0', 'hidden_areas WHERE changes > 0', 'removed'];
  const { changes } = (await db.getFirstAsync<{ changes: number }>(`SELECT ${TOLD.map(from => `EXISTS (SELECT 1 FROM ${from})`).join(' OR ')} AS changes`))!;
  return { ...memories, changes: !!changes };
}

/** Then there is no use in asking the account. */
export const isOffline = () => connection === 'none';

/** Large files use only the connections that the user allows. */
export const mayUseNow = () => connection === 'wifi' || (connection === 'mobile' && getSettings().uploadOnMobile);

/** What is new in the account, and the small pictures of it. A problem here does not stop uploading. */
async function receive(check: Check) {
  try {
    if (look) {
      await readAccount(check);
      look = false;
      const { account, accountRead } = getSettings();
      if (account && accountRead !== account.id) {
        saveSettings({ accountRead: account.id });
        // Until now the screens waited. See library.ts.
        photosChanged();
      }
      await news();
      // A trip that ended because of one from another phone, or what had to wait for a trip.
      await tellChanges(check);
    }
    show({ comingWaitsFor: mayUseNow() ? null : 'wifi' });
    if (!(await receivePictures(check, mayUseNow, () => getSettings().uploadOnMobile, news)) && mayUseNow()) later();
  } catch (error) {
    if (!(error instanceof Failure)) throw error;
    console.warn('The account could not be read', error.message);
    later();
  }
}

const time = (at: number | null) => (at == null ? null : new Date(at).toISOString());
const placeOf = ({ my_lat, my_lng, my_town_id, my_town, my_trip, trip }: Place) => ({ my_lat, my_lng, my_town_id, my_town, my_trip: trip, no_trip: my_trip === 0 });

async function send(item: Waiting, check: Check) {
  const { item_id, kept_at, video, seconds, lat, lng, town_id, town, preview } = item;
  const mine = 'item_id = ? AND kept_at = ?';
  const isThere = async () => !!(await (await database()).getFirstAsync(`SELECT 1 FROM kept WHERE ${mine}`, item_id, kept_at));

  const small = `${PhotoIndex.previewFolder.replace(/\/$/, '')}/${preview}`;
  let file: UploadFile;
  try {
    // When the original is gone, the small copy is all that is left.
    file = await PhotoIndex.prepareUpload(nameOf(item), item.phone_id ?? small, small);
  } catch (error) {
    console.warn('The file could not be prepared', error);
    throw new Failure('file');
  }
  check();
  // Of a video, the small copy is a picture.
  const isVideo = !!video && file.type.startsWith('video/');
  const started = await read(await callServer<Started>('start-upload', {
    id: item.memory_id, fingerprint: file.fingerprint, video: isVideo, taken_at: time(item.taken_at), kept_at: time(kept_at),
    width: Math.max(1, item.width), height: Math.max(1, item.height), seconds: isVideo ? seconds : 0,
    lat, lng, town_id, town, ...placeOf(item), type: file.type, bytes: file.bytes, small_bytes: file.smallBytes,
  }));
  // Another phone can have kept the same file before. Then this is the same memory.
  const double = await write(async txn => {
    // The account hears about a trip that it does not have yet when it has it.
    const other = item.trip_waits || (started.id !== item.memory_id && (item.my_lat != null || item.my_trip != null)) ? 1 : 0;
    const { changes } = await txn.runAsync(`UPDATE kept SET memory_id = ?, changes = changes + ? WHERE ${mine}`, started.id, other, item_id, kept_at);
    if (!changes) await txn.runAsync('INSERT OR IGNORE INTO removed (id) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM kept WHERE memory_id = ?)', started.id, started.id);
    // It came back from the account too, and the app did not see that it is the same. Here is the photo itself, so this one stays.
    const twice = changes ? await txn.getFirstAsync<{ item_id: number; preview: string }>('SELECT item_id, preview FROM kept JOIN items ON items.id = item_id WHERE memory_id = ? AND item_id != ? AND phone_id IS NULL AND account_bytes IS NOT NULL', started.id, item_id) : null;
    if (!twice) return null;
    await txn.runAsync('DELETE FROM kept WHERE item_id = ?', twice.item_id);
    await txn.runAsync('DELETE FROM items WHERE id = ?', twice.item_id);
    return twice;
  });
  if (double) {
    await deletePreviews([double.preview]);
    // The place that the user chose on the other phone comes with the next round.
    look = again = true;
    photosChanged();
  }

  if (!started.uploaded) {
    const { original } = started;
    const parts = !original ? [] : 'url' in original ? [{ url: original.url, from: 0, bytes: file.bytes, type: original.type }] : original.parts.map(({ url, number, bytes }) => ({ url, from: (number - 1) * started.part_size, bytes, type: null }));
    let done = file.bytes - parts.reduce((sum, { bytes }) => sum + bytes, 0);
    const put = async (link: string, from: string, start: number, bytes: number, type: string | null) => {
      // The user can remove it while it is on its way.
      if (!(await isThere())) return false;
      check();
      const { uploadOnMobile } = getSettings();
      if (connection === 'mobile' && !uploadOnMobile) throw new Stop('No Wi-Fi');
      if (kept_at > until()) throw new Stop('The user turned it off');
      let status;
      try {
        status = await PhotoIndex.sendFile(link, from, start, bytes, type, uploadOnMobile);
      } catch (error) {
        console.warn('Sending stopped', error);
        throw new Stop('The connection was lost');
      }
      if (status !== 200) throw new Failure(`The storage answered ${status}`);
      return true;
    };
    show({ sending: { itemId: item_id, done: done / file.bytes } });
    if (started.small && !(await put(started.small.url, small, 0, file.smallBytes, started.small.type))) return;
    for (const { url, from, bytes, type } of parts) {
      if (!(await put(url, file.file, from, bytes, type))) return;
      done += bytes;
      show({ sending: { itemId: item_id, done: done / file.bytes } });
    }
    await read(await callServer('finish-upload', { id: started.id }));
  }
  await write(txn => txn.runAsync(`UPDATE kept SET uploaded_at = ?, tries = 0 WHERE ${mine}`, Date.now(), item_id, kept_at));
}

/** What the user removed or changed goes first. It is little, so it also goes without Wi-Fi. */
async function tellChanges(check: Check) {
  const db = await database();
  /** One that the server refuses waits for the next round, and does not stop the others. */
  const told = async (answer: Answer<true>) => {
    try {
      await read(answer);
    } catch (error) {
      if (error instanceof Failure) return false;
      throw error;
    }
    check();
    return true;
  };
  for (const { id, what } of await db.getAllAsync<{ id: string; what: string }>('SELECT id, what FROM removed')) {
    if (!(await told(await removeRow(what, id)))) continue;
    await write(async txn => {
      await txn.runAsync('DELETE FROM removed WHERE id = ?', id);
      // Now there can be room for one that did not fit.
      await txn.runAsync("UPDATE kept SET problem = NULL WHERE problem = 'full'");
    });
  }
  await tellTripsAndAreas(told);
  const changed = await db.getAllAsync<Place & { item_id: number; memory_id: string; changes: number }>(`SELECT item_id, memory_id, kept.changes, ${MINE} FROM ${KEPT} WHERE kept.changes > 0 AND uploaded_at IS NOT NULL AND saved IS NOT 0`);
  for (const item of changed) {
    if (!(await told(await changeMemory(item.memory_id, placeOf(item))))) continue;
    // The user can have changed it again in the meantime.
    await write(txn => txn.runAsync('UPDATE kept SET changes = 0 WHERE item_id = ? AND changes = ?', item.item_id, item.changes));
  }
}
