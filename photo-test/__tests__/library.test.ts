import PhotoIndex from '../modules/photo-index';
import { formatPlace, formatShare } from '../format';
import { count, emptyCounts, findChanges, scanLibrary, sourceOf } from '../library';

jest.mock('../modules/photo-index', () => ({
  __esModule: true,
  default: { addListener: jest.fn(), scan: jest.fn(), changesSince: jest.fn(), saveState: jest.fn(), loadState: jest.fn() },
}));

const native = jest.mocked(PhotoIndex);
const item = (id: string, extra = {}) => ({ id, video: false, screenshot: false, width: 1, height: 1, seconds: 0, takenAt: 1, ...extra });
const timing = (total: number) => ({ token: 'new', total, queryMs: 1, firstBatchMs: 1, totalMs: 1 });
let saved: string | null;
let send: (event: { items: ReturnType<typeof item>[]; total: number }) => void;
const remove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  saved = null;
  native.saveState.mockImplementation(async json => { saved = json; });
  native.loadState.mockImplementation(async () => saved);
  native.addListener.mockImplementation(((_: string, listener: typeof send) => { send = listener; return { remove }; }) as never);
});

test('places keep the right side of the world', () => {
  expect(formatPlace({ lat: 38.7223, lng: -9.1393 })).toBe('38.7223° N, 9.1393° W');
  expect(formatPlace({ lat: -33.8568, lng: 151.2153 })).toBe('33.8568° S, 151.2153° E');
  expect(formatPlace({ lat: 0, lng: 10 })).toBe('0.0000° N, 10.0000° E');
});

test('screenshots do not lower the share of photos with a place', () => {
  const counts = emptyCounts();
  [item('a', { lat: 1, lng: 1 }), item('b', { screenshot: true }), item('c', { video: true, takenAt: undefined })].forEach(i => count(counts, i));
  expect(counts).toEqual({ photos: 1, photosWithPlace: 1, videos: 1, videosWithPlace: 0, screenshots: 1, noDate: 1, unreadable: 0, sources: {} });
  expect(formatShare(0, 0)).toBe('none found');
});

test('a scan waits for batches that arrive after it reports it is done', async () => {
  native.scan.mockImplementation(async () => {
    send({ items: [item('a', { lat: 1, lng: 1 })], total: 2 });
    setTimeout(() => send({ items: [item('b')], total: 2 }), 50);
    return timing(2);
  });
  const scan = await scanLibrary('all', 'all', () => {});
  expect(scan.counts.photos).toBe(2);
  expect(JSON.parse(saved!)).toMatchObject({ token: 'new', ids: ['a', 'b'] });
  expect(remove).toHaveBeenCalled();
});

test('checking changes updates the saved list and never saves places', async () => {
  saved = JSON.stringify({ token: 'old', ids: ['a', 'b'], savedAt: 5, access: 'all' });
  native.changesSince.mockResolvedValue({ rescan: false, token: 'new', added: [item('c', { lat: 1, lng: 1 })], updated: 0, deletedIds: ['a'] });
  expect((await findChanges('all'))?.since).toBe(5);
  expect(native.changesSince).toHaveBeenCalledWith('old', ['a', 'b']);
  expect(JSON.parse(saved!)).toMatchObject({ token: 'new', ids: ['b', 'c'] });
  expect(saved).not.toContain('lat');
});

test('an outdated token keeps the saved list until the next full scan', async () => {
  saved = JSON.stringify({ token: 'old', ids: ['a'], savedAt: 5, access: 'all' });
  native.changesSince.mockResolvedValue({ rescan: true });
  await findChanges('all');
  expect(JSON.parse(saved!).token).toBe('old');
});

test.each([['all', 'limited'], ['limited', 'all'], ['limited', 'limited']] as const)('saved with %s access, checked with %s access: asks for a full scan', async (before, now) => {
  saved = JSON.stringify({ token: 'old', ids: ['a'], savedAt: 5, access: before });
  expect(await findChanges(now)).toEqual({ changes: { rescan: true }, since: 5 });
  expect(native.changesSince).not.toHaveBeenCalled();
});

test.each([
  ['DCIM/Camera/', 'camera'],
  ['DCIM/100ANDRO/', 'camera'],
  ['Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Images/', 'chat'],
  ['Pictures/Telegram/', 'chat'],
  ['DCIM/Snapchat/', 'chat'],
  ['Pictures/LINE/', 'chat'],
  ['Pictures/Online/', 'other'],
  ['DCIM/Lisbon/', 'other'],
  ['Download/', 'other'],
  ['', 'other'],
])('%s counts as %s', (folder, source) => {
  expect(sourceOf(folder)).toBe(source);
});

test('counts places by source and leaves screenshots out', () => {
  const counts = emptyCounts();
  [
    item('a', { folder: 'DCIM/Camera/', lat: 1, lng: 1 }),
    item('b', { folder: 'DCIM/Camera/', video: true, unreadable: true }),
    item('c', { folder: 'Pictures/Telegram/' }),
    item('d', { folder: 'DCIM/Screenshots/', screenshot: true }),
  ].forEach(i => count(counts, i));
  expect(counts.unreadable).toBe(1);
  expect(counts.sources).toEqual({
    camera: { photos: { total: 1, withPlace: 1 }, videos: { total: 1, withPlace: 0 } },
    chat: { photos: { total: 1, withPlace: 0 }, videos: { total: 0, withPlace: 0 } },
  });
});

test.each([['recent', 14], ['all', null]] as const)('a %s scan asks for the right dates', async (period, days) => {
  native.scan.mockResolvedValue(timing(0));
  const before = Date.now();
  await scanLibrary('all', period, () => {});
  const since = native.scan.mock.calls[0][2];
  if (days == null) {
    expect(since).toBe(0);
  } else {
    expect(Math.abs(since - (before - days * 86_400_000))).toBeLessThan(1000);
  }
});

test('deleting a photo that was never scanned is not counted', async () => {
  saved = JSON.stringify({ token: 'old', ids: ['a'], savedAt: 5, access: 'all' });
  native.changesSince.mockResolvedValue({ rescan: false, token: 'new', added: [], updated: 0, deletedIds: ['a', 'never-scanned'] });
  expect((await findChanges('all'))?.changes).toMatchObject({ deletedIds: ['a'] });
});
