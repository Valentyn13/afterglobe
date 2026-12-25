import type { Changes, LibraryItem, ScanResult } from '../modules/photo-index';

type Photo = LibraryItem & { added: number; modified: number; trashed?: boolean; copyOf?: string };
type Batch = { scan: number; items: LibraryItem[]; done: number; total: number };

/**
 * A pretend phone with a photo library. It works like Android's list: each change gets a number, and
 * rebuilding the list gives every photo a new id.
 */
export class TestPhone {
  access: 'all' | 'limited' | 'none' = 'all';
  places = true;
  /** What was asked of the library, to check what the app reads. */
  asked: string[] = [];
  previews = new Set<string>();
  /** Temporary pictures, and how many bytes each one takes. */
  pictures = new Map<string, number>();
  /** Files that are ready to upload. */
  uploads = new Set<string>();
  /** The storage on the internet. */
  send: (link: string, file: string, from: number, bytes: number, type: string | null, mobile: boolean) => number | Promise<number> = () => 200;
  /** Gets a file from the internet. It throws when that fails. */
  receive: (link: string, mobile: boolean) => void | Promise<void> = () => {};
  /** No copy can be written, like on a full phone. */
  full = false;
  /** Runs after each batch, to take a photo or stop in the middle of a scan. */
  duringScan: (batch: number) => void = () => {};
  batchSize = 2;
  private photos: Photo[] = [];
  private selected = new Set<string>();
  private count = 0;
  private nextId = 1;
  private version = 1;
  private stopped = new Set<number>();
  private listeners = new Set<(batch: Batch) => void>();

  add(takenAt: number, facts: Partial<LibraryItem> & { /** The same file as this photo. */ copyOf?: string } = {}) {
    const id = `photo/${this.nextId++}`;
    this.count += 1;
    this.photos.push({ id, video: false, width: 4000, height: 3000, seconds: 0, bytes: 1_000_000 + this.nextId, takenAt, lat: 49.84, lng: 24.03, ...facts, added: this.count, modified: this.count });
    return id;
  }
  private change(id: string, change: Partial<Photo>) {
    this.count += 1;
    this.photos = this.photos.map(photo => (photo.id === id ? { ...photo, ...change, modified: this.count } : photo));
  }
  edit = (id: string, facts: Partial<LibraryItem>) => this.change(id, facts);
  trash = (id: string) => this.change(id, { trashed: true });
  restore = (id: string) => this.change(id, { trashed: false });
  clear() {
    this.photos = [];
    this.selected.clear();
    this.asked = [];
  }
  delete(id: string) {
    this.photos = this.photos.filter(photo => photo.id !== id);
  }
  select = (...ids: string[]) => ids.forEach(id => this.selected.add(id));
  unselect = (id: string) => this.selected.delete(id);
  /** Every photo gets an id that another photo had before. */
  rebuild() {
    this.version += 1;
    const ids = this.photos.map(photo => photo.id);
    this.photos = this.photos.map((photo, i) => ({ ...photo, id: ids[(i + 1) % ids.length] }));
  }

  private visible = () => {
    if (this.access === 'none') throw new Error('The app read photos without access');
    return this.photos.filter(photo => !photo.trashed && (this.access === 'all' || this.selected.has(photo.id))).sort((a, b) => (b.takenAt ?? 0) - (a.takenAt ?? 0));
  };
  private item = ({ added: _added, modified: _modified, trashed: _trashed, copyOf: _copyOf, ...photo }: Photo): LibraryItem => (this.places ? photo : { ...photo, lat: undefined, lng: undefined });
  private token = () => JSON.stringify({ version: this.version, count: this.count });

