import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';
import PhotoIndex from '../../modules/photo-index';
import { areaAt, readAreas, type Area } from './areas';
import { database, PLACE } from './database';
import { dayOf, formatDay, formatMonths } from './dates';
import { count, type Used } from './limits';
import { onGlobe, photoStatus, type Range } from './photos';
import { getSettings, useSettings } from './settings';
import { createStore } from './store';
import { readTrips, tripAt, type TripWithItems } from './trips';
import { text } from '../text';

/** A picture in a file, or a photo on the phone. */
export type Picture = ImageSourcePropType | { phoneId: string };
/** From one town and one day. */
export type NewGroup = { id: string; place: string; when: string; items: Item[] };
export type KeptPlace = { id: string; place: string; when: string; kept: number; cover: Picture };
/** One photo or video. */
export type Item = {
  id: number;
  /** Null when a kept memory is all that is left. */
  phoneId: string | null;
  video: boolean;
  seconds: number;
  /** A video that is made smaller before it is uploaded. */
  large?: boolean;
  /** Null in Unplaced. */
  lat: number | null;
  lng: number | null;
  /** Empty in Unplaced. */
  townId: string;
  town: string;
  /** The user chose this place. */
  byHand?: boolean;
  /** The photo has a place of its own. */
  located?: boolean;
  takenAt: number | null;
  year: number | null;
  /** The id of its trip. */
  trip?: number;
  /** Only for kept memories. */
  cover?: Picture;
  /** Only for a memory that is safe in the account: its id there. */
  memory?: string;
  /** Only for made-up photos, which are not on the phone. */
  photo?: Picture;
};

/** An item with a place. */
export type Dot = Item & { lat: number; lng: number };

/** Made-up photos start at this id, so they never mix with real ones. */
export const MADE_UP = 2 ** 30;

/** A kept memory also shows when the phone's photos are out of reach. */
export const pictureOf = ({ cover, photo, phoneId }: Item): Picture => cover ?? photo ?? { phoneId: phoneId ?? '' };

/** What the screens show. Nothing from a hidden area is in here, except in `used`. */
export type Library = {
  keptPhotos: number;
  keptVideos: number;
  /** What counts for the limits: also memories in hidden areas. Never show it, because it says how many are hidden. */
  used: Used;
  places: KeptPlace[];
  newCount: number;
  newGroups: NewGroup[];
  /** From new to old. */
  unplaced: Item[];
  areas: Area[];
  /** Phone photos first, then kept memories, each from new to old. */
  dots: Dot[];
  /** The periods on the globe. */
  periods: Range[];
  /** The active one first, and then from new to old. */
  trips: TripWithItems[];
  /** Which version of photoStatus this shows. -1 before the database is read. */
  version: number;
};

/** The small picture is still on its way from the account. The phone can have the photo itself. */
const notHere = ({ phone_id }: Row): Picture => ({ phoneId: phone_id ?? '' });

const EMPTY: Library = { keptPhotos: 0, keptVideos: 0, used: { photos: 0, videos: 0 }, places: [], newCount: 0, newGroups: [], unplaced: [], areas: [], dots: [], periods: [], trips: [], version: -1 };

const YEAR = "CAST(strftime('%Y', taken_at / 1000, 'unixepoch', 'localtime') AS INTEGER) AS year";

type Row = { id: number; phone_id: string | null; video: number; seconds: number; large: number; taken_at: number | null; year: number | null; lat: number | null; lng: number | null; town_id: string | null; town: string | null; by_hand: number; located: number; my_trip: number | null };
type KeptRow = Row & { preview: string; memory: string | null };
type PhoneRow = Row & { is_new: number };
const COLUMNS = `id, phone_id, video, seconds, video AND min(width, height) > 1080 AS large, taken_at, ${YEAR}, ${PLACE}, my_lat IS NOT NULL AS by_hand, items.lat IS NOT NULL AS located, my_trip`;

/** From new to old, always in the same order. */
const ORDER = 'taken_at DESC, id';

