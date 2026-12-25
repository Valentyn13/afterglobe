import type { SQLiteDatabase } from 'expo-sqlite';

/** Two phones can round the time of the same photo in another way. */
const ROUNDING = 2;
const SECOND = 1000;

type Pair = { memory: number; photo: number; at: number; photo_at: number; same_bytes: number };

/** Memories from the account without a photo on this phone, each with the photos that look the same. The date decides, so without a date there is none. */
const PAIRS = `SELECT m.id AS memory, p.id AS photo, m.taken_at AS at, p.taken_at AS photo_at, coalesce(p.bytes = kept.account_bytes, 0) AS same_bytes
  FROM kept JOIN items m ON m.id = item_id JOIN items p ON p.taken_at > m.taken_at - ${SECOND} AND p.taken_at < m.taken_at + ${SECOND}
  WHERE kept.account_bytes IS NOT NULL AND m.phone_id IS NULL AND p.phone_id IS NOT NULL AND p.id NOT IN (SELECT item_id FROM kept)
    AND p.video = m.video AND abs(p.seconds - m.seconds) < 0.5
    AND min(p.width, p.height) IN (0, min(m.width, m.height)) AND max(p.width, p.height) IN (0, max(m.width, m.height))`;

/**
 * Finds the photos on this phone that are memories from the account, so nothing shows twice. When it is not sure, for
 * example with two photos from the same moment, both stay: a wrong photo would be worse than one too many.
 */
export async function joinMemories(txn: SQLiteDatabase) {
  const pairs = await txn.getAllAsync<Pair>(PAIRS);
  if (!pairs.length) return;
  const joined = new Set<number>();
  const join = async ({ memory, photo }: Pair) => {
    joined.add(memory).add(photo);
    await take(txn, memory, photo);
  };
  /** Only pairs in which neither side fits anything else. */
  const joinSure = async (fits: (pair: Pair) => boolean) => {
    const left = pairs.filter(pair => fits(pair) && !joined.has(pair.memory) && !joined.has(pair.photo));
    const times = new Map<number, number>();
    for (const { memory, photo } of left) [memory, photo].forEach(id => times.set(id, (times.get(id) ?? 0) + 1));
    for (const pair of left) if (times.get(pair.memory) === 1 && times.get(pair.photo) === 1) await join(pair);
  };
  const sameTime = ({ at, photo_at }: Pair) => Math.abs(at - photo_at) <= ROUNDING;
  // The same file, also when the phone has it twice.
  for (const pair of pairs) if (pair.same_bytes && sameTime(pair) && !joined.has(pair.memory) && !joined.has(pair.photo)) await join(pair);
  await joinSure(sameTime);
  // Some phones know only the second in which a photo was taken.
  await joinSure(({ at, photo_at }) => (at % SECOND === 0 || photo_at % SECOND === 0) && Math.floor(at / SECOND) === Math.floor(photo_at / SECOND));
}

const FACTS = ['phone_id', 'taken_at', 'width', 'height', 'seconds', 'bytes', 'unreadable', 'period_id'];
const PLACE = ['lat', 'lng', 'town_id', 'town'];
const MY_PLACE = PLACE.map(name => `my_${name}`);

/** The memory gets the photo. What the account said about the place and the trip wins. */
async function take(txn: SQLiteDatabase, memory: number, photo: number) {
  const found = (await txn.getFirstAsync<Record<string, string | number | null>>('SELECT * FROM items WHERE id = ?', photo))!;
  // Two rows cannot have the same phone_id.
  await txn.runAsync('DELETE FROM items WHERE id = ?', photo);
  const set = [
    ...FACTS.map(name => `${name} = f ->> '${name}'`),
    ...PLACE.map(name => `${name} = iif(lat IS NULL, f ->> '${name}', ${name})`),
    ...MY_PLACE.map(name => `${name} = iif(my_lat IS NULL, f ->> '${name}', ${name})`),
    "my_trip = coalesce(my_trip, f ->> 'my_trip')",
  ];
  await txn.runAsync(`UPDATE items SET ${set.join(', ')} FROM (SELECT ? AS f) WHERE id = ?`, JSON.stringify(found), memory);
}