  /** Takes the place of the native module. */
  module = {
    previewFolder: 'file:///previews',
    hasLocationAccess: () => this.places,
    addListener: (_: string, listener: (batch: Batch) => void) => {
      this.listeners.add(listener);
      return { remove: () => this.listeners.delete(listener) };
    },
    scan: async (scan: number, from: number, to: number): Promise<ScanResult> => {
      this.asked.push(`scan ${from} ${to}`);
      const token = this.token();
      const photos = this.visible().filter(({ takenAt = 0 }) => takenAt >= from && (!to || takenAt < to));
      let sent = 0;
      for (let batch = 0; sent < photos.length && !this.stopped.has(scan); batch++) {
        const items = photos.slice(sent, sent + this.batchSize).map(this.item);
        sent += items.length;
        const event = { scan, items, done: sent, total: photos.length };
        // They arrive a little late, like on a real phone.
        setTimeout(() => this.listeners.forEach(listener => listener(event)), 1);
        await new Promise<void>(resolve => setTimeout(resolve, 2));
        this.duringScan(batch);
      }
      return { token, sent, stopped: this.stopped.has(scan) };
    },
    stopScan: (scan: number) => this.stopped.add(scan),
    changesSince: async (token: string, knownIds: string[]): Promise<Changes> => {
      this.asked.push('changes');
      const before = JSON.parse(token) as { version: number; count: number };
      if (before.version !== this.version) return { rescan: true, idsChanged: true };
      const photos = this.visible();
      const ids = new Set(photos.map(photo => photo.id));
      return {
        rescan: false,
        token: this.token(),
        added: photos.filter(photo => photo.added > before.count).map(this.item),
        updated: photos.filter(photo => photo.added <= before.count && photo.modified > before.count).map(this.item),
        // Like iOS, it also reports photos that the app never knew.
        deletedIds: [...knownIds.filter(id => !ids.has(id)), 'photo/never-seen'],
      };
    },
    find: async (known: { id: string; takenAt: number | null }[]) => {
      this.asked.push(`find ${known.length}`);
      const dates = new Set(known.map(({ takenAt }) => takenAt));
      return this.visible().filter(({ takenAt }) => dates.has(takenAt ?? null)).map(this.item);
    },
    picture: async (id: string) => {
      this.pictures.set(id, 100_000);
      return `file:///cache/${id}`;
    },
    temporarySize: async () => [...this.pictures.values()].reduce((sum, bytes) => sum + bytes, 0),
    clearTemporary: async () => this.pictures.clear(),
    mapPicture: async (file: string) => `/cache/map/${file.split('/').pop()}`,
    chooseMorePhotos: async () => {
      this.asked.push('choose');
    },
    videoFile: async (id: string) => `file:///video/${id}`,
    savePreview: async (id: string) => {
      if (this.full) throw new Error('The picture could not be saved');
      if (!this.visible().some(photo => photo.id === id)) throw new Error('This photo is gone');
      const name = `${id.replace('/', '-')}-${this.previews.size}.jpg`;
      this.previews.add(name);
      return name;
    },
    deletePreview: async (name: string) => {
      this.previews.delete(name);
    },
    receivePreview: async (link: string, mobile: boolean) => {
      await this.receive(link, mobile);
      const name = `from ${link.split('|')[0]}.jpg`;
      this.previews.add(name);
      return name;
    },
    accountPicture: async (memory: string, link: string | null, _size: number, mobile: boolean) => {
      if (!link) return null;
      await this.receive(link, mobile);
      return `file:///cache/${memory}`;
    },
    prepareUpload: async (name: string, id: string, small: string) => {
      const photo = this.photos.find(one => one.id === id);
      if (!photo && !id.startsWith('file:')) throw new Error('This photo is gone');
      this.uploads.add(name);
      return { file: `file:///uploads/${name}?${id}`, fingerprint: `sha of ${photo?.copyOf ?? id}`, type: !photo ? 'image/jpeg' : photo.video ? 'video/mp4' : 'image/heic', bytes: photo?.bytes ?? 900, smallBytes: small.length };
    },
    clearUploads: async (except: string[]) => {
      this.uploads.forEach(name => except.includes(name) || this.uploads.delete(name));
    },
    sendFile: async (link: string, file: string, from: number, bytes: number, type: string | null, mobile: boolean) => this.send(link, file, from, bytes, type, mobile),
  };

  permission = async () => ({ granted: this.access === 'all', canAskAgain: true, accessPrivileges: this.access });
}
