import type { Place } from './globe';
import PhotoIndex, { type Changes, type LibraryItem, type ScanResult } from './modules/photo-index';

const BATCH_SIZE = 200;
const ANDROID_THREADS = 4;
export const RECENT = 12;
const DAY = 24 * 60 * 60 * 1000;

export type Period = 'recent' | 'all';
export const RECENT_DAYS = 14;

export type Source = 'camera' | 'chat' | 'other';
type Share = { total: number; withPlace: number };
export type Counts = {
  photos: number;
  photosWithPlace: number;
  videos: number;
  videosWithPlace: number;
  screenshots: number;
  noDate: number;
  unreadable: number;
  /** Android only. iOS does not say where a photo came from. */
  sources: Partial<Record<Source, { photos: Share; videos: Share }>>;
};

export type Scan = {
  period: Period;
  counts: Counts;
  timing: ScanResult;
  /** From the start of the scan until the last batch reached JavaScript. */
  appMs: number;
  recent: LibraryItem[];
  /** Only for drawing the globe. Never saved. */
  places: Place[];
};

/** Kept between launches. It holds no coordinates. */
export type Access = 'all' | 'limited';
export type Saved = { token: string; ids: string[]; savedAt: number; access: Access };

export const emptyCounts = (): Counts => ({
  photos: 0,
  photosWithPlace: 0,
  videos: 0,
  videosWithPlace: 0,
  screenshots: 0,
  noDate: 0,
  unreadable: 0,
  sources: {},
});

const CHAT_APPS = /whatsapp|telegram|viber|messenger|signal|instagram|snapchat|wechat|weixin|kakaotalk|discord|(^|\/)(line|imo)(\/|$)/i;
/** Camera apps save to "DCIM/Camera", or to numbered folders such as "DCIM/100ANDRO". */
const CAMERA = /^DCIM\/(Camera|\d{3}\w+)(\/|$)/i;

export function sourceOf(folder: string): Source {
  if (CHAT_APPS.test(folder)) return 'chat';
  return CAMERA.test(folder) ? 'camera' : 'other';
}

export const hasPlace = (item: LibraryItem) => item.lat != null && item.lng != null;

/** Screenshots are counted apart, because they should never lower the "has a place" share. */
export function count(counts: Counts, item: LibraryItem) {
  if (item.takenAt == null) counts.noDate += 1;
  if (item.unreadable) counts.unreadable += 1;
  if (item.folder != null && !item.screenshot) {
    const source = (counts.sources[sourceOf(item.folder)] ??= { photos: { total: 0, withPlace: 0 }, videos: { total: 0, withPlace: 0 } });
    const share = item.video ? source.videos : source.photos;
    share.total += 1;
    if (hasPlace(item)) share.withPlace += 1;
  }
  if (item.screenshot) {
    counts.screenshots += 1;
  } else if (item.video) {
    counts.videos += 1;
    if (hasPlace(item)) counts.videosWithPlace += 1;
  } else {
    counts.photos += 1;
    if (hasPlace(item)) counts.photosWithPlace += 1;
  }
}

export async function scanLibrary(access: Access, period: Period, onProgress: (done: number, total: number) => void) {
  const counts = emptyCounts();
  const recent: LibraryItem[] = [];
  const places: Place[] = [];
  const ids: string[] = [];
  const start = Date.now();
  const since = period === 'recent' ? start - RECENT_DAYS * DAY : 0;
  let lastBatchAt = start;

  const listener = PhotoIndex.addListener('onBatch', ({ items, total }) => {
    for (const item of items) {
      ids.push(item.id);
      count(counts, item);
      if (item.lat != null && item.lng != null) places.push([item.lng, item.lat]);
      if (recent.length < RECENT && hasPlace(item)) recent.push(item);
    }
    lastBatchAt = Date.now();
    onProgress(ids.length, total);
  });

  try {
    const timing = await PhotoIndex.scan(BATCH_SIZE, ANDROID_THREADS, since);
    // The last batches can arrive just after the scan itself reports that it is done.
    const deadline = Date.now() + 10_000;
    while (ids.length < timing.total && Date.now() < deadline) {
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    }
    if (ids.length !== timing.total) {
      throw new Error(`Only ${ids.length} of ${timing.total} items arrived`);
    }
    const scan: Scan = { period, counts, timing, appMs: lastBatchAt - start, recent, places };
    await save({ token: timing.token, ids, savedAt: Date.now(), access });
    return scan;
  } finally {
    listener.remove();
  }
}

/**
 * With selected-photos access, the user can add older photos to the selection. The system does not
 * report those as new, so the list from last time can't be trusted and a full scan is needed.
 */
export async function findChanges(access: Access): Promise<{ changes: Changes; since: number } | null> {
  const saved = await load();
  if (!saved) return null;
  if (access === 'limited' || saved.access !== access) return { changes: { rescan: true }, since: saved.savedAt };
  const changes = await PhotoIndex.changesSince(saved.token, saved.ids);
  if (!changes.rescan) {
    // iOS reports every deleted photo, including older ones that were never scanned.
    const known = new Set(saved.ids);
    changes.deletedIds = changes.deletedIds.filter(id => known.has(id));
    const gone = new Set(changes.deletedIds);
    const ids = new Set(saved.ids.filter(id => !gone.has(id)));
    changes.added.forEach(item => ids.add(item.id));
    await save({ token: changes.token, ids: [...ids], savedAt: Date.now(), access });
  }
  return { changes, since: saved.savedAt };
}

const save = (saved: Saved) => PhotoIndex.saveState(JSON.stringify(saved));

export async function load(): Promise<Saved | null> {
  const json = await PhotoIndex.loadState();
  return json ? (JSON.parse(json) as Saved) : null;
}
