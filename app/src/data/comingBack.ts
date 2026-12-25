import PhotoIndex from '../../modules/photo-index';
import { Failure, read, Stop, type Check } from './answers';
import { database, write } from './database';
import { joinMemories } from './joining';
import { changed } from './photos';
import { isAccountThere, openFiles, readAccountAreas, readAccountTrips, readMemories, type AccountMemory } from './server';
import { isSomethingGone, takeTripsAndAreas } from './tripsAndAreas';

// Brings what is in the account to this phone: first the hidden areas, the trips and the list of memories together, and
// then the small pictures. The full photo or video comes only when the user opens it.

type Mine = { my_lat: number | null; my_lng: number | null; my_town_id: string | null; my_town: string | null; my_trip: number | null };
type Here = Mine & { item_id: number; memory_id: string; preview: string; phone_id: string | null; uploaded_at: number | null; changes: number; video: number };
const HERE = 'SELECT item_id, memory_id, preview, phone_id, uploaded_at, changes, video, my_lat, my_lng, my_town_id, my_town, my_trip FROM kept JOIN items ON items.id = item_id';

/** Adds what is new in the account, changes what was changed on another phone, and takes away what was removed there. */
export async function readAccount(check: Check) {
  const memories = await read(await readMemories());
  // These come later than the memories, so no memory can be in a trip or a hidden area that is not in here.
  const [trips, hidden_areas] = await Promise.all([readAccountTrips(), readAccountAreas()]);
  const lists = { trips: await read(trips), hidden_areas: await read(hidden_areas) };
  check();
  const known = new Set(memories.map(({ id }) => id));
  const isGone = ({ uploaded_at, memory_id }: Here) => uploaded_at != null && !known.has(memory_id);
  // An account that was deleted a moment ago looks empty. Then the memories on this phone must stay.
  const db = await database();
  if ((await db.getAllAsync<Here>(HERE)).some(isGone) || (await isSomethingGone(db, lists))) await read(await isAccountThere());
  check();

  const previews: string[] = [];
  // All of it at once, so nothing from a hidden area ever shows.
  const news = await write(async txn => {
    let others = await takeTripsAndAreas(txn, lists);
    const tripIds = new Map((await txn.getAllAsync<{ id: number; account_id: string }>('SELECT id, account_id FROM trips')).map(({ id, account_id }) => [account_id, id]));
    /** As in items: 0 for no trip, and empty when the date decides. */
    const tripOf = ({ my_trip, no_trip }: AccountMemory) => (no_trip ? 0 : tripIds.get(my_trip ?? '') ?? null);
    const isOther = (row: Here, memory: AccountMemory) => MINE.some(name => row[name] !== memory[name]) || row.my_trip !== tripOf(memory) || row.video !== videoOf(row, memory);
    const here = await txn.getAllAsync<Here>(HERE);
    // The user can have removed one a moment ago.
    const skip = new Set([...here.map(({ memory_id }) => memory_id), ...(await txn.getAllAsync<{ id: string }>('SELECT id FROM removed')).map(({ id }) => id)]);
    const added = memories.filter(({ id }) => !skip.has(id));
    for (const memory of added) {
      const { lastInsertRowId } = await txn.runAsync(
        `INSERT INTO items (video, taken_at, width, height, seconds, lat, lng, town_id, town, my_lat, my_lng, my_town_id, my_town, my_trip, unreadable, is_new)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
        Number(memory.video), memory.taken_at && Date.parse(memory.taken_at), memory.width, memory.height, memory.seconds,
        memory.lat, memory.lng, memory.town_id, memory.town, memory.my_lat, memory.my_lng, memory.my_town_id, memory.my_town, tripOf(memory),
      );
      await txn.runAsync("INSERT INTO kept (item_id, kept_at, preview, memory_id, uploaded_at, account_bytes) VALUES (?, ?, '', ?, ?, ?)", lastInsertRowId, Date.parse(memory.kept_at), memory.id, Date.now(), memory.bytes);
    }

    const byId = new Map(memories.map(memory => [memory.id, memory]));
    for (const row of here) {
      const memory = byId.get(row.memory_id);
      // What the user did on this phone, and the account does not know yet, wins.
      if (memory && row.uploaded_at != null && !row.changes && isOther(row, memory)) {
        await txn.runAsync(
          'UPDATE items SET my_lat = ?, my_lng = ?, my_town_id = ?, my_town = ?, my_trip = ?, video = ? WHERE id = ?',
          memory.my_lat, memory.my_lng, memory.my_town_id, memory.my_town, tripOf(memory), videoOf(row, memory), row.item_id,
        );
        // It came from the account, so there is nothing to tell.
        await txn.runAsync('UPDATE kept SET changes = 0 WHERE item_id = ?', row.item_id);
        others += 1;
      }
      if (isGone(row)) {
        previews.push(row.preview);
        await txn.runAsync('DELETE FROM kept WHERE item_id = ?', row.item_id);
        await txn.runAsync('DELETE FROM removed WHERE id = ?', row.memory_id);
        await txn.runAsync('DELETE FROM items WHERE id = ? AND phone_id IS NULL', row.item_id);
        others += 1;
      }
    }
    if (added.length) await joinMemories(txn);
    return added.length + others;
  });
  if (news) changed();
  await deletePreviews(previews);
}

/** When only a picture of a video was left, the account has a picture. */
const videoOf = ({ phone_id, video }: Here, memory: AccountMemory) => (phone_id ? video : Number(memory.video));
const MINE = ['my_lat', 'my_lng', 'my_town_id', 'my_town'] as const;

/** An empty name would be the whole folder. */
export const deletePreviews = (names: string[]) => Promise.all(names.filter(Boolean).map(name => PhotoIndex.deletePreview(name).catch(() => {})));

/** A link works for an hour, so not too many at a time. */
const LINKS = 40;
const AT_ONCE = 4;
/** After this many failures one after another, the others would fail too. */
const GIVE_UP = 5;
/** Reading the library again takes a moment, so the screens show several new pictures at once. */
const SHOW_EVERY = 1500;

/** Gets the small pictures, the newest first. `may`: the phone may use this connection. Returns false when some did not come. */
export async function receivePictures(check: Check, may: () => boolean, mobile: () => boolean, onStep: () => Promise<void>) {
  const db = await database();
  const tried = new Set<number>();
  let shownAt = Date.now();
  let fresh = false;
  const show = () => {
    if (!fresh) return;
    fresh = false;
    shownAt = Date.now();
    changed();
  };
  try {
    while (may()) {
      const missing = await db.getAllAsync<{ item_id: number; memory_id: string }>("SELECT item_id, memory_id FROM kept JOIN items ON items.id = item_id WHERE preview = '' ORDER BY taken_at DESC");
      const next = missing.filter(({ item_id }) => !tried.has(item_id)).slice(0, LINKS);
      if (!next.length) return !missing.length;
      next.forEach(({ item_id }) => tried.add(item_id));
      const { links } = await read(await openFiles(next.map(({ memory_id }) => memory_id), 'small'));
      let failures = 0;
      const work = async () => {
        for (let one = next.shift(); one && may(); one = next.shift()) {
          const { item_id, memory_id } = one;
          // It was removed on another phone.
          if (!links[memory_id]) continue;
          let preview;
          try {
            preview = await PhotoIndex.receivePreview(links[memory_id], mobile());
            failures = 0;
          } catch (error) {
            console.warn('A picture did not come', error);
            if (++failures >= GIVE_UP) throw new Stop('The pictures do not come');
            continue;
          }
          const { changes } = await write(txn => txn.runAsync("UPDATE kept SET preview = ? WHERE item_id = ? AND memory_id = ? AND preview = ''", preview, item_id, memory_id));
          if (!changes) await deletePreviews([preview]);
          fresh = true;
          await onStep();
          if (Date.now() - shownAt > SHOW_EVERY) show();
          check();
        }
      };
      // Every one must have ended before the next round starts.
      const ended = await Promise.allSettled(Array.from({ length: AT_ONCE }, work));
      const stopped = ended.find(result => result.status === 'rejected');
      if (stopped) throw stopped.reason;
    }
    return true;
  } finally {
    show();
  }
}

/** A link to the full photo or video of a memory. */
async function linkTo(memory: string) {
  const { links } = await read(await openFiles([memory], 'original'));
  if (!links[memory]) throw new Failure('gone');
  return links[memory];
}

/** The full photo from the account, as a file on this phone with the long side near `size`. One that was opened before also comes without the internet. Null when it does not come. */
export async function pictureFromAccount(memory: string, size: number, { offline, mobile }: { offline: boolean; mobile: boolean }) {
  try {
    const before = await PhotoIndex.accountPicture(memory, null, size, mobile);
    return before || offline ? before : await PhotoIndex.accountPicture(memory, await linkTo(memory), size, mobile);
  } catch (error) {
    console.warn('A photo did not come from the account', error);
    return null;
  }
}

/** An address that a video player can open. It loads only what it plays. */
export const videoFromAccount = linkTo;
