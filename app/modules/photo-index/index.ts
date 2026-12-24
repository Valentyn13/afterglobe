import { NativeModule, requireNativeModule } from 'expo';

/** One photo or video on the phone. Screenshots and screen recordings are never sent. */
export type LibraryItem = {
  id: string;
  video: boolean;
  width: number;
  height: number;
  seconds: number;
  takenAt?: number;
  lat?: number;
  lng?: number;
  /** Android only. The size of the file. */
  bytes?: number;
  /** Android only. True when the file could not be opened, so its place is unknown. */
  unreadable?: boolean;
};

export type ScanResult = {
  /** Means "everything up to now is known". Taken before the scan starts reading. */
  token: string;
  /** How many items were sent. The last ones can arrive after the scan reports that it is done. */
  sent: number;
  stopped: boolean;
};

export type Changes =
  /** `idsChanged`: Android has rebuilt its list, so an old id can now belong to another photo. */
  | { rescan: true; idsChanged: boolean }
  | {
      rescan: false;
      token: string;
      added: LibraryItem[];
      /** Edited, or back from the trash. iOS also reports photos here that the user did not touch. */
      updated: LibraryItem[];
      /** On iOS this can contain photos that the app never knew. */
      deletedIds: string[];
    };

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

type Events = {
  /** `done` and `total` also count the screenshots that are left out. */
  onBatch: (event: { scan: number; items: LibraryItem[]; done: number; total: number }) => void;
  /** iOS only: a photo or video is being downloaded from iCloud. `progress` goes from 0 to 1. */
  onDownload: (event: { id: string; progress: number }) => void;
};

declare class PhotoIndexModule extends NativeModule<Events> {
  /** Where preview copies are. It can change when the app is updated, so save only file names. */
  previewFolder: string;
  /** False on Android when the user did not allow the app to read places. */
  hasLocationAccess(): boolean;
  /** Sends items taken from `from` until just before `to`, newest first, through `onBatch`. 0 means no limit. */
  scan(scan: number, from: number, to: number): Promise<ScanResult>;
  stopScan(scan: number): void;
  /** `knownIds` is used on Android only, where the system does not report deletions. */
  changesSince(token: string, knownIds: string[]): Promise<Changes>;
  /** Looks for photos the app already knows. On Android their id may have changed, so it returns everything with the same date. */
  find(known: { id: string; takenAt: number | null }[]): Promise<LibraryItem[]>;
  /** A JPEG file in the cache, with the long side near `size`. Small ones, up to 512, can be larger. Null when the photo cannot be opened. */
  picture(id: string, size: number): Promise<string | null>;
  /** An address that a video player can open. */
  videoFile(id: string): Promise<string>;
  /** Makes a preview copy of a kept photo or video and returns its file name. */
  savePreview(id: string): Promise<string>;
  deletePreview(name: string): Promise<void>;
  /** How many bytes the pictures from `picture` take. */
  temporarySize(): Promise<number>;
  /** Deletes the pictures from `picture`. They are made again when needed. It never touches preview copies. */
  clearTemporary(): Promise<void>;
  /** Makes the small picture of a kept memory for the map, with an amber edge, and returns its path. The file must not change later. */
  mapPicture(file: string): Promise<string>;
  /** iOS only: opens the phone's list of selected photos, and returns after the user has closed it. */
  chooseMorePhotos(): Promise<void>;
  /** For the upload phase. */
  reduceVideo(id: string): Promise<ReduceResult>;
}

export default requireNativeModule<PhotoIndexModule>('PhotoIndex');
