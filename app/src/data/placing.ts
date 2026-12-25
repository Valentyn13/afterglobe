import { areaAt, readAreas, type Area, type Place } from './areas';
import { database, PLACE, write } from './database';
import { changed } from './photos';
import { townAt } from './towns';

// What the user says about places. It changes only Afterglobe, never the photos.

const IDS = 'id IN (SELECT value FROM json_each(?))';
/** A kept memory always needs a place. */
const CAN_LOSE = '(lat IS NOT NULL OR id NOT IN (SELECT item_id FROM kept))';

/** The places that the user had chosen before. */
export type Before = { id: number; my_lat: number | null; my_lng: number | null; my_town_id: string | null; my_town: string | null }[];

/** The user has chosen where these are. It wins over the place in the photo, now and after every later check. Returns what undoPlace needs. */
export async function setPlace(ids: number[], { lat, lng }: Place): Promise<Before> {
  const town = townAt(lat, lng);
  const wanted = JSON.stringify(ids);
  const before = await write(async txn => {
    const old = await txn.getAllAsync<Before[number]>(`SELECT id, my_lat, my_lng, my_town_id, my_town FROM items WHERE ${IDS}`, wanted);
    // The user has seen them, so they are not new.
    await txn.runAsync(`UPDATE items SET my_lat = ?, my_lng = ?, my_town_id = ?, my_town = ?, is_new = 0 WHERE ${IDS}`, lat, lng, town.id, town.name, wanted);
    return old;
  });
  changed();
  return before;
}

export async function undoPlace(before: Before) {
  await write(async txn => {
    for (const { id, my_lat, my_lng, my_town_id, my_town } of before) {
      await txn.runAsync(`UPDATE items SET my_lat = ?, my_lng = ?, my_town_id = ?, my_town = ? WHERE id = ? AND (? IS NOT NULL OR ${CAN_LOSE})`, my_lat, my_lng, my_town_id, my_town, id, my_lat);
    }
  });
  changed();
}

/** Back to the place in the photo, or to Unplaced. Returns the hidden area that they are in now, if any. */
export async function clearPlace(ids: number[]): Promise<Area | undefined> {
  const wanted = JSON.stringify(ids);
  await write(txn => txn.runAsync(`UPDATE items SET my_lat = NULL, my_lng = NULL, my_town_id = NULL, my_town = NULL WHERE ${IDS} AND ${CAN_LOSE}`, wanted));
  changed();
  const db = await database();
  const areas = await readAreas(db);
  const places = await db.getAllAsync<{ lat: number | null; lng: number }>(`SELECT ${PLACE} FROM items WHERE ${IDS}`, wanted);
  for (const { lat, lng } of places) {
    const area = lat == null ? undefined : areaAt(areas, { lat, lng });
    if (area) return area;
  }
}

/** Adds an area, or changes the one with this id. */
export async function saveArea({ id, name, lat, lng, meters }: Omit<Area, 'id'> & { id?: number }) {
  await write(async txn => {
    const { changes } = await txn.runAsync('UPDATE hidden_areas SET name = ?, lat = ?, lng = ?, meters = ? WHERE id = ?', name, lat, lng, meters, id ?? null);
    // It can also be gone, because the user removed it on another phone.
    if (!changes) await txn.runAsync('INSERT INTO hidden_areas (name, lat, lng, meters) VALUES (?, ?, ?, ?)', name, lat, lng, meters);
  });
  changed();
}

/** Its photos show again. */
export async function removeArea(id: number) {
  await write(txn => txn.runAsync('DELETE FROM hidden_areas WHERE id = ?', id));
  changed();
}