export async function readLibrary(): Promise<Library> {
  const { access, version } = photoStatus.get();
  const db = await database();
  const areas = await readAreas(db);
  const trips = await readTrips(db);
  const toItem = (row: Row): Item => ({ ...itemOf(row), trip: tripAt(trips, row.taken_at, row.my_trip)?.id });
  const folder = PhotoIndex.previewFolder.replace(/\/$/, '');
  const allKept = (await db.getAllAsync<KeptRow>(`SELECT ${COLUMNS}, preview, iif(uploaded_at IS NULL, NULL, memory_id) AS memory FROM kept JOIN items ON id = item_id ORDER BY ${ORDER}`)).map(row => ({ ...toItem(row), cover: row.preview ? { uri: `${folder}/${row.preview}` } : notHere(row), memory: row.memory ?? undefined }));
  // Without photo access the app can't open phone photos, so it does not show them. Kept memories stay.
  const phone = access === 'none' ? [] : await db.getAllAsync<PhoneRow>(`SELECT ${COLUMNS}, is_new FROM items WHERE phone_id IS NOT NULL AND id NOT IN (SELECT item_id FROM kept) ORDER BY ${ORDER}`);

  // From here on, nothing knows about the photos in hidden areas.
  const shown = (item: Item): item is Dot => item.lat != null && !(areas.length && areaAt(areas, item as Dot));
  const kept = allKept.flatMap(item => (shown(item) ? [item] : []));
  const isNew = new Set(phone.flatMap(row => (row.is_new ? [row.id] : [])));
  const all = phone.map(toItem);
  const placed = all.filter(shown);
  const fresh = placed.filter(({ id }) => isNew.has(id));
  const { photos: keptPhotos, videos: keptVideos } = count(kept);
  const unplaced = all.filter(item => item.lat == null);
  const inTrips = new Map(group([...kept, ...placed, ...unplaced].filter(({ trip }) => trip != null), ({ trip }) => String(trip)));
  return {
    keptPhotos,
    keptVideos,
    used: count(allKept),
    places: placesOf(kept),
    newCount: fresh.length,
    newGroups: group(fresh, item => `${item.townId} ${item.takenAt == null ? '' : dayOf(item.takenAt)}`).map(([id, items]) => ({
      id,
      place: items[0].town,
      when: text.new.from(items.length, items[0].takenAt == null ? text.dates.unknown : formatDay(items[0].takenAt)),
      items,
    })),
    unplaced,
    areas,
    dots: [...placed, ...kept],
    periods: await onGlobe(),
    trips: trips.map(trip => {
      const items = (inTrips.get(String(trip.id)) ?? []).sort((a, b) => (b.takenAt ?? -Infinity) - (a.takenAt ?? -Infinity) || b.id - a.id);
      return { ...trip, items, kept: items.filter(({ cover }) => cover).length };
    }),
    version,
  };
}

/** One for each town, with the last visited first. The newest photo is the cover. */
export const placesOf = (kept: Item[]): KeptPlace[] =>
  group(kept, item => item.townId).map(([id, items]) => ({ id, place: items[0].town, when: formatDates(items.map(item => item.takenAt)), kept: items.length, cover: pictureOf(items[0]) }));

const itemOf = (row: Row): Item => ({
  id: row.id,
  phoneId: row.phone_id,
  video: !!row.video,
  seconds: row.seconds,
  large: !!row.large,
  lat: row.lat,
  lng: row.lng,
  townId: row.town_id ?? '',
  town: row.town ?? '',
  byHand: !!row.by_hand,
  located: !!row.located,
  takenAt: row.taken_at,
  year: row.year,
});

export function group<T>(rows: T[], by: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const rowsOfGroup = groups.get(by(row));
    if (rowsOfGroup) rowsOfGroup.push(row);
    else groups.set(by(row), [row]);
  }
  return [...groups];
}

/** "May to June 2025". */
export function formatDates(times: (number | null)[]) {
  let [first, last] = [Infinity, -Infinity];
  for (const time of times) {
    if (time == null) continue;
    first = Math.min(first, time);
    last = Math.max(last, time);
  }
  return first <= last ? formatMonths(first, last) : text.dates.unknown;
}

const library = createStore(EMPTY);

/** Until the account has answered for the first time, the app does not know which places the user has hidden. So it shows nothing before that. */
function knowsAccount() {
  const { account, accountRead } = getSettings();
  return !!account && accountRead === account.id;
}

let reading = false;
let again = false;

/** Reads the database again. During a scan it takes breaks, so the screen stays free. */
export async function refreshLibrary() {
  again = true;
  if (reading) return;
  reading = true;
  try {
    while (again) {
      again = false;
      const start = Date.now();
      library.set(knowsAccount() ? await readLibrary() : EMPTY);
      if (photoStatus.get().reading) await new Promise<void>(resolve => setTimeout(resolve, Math.max(300, 3 * (Date.now() - start))));
    }
  } finally {
    reading = false;
  }
}

export function useLibrary(): Library {
  const { examplePhotos, testDots, testMemories } = useSettings();
  const real = library.use();
  if (__DEV__ && examplePhotos) return require('../dev/example').EXAMPLE;
  if (testDots || testMemories) return require('../dev/testDots').withTestDots(real, testDots, testMemories);
  return real;
}

/** These photos in this order, without the ones that are gone. */
export function useItems(ids: number[]) {
  const { dots, unplaced } = useLibrary();
  return useMemo(() => {
    const wanted = new Set(ids);
    const found = new Map([...dots, ...unplaced].flatMap(item => (wanted.has(item.id) ? [[item.id, item] as const] : [])));
    return ids.flatMap(id => found.get(id) ?? []);
  }, [dots, unplaced, ids]);
}
