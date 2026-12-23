import type { ImageSourcePropType } from 'react-native';
import { useSettings } from './settings';

/** Limits for kept memories in the first version. */
export const LIMITS = { photos: 500, videos: 50 };

export type NewGroup = { id: string; place: string; when: string; count: number; photos: ImageSourcePropType[] };
export type KeptPlace = { id: string; place: string; when: string; kept: number; cover: ImageSourcePropType };

/** What the screens show. Task 3 fills it from the photos on the phone. */
export type Library = {
  keptPhotos: number;
  keptVideos: number;
  places: KeptPlace[];
  newCount: number;
  newGroups: NewGroup[];
  unplaced: number;
  hiddenAreas: number;
};

const EMPTY: Library = { keptPhotos: 0, keptVideos: 0, places: [], newCount: 0, newGroups: [], unplaced: 0, hiddenAreas: 0 };

export function useLibrary(): Library {
  const { examplePhotos } = useSettings();
  if (__DEV__ && examplePhotos) return require('../dev/example').EXAMPLE;
  return EMPTY;
}
