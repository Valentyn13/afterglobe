import type { ImageSourcePropType } from 'react-native';
import PhotoIndex from '../../modules/photo-index';
import { database } from './database';
import { dayOf, formatDay, formatMonths } from './dates';
import { photoStatus } from './photos';
import { useSettings } from './settings';
import { createStore } from './store';
import { text } from '../text';

/** Limits for kept memories in the first version. */
export const LIMITS = { photos: 500, videos: 50 };

/** A picture in a file, or a photo on the phone. */
export type Picture = ImageSourcePropType | { phoneId: string };
export type NewGroup = { id: string; place: string; when: string; count: number; photos: Picture[] };
export type KeptPlace = { id: string; place: string; when: string; kept: number; cover: Picture };
export type Dot = { lat: number; lng: number; kept: boolean };

/** What the screens show. */
export type Library = {
  keptPhotos: number;
  keptVideos: number;
  places: KeptPlace[];
  newCount: number;
  newGroups: NewGroup[];
  unplaced: number;
  hiddenAreas: number;
  dots: Dot[];
};

const EMPTY: Library = { keptPhotos: 0, keptVideos: 0, places: [], newCount: 0, newGroups: [], unplaced: 0, hiddenAreas: 0, dots: [] };

/** How many photos a group shows before "+11". */
const GROUP_PHOTOS = 3;

type KeptRow = { video: number; taken_at: number | null; lat: number; lng: number; town_id: string; town: string; preview: string };
type PhoneRow = { phone_id: string; taken_at: number | null; lat: number; lng: number; town_id: string; town: string; is_new: number };

async function read(): Promise<Library> {
  const db = await database();
  const kept = await db.getAllAsync<KeptRow>(
    `SELECT video, taken_at, preview, coalesce(kept.lat, items.lat) AS lat, coalesce(kept.lng, items.lng) AS lng,
      coalesce(kept.town_id, items.town_id) AS town_id, coalesce(kept.town, items.town) AS town
    FROM kept JOIN items ON id = item_id ORDER BY taken_at DESC`,
  );
  const areas = await db.getFirstAsync<{ count: number }>('SELECT count(*) AS count FROM hidden_areas');
  // Without photo access the app can't open phone photos, so it does not show them. Kept memories stay.
  const allowed = photoStatus.get().access !== 'none';
  const phone = 'FROM items WHERE phone_id IS NOT NULL AND id NOT IN (SELECT item_id FROM kept)';
  const placed = allowed ? await db.getAllAsync<PhoneRow>(`SELECT phone_id, taken_at, lat, lng, town_id, town, is_new ${phone} AND lat IS NOT NULL ORDER BY taken_at DESC`) : [];
  const unplaced = allowed ? await db.getFirstAsync<{ count: number }>(`SELECT count(*) AS count ${phone} AND lat IS NULL`) : null;

  const fresh = placed.filter(row => row.is_new);
  const videos = kept.filter(row => row.video).length;
  return {
    keptPhotos: kept.length - videos,
    keptVideos: videos,
    places: group(kept, row => row.town_id).map(([id, rows]) => ({
      id,
      place: rows[0].town,
      when: formatRange(rows),
      kept: rows.length,
      cover: { uri: `${PhotoIndex.previewFolder.replace(/\/$/, '')}/${rows[0].preview}` },
    })),
    newCount: fresh.length,
    newGroups: group(fresh, row => `${row.town_id} ${row.taken_at == null ? '' : dayOf(row.taken_at)}`).map(([id, rows]) => ({
      id,
      place: rows[0].town,
      when: text.new.from(rows.length, rows[0].taken_at == null ? text.dates.unknown : formatDay(rows[0].taken_at)),
      count: rows.length,
      photos: rows.slice(0, GROUP_PHOTOS).map(row => ({ phoneId: row.phone_id })),
    })),
    unplaced: unplaced?.count ?? 0,
    hiddenAreas: areas?.count ?? 0,
    dots: [...placed.map(({ lat, lng }) => ({ lat, lng, kept: false })), ...kept.map(({ lat, lng }) => ({ lat, lng, kept: true }))],
  };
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

/** The rows are sorted, newest first. */
function formatRange(rows: KeptRow[]) {
  const dates = rows.flatMap(row => row.taken_at ?? []);
  return dates.length ? formatMonths(dates[dates.length - 1], dates[0]) : text.dates.unknown;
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
      library.set(await read());
      if (photoStatus.get().reading) await new Promise<void>(resolve => setTimeout(resolve, Math.max(300, 3 * (Date.now() - start))));
    }
  } finally {
    reading = false;
  }
}

export function useLibrary(): Library {
  const { examplePhotos } = useSettings();
  const real = library.use();
  if (__DEV__ && examplePhotos) return require('../dev/example').EXAMPLE;
  return real;
}
