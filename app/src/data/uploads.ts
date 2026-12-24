import PhotoIndex, { type UploadFile } from '../../modules/photo-index';
import { checkAccount } from './account';
import { database, write } from './database';
import { callServer, changeMemory, removeMemory, type Answer } from './server';
import { getSettings } from './settings';
import { createStore } from './store';

// Sends kept memories to the account: first the server gives links, then the phone sends the files straight to the
// storage, and only when the server has seen all of them, the memory counts as saved.

export const uploadStatus = createStore<{
  /** The memory that is on its way, and how much of it has arrived, from 0 to 1. */
  sending: { itemId: number; done: number } | null;
  /** Why nothing is sent now, although something waits. */
  waitsFor: 'wifi' | 'internet' | null;
  /** Goes up when a memory is saved or fails. */
  version: number;
}>({ sending: null, waitsFor: null, version: 0 });

const show = (change: Partial<ReturnType<typeof uploadStatus.get>>) => uploadStatus.set(change);
const news = () => show({ version: uploadStatus.get().version + 1 });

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

type Place = { my_lat: number | null; my_lng: number | null; my_town_id: string | null; my_town: string | null; my_trip: number | null };
type Waiting = Place & {
  item_id: number; memory_id: string; kept_at: number; preview: string; tries: number;
  phone_id: string | null; video: number; taken_at: number | null; width: number; height: number; seconds: number;
  lat: number | null; lng: number | null; town_id: string | null; town: string | null;
};

const MINE = 'my_lat, my_lng, my_town_id, my_town, my_trip';

/** Ends this round. The rest waits for the next one. */
class Stop extends Error {}
/** Something is wrong with this memory. The others can go on. */
class Failure extends Error {}

let running: Promise<void> | undefined;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Sends everything that waits. While it runs, a second call only makes it look once more at the end. */
export function upload(now: Connection = connection): Promise<void> {
  connection = now;
  again = true;
  clearTimeout(timer);
  running ??= (async () => {
    try {
      while (again) {
        again = false;
        await round();
      }
    } catch (error) {
      if (!(error instanceof Stop)) console.warn('Uploading stopped', error);
      later();
    } finally {
      running = undefined;
      show({ sending: null });
    }
  })();
  return running;
}

function later() {
  clearTimeout(timer);
  timer = setTimeout(upload, TRY_AGAIN);
}

/** The user wants the ones that failed to be tried again. */
export async function tryAgain() {
  await write(txn => txn.runAsync('UPDATE kept SET problem = NULL, tries = 0 WHERE uploaded_at IS NULL'));
  news();
  return upload();
}

const nameOf = ({ item_id, kept_at }: Pick<Waiting, 'item_id' | 'kept_at'>) => `${item_id}-${Math.round(kept_at)}`;

async function round() {
  const { account, firstLaunchDone } = getSettings();
  if (!account || !firstLaunchDone) return;
  /** The user can log out, or leave the Wi-Fi, at any moment. */
  const check = () => {
    if (getSettings().account?.id !== account.id) throw new Stop('The user has logged out');
    if (connection === 'none') throw new Stop('No internet');
  };
  const db = await database();
  const count = async (sql: string) => (await db.getFirstAsync<{ n: number }>(`SELECT count(*) AS n FROM ${sql}`))!.n;
  const waiting = 'kept WHERE uploaded_at IS NULL AND problem IS NULL';

  if (connection === 'none') return show({ waitsFor: (await count(waiting)) ? 'internet' : null });
  await tellChanges(check);

  /** Each memory gets one chance in a round. */
  const seen = new Set<number>();
  for (;;) {
    const { autoUpload, uploadOnMobile } = getSettings();
    const noWifi = connection === 'mobile' && !uploadOnMobile;
    show({ waitsFor: noWifi && autoUpload && (await count(waiting)) ? 'wifi' : null });
    if (noWifi || !autoUpload) return;
    // The ones that failed before go last, so they never block the others.
    const all = await db.getAllAsync<Waiting>(`SELECT item_id, memory_id, kept_at, preview, tries, phone_id, video, taken_at, width, height, seconds, lat, lng, town_id, town, ${MINE} FROM kept JOIN items ON items.id = item_id WHERE uploaded_at IS NULL AND problem IS NULL ORDER BY tries, kept_at`);
    await PhotoIndex.clearUploads(all.map(nameOf));
    const next = all.find(({ item_id }) => !seen.has(item_id));
    if (!next) {
      if (all.length) later();
      return;
    }
    seen.add(next.item_id);
    show({ sending: { itemId: next.item_id, done: 0 } });
    try {
      await send(next, check);
    } catch (error) {
      if (!(error instanceof Failure)) throw error;
      const problem = FINAL.includes(error.message) ? error.message : next.tries + 1 >= TRIES ? 'failed' : null;
      console.warn('A memory could not be uploaded', error.message);
      await write(txn => txn.runAsync('UPDATE kept SET tries = tries + 1, problem = ? WHERE item_id = ? AND kept_at = ?', problem, next.item_id, next.kept_at));
      if (problem) news();
    }
    show({ sending: null });
    check();
    await tellChanges(check);
  }
}

