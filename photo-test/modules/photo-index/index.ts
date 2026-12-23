import { NativeModule, requireNativeModule } from 'expo';

export type LibraryItem = {
  id: string;
  video: boolean;
  screenshot: boolean;
  width: number;
  height: number;
  seconds: number;
  takenAt?: number;
  lat?: number;
  lng?: number;
  /** Android only. */
  folder?: string;
  /** Android only. True when the file could not be opened, so its place is unknown. */
  unreadable?: boolean;
};

export type ScanResult = {
  token: string;
  total: number;
  queryMs: number;
  firstBatchMs: number;
  totalMs: number;
};

export type Changes =
  | { rescan: true }
  | { rescan: false; token: string; added: LibraryItem[]; updated: number; deletedIds: string[] };

export type CloudCheck = { checked: number; inCloud: number; inCloudWithLocation: number };

export type VideoFacts = {
  width: number;
  height: number;
  sound: boolean;
  location: boolean;
  takenAt?: number | null;
  hdr: boolean;
  bytes?: number;
};

export type ReduceResult = {
  loadMs: number;
  reduceMs: number;
  seconds: number;
  before: VideoFacts;
  after: VideoFacts;
};

type Events = { onBatch: (event: { items: LibraryItem[]; total: number }) => void };

declare class PhotoIndexModule extends NativeModule<Events> {
  hasLocationAccess(): boolean;
  /**
   * Sends items taken since the given time in batches through `onBatch`, newest first. Use 0 for the
   * whole library. `threads` is used on Android only.
   */
  scan(batchSize: number, threads: number, since: number): Promise<ScanResult>;
  /** `knownIds` is used on Android only, where the system does not report deletions. */
  changesSince(token: string, knownIds: string[]): Promise<Changes>;
  thumbnail(id: string): Promise<string | null>;
  checkCloud(sampleSize: number): Promise<CloudCheck | null>;
  findLargeVideo(): Promise<LibraryItem | null>;
  reduceVideo(id: string): Promise<ReduceResult>;
  saveState(json: string): Promise<void>;
  loadState(): Promise<string | null>;
}

export default requireNativeModule<PhotoIndexModule>('PhotoIndex');
