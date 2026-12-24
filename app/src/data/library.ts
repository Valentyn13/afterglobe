import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';
import PhotoIndex from '../../modules/photo-index';
import { database } from './database';
import { dayOf, formatDay, formatMonths } from './dates';
import { onGlobe, photoStatus, type Range } from './photos';
import { useSettings } from './settings';
import { createStore } from './store';
import { text } from '../text';

/** A picture in a file, or a photo on the phone. */
export type Picture = ImageSourcePropType | { phoneId: string };
/** From one town and one day. */
export type NewGroup = { id: string; place: string; when: string; items: Item[] };
export type KeptPlace = { id: string; place: string; when: string; kept: number; cover: Picture };
/** One photo or video on the globe. */
export type Item = {
  id: number;
  /** Null when a kept memory is all that is left. */
  phoneId: string | null;
  video: boolean;
  seconds: number;
  lat: number;
  lng: number;
  townId: string;
  town: string;
  takenAt: number | null;
  year: number | null;
  /** Only for kept memories. */
  cover?: Picture;
  /** Only for made-up photos, which are not on the phone. */
  photo?: Picture;
};

/** Made-up photos start at this id, so they never mix with real ones. */
export const MADE_UP = 2 ** 30;

/** A kept memory also shows when the phone's photos are out of reach. */
export const pictureOf = ({ cover, photo, phoneId }: Item): Picture => cover ?? photo ?? { phoneId: phoneId ?? '' };

/** What the screens show. */
export type Library = {
  keptPhotos: number;
  keptVideos: number;
  places: KeptPlace[];
  newCount: number;
  newGroups: NewGroup[];
  unplaced: number;
  hiddenAreas: number;
  /** Phone photos first, then kept memories, each from new to old. */
  dots: Item[];
  /** The periods on the globe. */
  periods: Range[];
  /** Which version of photoStatus this shows. -1 before the database is read. */
  version: number;
};

const EMPTY: Library = { keptPhotos: 0, keptVideos: 0, places: [], newCount: 0, newGroups: [], unplaced: 0, hiddenAreas: 0, dots: [], periods: [], version: -1 };

const YEAR = "CAST(strftime('%Y', taken_at / 1000, 'unixepoch', 'localtime') AS INTEGER) AS year";

type Placed = { id: number; phone_id: string | null; video: number; seconds: number; taken_at: number | null; year: number | null; lat: number; lng: number; town_id: string; town: string };
type KeptRow = Placed & { preview: string };
type PhoneRow = Placed & { is_new: number };
type Area = { lat: number; lng: number; meters: number };

export async function readLibrary(): Promise<Library> {
  const { access, version } = photoStatus.get();
  const db = await database();
  const allKept = await db.getAllAsync<KeptRow>(
    `SELECT items.id, phone_id, video, seconds, taken_at, ${YEAR}, preview, coalesce(kept.lat, items.lat) AS lat, coalesce(kept.lng, items.lng) AS lng,
      coalesce(kept.town_id, items.town_id) AS town_id, coalesce(kept.town, items.town) AS town
    FROM kept JOIN items ON id = item_id ORDER BY taken_at DESC`,
  );
  const areas = await db.getAllAsync<Area>('SELECT lat, lng, meters FROM hidden_areas');
  const shown = <Row extends Placed>(rows: Row[]) => (areas.length ? rows.filter(row => !areas.some(area => meters(area, row) <= area.meters)) : rows);
  // Without photo access the app can't open phone photos, so it does not show them. Kept memories stay.
  const allowed = access !== 'none';
  const phone = 'FROM items WHERE phone_id IS NOT NULL AND id NOT IN (SELECT item_id FROM kept)';
  const placed = allowed ? shown(await db.getAllAsync<PhoneRow>(`SELECT id, phone_id, video, seconds, taken_at, ${YEAR}, lat, lng, town_id, town, is_new ${phone} AND lat IS NOT NULL ORDER BY taken_at DESC`)) : [];
  const unplaced = allowed ? await db.getFirstAsync<{ count: number }>(`SELECT count(*) AS count ${phone} AND lat IS NULL`) : null;

  const kept = shown(allKept);
  const fresh = placed.filter(row => row.is_new);
  const videos = allKept.filter(row => row.video).length;
  const folder = PhotoIndex.previewFolder.replace(/\/$/, '');
  const cover = (row: KeptRow) => ({ uri: `${folder}/${row.preview}` });
  return {
    keptPhotos: allKept.length - videos,
    keptVideos: videos,
    places: group(kept, row => row.town_id).map(([id, rows]) => ({ id, place: rows[0].town, when: formatDates(rows.map(row => row.taken_at)), kept: rows.length, cover: cover(rows[0]) })),
    newCount: fresh.length,
    newGroups: group(fresh, row => `${row.town_id} ${row.taken_at == null ? '' : dayOf(row.taken_at)}`).map(([id, rows]) => ({
      id,
      place: rows[0].town,
      when: text.new.from(rows.length, rows[0].taken_at == null ? text.dates.unknown : formatDay(rows[0].taken_at)),
      items: rows.map(toItem),
    })),
    unplaced: unplaced?.count ?? 0,
    hiddenAreas: areas.length,
    dots: [...placed.map(toItem), ...kept.map(row => ({ ...toItem(row), cover: cover(row) }))],
    periods: await onGlobe(),
    version,
  };
}

const toItem = ({ id, phone_id, video, seconds, lat, lng, town_id, town, taken_at, year }: Placed): Item => ({ id, phoneId: phone_id, video: !!video, seconds, lat, lng, townId: town_id, town, takenAt: taken_at, year });

/** Exact enough for an area of a few kilometers. */
function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const RADIANS = Math.PI / 180;
  const north = (b.lat - a.lat) * RADIANS;
  // The shorter way around, also when the 180th meridian is between them.
  const east = (((b.lng - a.lng + 540) % 360) - 180) * RADIANS * Math.cos(a.lat * RADIANS);
  return 6_371_000 * Math.hypot(north, east);
}

function group<T>(rows: T[], by: (row: T) => string) {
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
      library.set(await readLibrary());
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
  const { dots } = useLibrary();
  return useMemo(() => {
    const wanted = new Set(ids);
    const found = new Map(dots.flatMap(item => (wanted.has(item.id) ? [[item.id, item] as const] : [])));
    return ids.flatMap(id => found.get(id) ?? []);
  }, [dots, ids]);
}
