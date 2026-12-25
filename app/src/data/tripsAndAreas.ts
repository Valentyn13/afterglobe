import type { SQLiteDatabase } from 'expo-sqlite';
import { database, write } from './database';
import { saveRow, type AccountArea, type AccountTrip, type Answer } from './server';

// Trips and hidden areas are in the account too, so they are the same on every phone. They are little, so they go at
// once: without Wi-Fi, and also when memories wait for the user. What was removed goes in uploads.ts.

type Row = { id: number; account_id: string; /** The account has it. */ saved: number; /** What the account does not know yet. */ changes: number };
type Value = string | number | null;
type Rows = { hidden_areas: { name: string; lat: number; lng: number; meters: number }; trips: { name: string; from: number; until: number | null } };
type InAccount = { hidden_areas: AccountArea; trips: AccountTrip };
export type Lists = { [Table in keyof Rows]: InAccount[Table][] };

const time = (at: number) => new Date(at).toISOString();

/** How each one is saved here and there. `added`: more columns with their values, only for a new one. */
const KINDS: { [Table in keyof Rows]: { columns: string[]; here: (row: InAccount[Table]) => Value[]; there: (row: Rows[Table]) => Omit<InAccount[Table], 'id'>; added: [string, () => Value][] } } = {
  hidden_areas: {
    columns: ['name', 'lat', 'lng', 'meters'],
    here: ({ name, lat, lng, meters }) => [name, lat, lng, meters],
    there: ({ name, lat, lng, meters }) => ({ name, lat, lng, meters }),
    added: [],
  },
  trips: {
    columns: ['name', '"from"', 'until'],
    here: ({ name, starts_at, ends_at }) => [name, Date.parse(starts_at), ends_at && Date.parse(ends_at)],
    there: ({ name, from, until }) => ({ name, starts_at: time(from), ends_at: until == null ? null : time(until) }),
    added: [['asked_at', Date.now]],
  },
};

/** Tells the account what is new or changed here. `told` says if the account took it. */
export async function tellTripsAndAreas(told: (answer: Answer<true>) => Promise<boolean>) {
  await tell('hidden_areas', told);
  await tell('trips', told);
}

async function tell<Table extends keyof Rows>(table: Table, told: (answer: Answer<true>) => Promise<boolean>) {
  const db = await database();
  for (;;) {
    const rows = await db.getAllAsync<Row & Rows[Table]>(`SELECT * FROM ${table} WHERE changes > 0 ORDER BY saved DESC, id`);
    let done = 0;
    for (const row of rows) {
      if (!(await told(await saveRow(table, row.account_id, KINDS[table].there(row), !row.saved)))) continue;
      // The user can have changed it again in the meantime.
      await write(txn => txn.runAsync(`UPDATE ${table} SET saved = 1, changes = iif(changes = ?, 0, changes) WHERE id = ?`, row.changes, row.id));
      done += 1;
    }
    // The account refuses a trip on days of another one. When that one has just moved, there is room now.
    if (!done || done === rows.length) return;
  }
}

/** Trips and hidden areas that were in the account before, and are not in these lists. */
export async function isSomethingGone(db: SQLiteDatabase, lists: Lists) {
  const known = JSON.stringify([...lists.hidden_areas, ...lists.trips].map(({ id }) => id));
  return !!(await db.getFirstAsync('SELECT 1 FROM (SELECT account_id FROM trips WHERE saved UNION ALL SELECT account_id FROM hidden_areas WHERE saved) WHERE account_id NOT IN (SELECT value FROM json_each(?))', known));
}

/** Makes this phone the same as the account. What the user did here, and the account does not know yet, wins. Returns how much is different now. */
export async function takeTripsAndAreas(txn: SQLiteDatabase, lists: Lists) {
  return (await take(txn, 'hidden_areas', lists.hidden_areas)) + (await take(txn, 'trips', lists.trips)) + (await endOlderTrips(txn));
}

async function take<Table extends keyof Rows>(txn: SQLiteDatabase, table: Table, there: InAccount[Table][]) {
  const { columns, here, added } = KINDS[table];
  const mine = new Map((await txn.getAllAsync<Row>(`SELECT id, account_id, saved, changes FROM ${table}`)).map(row => [row.account_id, row]));
  const removed = new Set((await txn.getAllAsync<{ id: string }>('SELECT id FROM removed')).map(({ id }) => id));
  let news = 0;
  for (const row of there) {
    const known = mine.get(row.id);
    mine.delete(row.id);
    const values = here(row);
    if (!known) {
      if (removed.has(row.id)) continue;
      const names = [...columns, ...added.map(([name]) => name), 'account_id', 'saved', 'changes'];
      await txn.runAsync(`INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`, ...values, ...added.map(([, value]) => value()), row.id, 1, 0);
      news += 1;
    } else if (!known.changes) {
      const { changes } = await txn.runAsync(`UPDATE ${table} SET ${columns.map(name => `${name} = ?`).join(', ')} WHERE id = ? AND (${columns.map(name => `${name} IS NOT ?`).join(' OR ')})`, ...values, known.id, ...values);
      // It came from the account, so there is nothing to tell.
      if (changes) await txn.runAsync(`UPDATE ${table} SET changes = 0 WHERE id = ?`, known.id);
      news += changes;
    }
  }
  // Removed on another phone.
  for (const { id, account_id, saved } of mine.values()) {
    if (!saved) continue;
    if (table === 'trips') {
      // The account has already taken its memories out, so this is no change to tell.
      const inIt = JSON.stringify((await txn.getAllAsync<{ id: number }>('SELECT id FROM items WHERE my_trip = ?', id)).map(item => item.id));
      await txn.runAsync('UPDATE items SET my_trip = NULL WHERE my_trip = ?', id);
      await txn.runAsync('UPDATE kept SET changes = changes - 1 WHERE item_id IN (SELECT value FROM json_each(?))', inIt);
    }
    await txn.runAsync(`DELETE FROM ${table} WHERE id = ?`, id);
    await txn.runAsync('DELETE FROM removed WHERE id = ?', account_id);
    news += 1;
  }
  return news;
}

/** Only one trip can be active. When two phones have started one, the newer one ends the other, as on one phone. */
async function endOlderTrips(txn: SQLiteDatabase) {
  const { changes } = await txn.runAsync(`UPDATE trips SET until = newest FROM (SELECT max("from") AS newest FROM trips WHERE until IS NULL) WHERE until IS NULL AND "from" < newest`);
  return changes;
}
