import type { SQLiteDatabase } from 'expo-sqlite';
import PhotoIndex from '../../modules/photo-index';
import { database, queue, write } from './database';
import { LIMITS, tooLong, type Used } from './limits';
import { changed } from './photos';
import { townAt } from './towns';

export type Refusal = 'full' | 'long' | 'noPlace';
export type KeepResult = {
  /** Also the ones that were kept before. */
  kept: number[];
  /** No copy could be saved, so these are not kept. The user can try again. */
  failed: number[];
  refused: { id: number; why: Refusal }[];
};

type Row = { phone_id: string | null; video: number; seconds: number; lat: number | null; kept: number };

/** After this many failures one after another, the phone is full or offline, and the rest would fail too. */
const GIVE_UP = 5;

/** Keeping, moving and removing happen one after another, so two of them can't use the last free place. */
const inTurn = queue();

const used = async (db: SQLiteDatabase) =>
  (await db.getFirstAsync<Used>('SELECT count(*) - coalesce(sum(video), 0) AS photos, coalesce(sum(video), 0) AS videos FROM kept JOIN items ON id = item_id'))!;

/** Keeps photos and videos, each with a preview copy inside the app. Keeping one twice changes nothing. */
export const keepAll = (ids: number[], onStep: (done: number) => void = () => {}) =>
  inTurn(async () => {
    const db = await database();
    const result: KeepResult = { kept: [], failed: [], refused: [] };
    let failures = 0;
    try {
      for (const [i, id] of ids.entries()) {
        if (failures === GIVE_UP) {
          result.failed.push(...ids.slice(i));
          break;
        }
        onStep(i);
        const item = await db.getFirstAsync<Row>('SELECT phone_id, video, seconds, items.lat, item_id IS NOT NULL AS kept FROM items LEFT JOIN kept ON item_id = id WHERE id = ?', id);
        const why = item && !item.kept && refusal(item, await used(db));
        if (item?.kept) result.kept.push(id);
        else if (why) result.refused.push({ id, why });
        else {
          const saved = !!item?.phone_id && (await save(id, item.phone_id));
          failures = saved ? 0 : failures + 1;
          result[saved ? 'kept' : 'failed'].push(id);
        }
      }
    } finally {
      changed();
    }
    return result;
  });

function refusal({ video, seconds, lat }: Row, { photos, videos }: Used): Refusal | null {
  if (tooLong({ video: !!video, seconds })) return 'long';
  if (lat == null) return 'noPlace';
  return (video ? videos >= LIMITS.videos : photos >= LIMITS.photos) ? 'full' : null;
}

/** The copy comes first. Without it, nothing is saved as kept. */
async function save(id: number, phoneId: string) {
  let preview: string | undefined;
  try {
    preview = await PhotoIndex.savePreview(phoneId);
    const added = await write(async txn => {
      // The photo can be gone from the phone since the copy was started.
      const { changes } = await txn.runAsync('INSERT INTO kept (item_id, kept_at, preview) SELECT id, ?, ? FROM items WHERE id = ?', Date.now(), preview!, id);
      await txn.runAsync('UPDATE items SET is_new = 0 WHERE id = ?', id);
      return changes > 0;
    });
    if (added) return true;
  } catch (error) {
    console.warn('A photo could not be kept', error);
  }
  if (preview) await PhotoIndex.deletePreview(preview).catch(() => {});
  return false;
}

/** Takes it off the globe. The photo on the phone is never touched. */
export const removeKept = (id: number) =>
  inTurn(async () => {
    const preview = await write(async txn => {
      const kept = await txn.getFirstAsync<{ preview: string }>('SELECT preview FROM kept WHERE item_id = ?', id);
      await txn.runAsync('DELETE FROM kept WHERE item_id = ?', id);
      await txn.runAsync('DELETE FROM items WHERE id = ? AND phone_id IS NULL', id);
      return kept?.preview;
    });
    changed();
    if (preview) await PhotoIndex.deletePreview(preview);
  });

/** Gives kept memories another place. It changes only Afterglobe, not the photos. */
export const moveKept = (ids: number[], lat: number, lng: number) =>
  inTurn(async () => {
    const town = townAt(lat, lng);
    await write(txn => txn.runAsync('UPDATE kept SET lat = ?, lng = ?, town_id = ?, town = ? WHERE item_id IN (SELECT value FROM json_each(?))', lat, lng, town.id, town.name, JSON.stringify(ids)));
    changed();
  });
