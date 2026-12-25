import type { SQLiteDatabase } from 'expo-sqlite';
import { write } from './database';
import { DAY, formatPeriod } from './dates';
import type { Item } from './library';
import { changed } from './photos';
import { text } from '../text';

// A trip is a name and a period. The date of a photo decides if it belongs, unless the user chose something else.

/** `until` is not included. Null while the trip is active. Both are exact moments, so another time zone changes nothing. */
export type Trip = { id: number; name: string; from: number; until: number | null };
/** A trip with everything in it that the app may show, from new to old. */
export type TripWithItems = Trip & { items: Item[]; kept: number; /** When the user last said that it is still going on. */ askedAt: number };

/** In the database, for a photo that the user took out of its trip. */
const NONE = 0;
/** After this long, the app asks if an active trip is still going on. */
export const ASK_AFTER = 14 * DAY;

type Row = Trip & { asked_at: number };
const ROWS = 'SELECT id, name, "from", until, asked_at FROM trips ORDER BY until IS NULL DESC, "from" DESC';
/** The active one first, and then from new to old. */
export const readTrips = async (db: SQLiteDatabase) => (await db.getAllAsync<Row>(ROWS)).map(({ asked_at: askedAt, ...trip }) => ({ ...trip, askedAt }));

/** The trip that a photo belongs to. `mine` is what the user chose, or null. */
export function tripAt<T extends Trip>(trips: T[], takenAt: number | null, mine: number | null): T | undefined {
  if (mine != null) return trips.find(({ id }) => id === mine);
  if (takenAt == null) return undefined;
  return trips.find(({ from, until }) => takenAt >= from && (until == null || takenAt < until));
}

const end = ({ until }: Pick<Trip, 'until'>) => until ?? Infinity;
const overlap = (a: Pick<Trip, 'from' | 'until'>, b: Pick<Trip, 'from' | 'until'>) => a.from < end(b) && b.from < end(a);

/** Two trips with some of the same days. That happens only when the user made them on two phones, and the account takes only one. */
export function clashIn<T extends Trip>(trips: T[]): [T, T] | undefined {
  for (const trip of trips) {
    const other = trips.find(one => one !== trip && overlap(one, trip));
    if (other) return [trip, other];
  }
}

export type Saved = { id: number; clash?: undefined } | { id?: undefined; clash: Trip };

/**
 * Adds a trip, or changes the one with this id. Trips never overlap: when they would, nothing is saved, and `clash` is
 * the other one. A new trip that is still going on ends the active one, because only one can be active.
 */
export async function saveTrip({ id, name, from, until }: Omit<Trip, 'id'> & { id?: number }): Promise<Saved> {
  const saved = await write(async (txn): Promise<Saved> => {
    const others = (await readTrips(txn)).filter(trip => trip.id !== id);
    const active = id == null && until == null ? others.find(trip => trip.until == null && trip.from < from) : undefined;
    const clash = others.find(trip => trip !== active && overlap(trip, { from, until }));
    if (clash) return { clash };
    if (active) await txn.runAsync('UPDATE trips SET until = ? WHERE id = ?', from, active.id);
    if (id != null) {
      await txn.runAsync('UPDATE trips SET name = ?, "from" = ?, until = ?, asked_at = ? WHERE id = ?', name, from, until, Date.now(), id);
      return { id };
    }
    const { lastInsertRowId } = await txn.runAsync('INSERT INTO trips (name, "from", until, asked_at) VALUES (?, ?, ?, ?)', name, from, until, Date.now());
    return { id: lastInsertRowId };
  });
  changed();
  return saved;
}

/** From now on, new photos do not join it. */
export async function endTrip(id: number) {
  await write(txn => txn.runAsync('UPDATE trips SET until = max(?, "from" + 1) WHERE id = ? AND until IS NULL', Date.now(), id));
  changed();
}

/** The user is still travelling, so the app asks again later. */
export async function stillGoing(id: number) {
  await write(txn => txn.runAsync('UPDATE trips SET asked_at = ? WHERE id = ?', Date.now(), id));
  changed();
}

/** Only the name and the period go. Every photo stays where it is. */
export async function deleteTrip(id: number) {
  await write(async txn => {
    await txn.runAsync('UPDATE items SET my_trip = NULL WHERE my_trip = ?', id);
    await txn.runAsync('DELETE FROM trips WHERE id = ?', id);
  });
  changed();
}

/** The user puts photos in a trip, or with null in none. This wins over the date, also when the days of a trip change. */
export async function setTrip(ids: number[], trip: number | null) {
  await write(txn => txn.runAsync('UPDATE items SET my_trip = ? WHERE id IN (SELECT value FROM json_each(?))', trip ?? NONE, JSON.stringify(ids)));
  changed();
}

/** "Since 24 December", "10 to 18 May" or "10 to 18 May 2025". */
export function formatTrip({ from, until }: Pick<Trip, 'from' | 'until'>, now = Date.now()) {
  const thisYear = new Date(now).getFullYear();
  const days = until == null ? formatPeriod(from, from + 1) : formatPeriod(from, Math.max(until, from + 1));
  const year = new Date(from).getFullYear();
  const says = /\d{4}$/.test(days) || year === thisYear ? days : `${days} ${year}`;
  return until == null ? text.trips.since(says) : says;
}