/** What the server said, or the right error. */
async function read<T>(answer: Answer<T>): Promise<T> {
  if (answer.problem === undefined) return answer.data;
  if (answer.problem === 'login') await checkAccount();
  if (answer.problem === 'login' || answer.problem === 'offline') throw new Stop(answer.problem);
  throw new Failure(answer.problem);
}

const time = (at: number | null) => (at == null ? null : new Date(at).toISOString());
/** The account does not know the trips yet, only that the user took a photo out of its trip. */
const placeOf = ({ my_lat, my_lng, my_town_id, my_town, my_trip }: Place) => ({ my_lat, my_lng, my_town_id, my_town, no_trip: my_trip === 0 });

async function send(item: Waiting, check: () => void) {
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
  await write(async txn => {
    const other = started.id !== item.memory_id && (item.my_lat != null || item.my_trip != null) ? 1 : 0;
    const { changes } = await txn.runAsync(`UPDATE kept SET memory_id = ?, changes = changes + ? WHERE ${mine}`, started.id, other, item_id, kept_at);
    if (!changes) await txn.runAsync('INSERT OR IGNORE INTO removed SELECT ? WHERE NOT EXISTS (SELECT 1 FROM kept WHERE memory_id = ?)', started.id, started.id);
  });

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
    if (started.small && !(await put(started.small.url, small, 0, file.smallBytes, started.small.type))) return;
    for (const { url, from, bytes, type } of parts) {
      show({ sending: { itemId: item_id, done: done / file.bytes } });
      if (!(await put(url, file.file, from, bytes, type))) return;
      done += bytes;
    }
    await read(await callServer('finish-upload', { id: started.id }));
  }
  await write(txn => txn.runAsync(`UPDATE kept SET uploaded_at = ?, tries = 0 WHERE ${mine}`, Date.now(), item_id, kept_at));
  news();
}

/** What the user removed or changed goes first. It is little, so it also goes without Wi-Fi. */
async function tellChanges(check: () => void) {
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
  for (const { id } of await db.getAllAsync<{ id: string }>('SELECT id FROM removed')) {
    if (!(await told(await removeMemory(id)))) continue;
    await write(async txn => {
      await txn.runAsync('DELETE FROM removed WHERE id = ?', id);
      // Now there can be room for one that did not fit.
      await txn.runAsync("UPDATE kept SET problem = NULL WHERE problem = 'full'");
    });
  }
  const changed = await db.getAllAsync<Place & { item_id: number; memory_id: string; changes: number }>(`SELECT item_id, memory_id, changes, ${MINE} FROM kept JOIN items ON items.id = item_id WHERE changes > 0 AND uploaded_at IS NOT NULL`);
  for (const item of changed) {
    if (!(await told(await changeMemory(item.memory_id, placeOf(item))))) continue;
    // The user can have changed it again in the meantime.
    await write(txn => txn.runAsync('UPDATE kept SET changes = 0 WHERE item_id = ? AND changes = ?', item.item_id, item.changes));
  }
}
