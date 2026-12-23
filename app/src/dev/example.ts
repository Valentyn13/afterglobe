import type { Library } from '../data/library';

export const PHOTOS = {
  street: require('../../assets/photos/lviv-evening-street.jpg'),
  tower: require('../../assets/photos/lviv-tower.jpg'),
  colosseum: require('../../assets/photos/rome-colosseum-dusk.jpg'),
  rome: require('../../assets/photos/rome-aerial.jpg'),
  tram: require('../../assets/photos/lisbon-tram-yellow.jpg'),
  bridge: require('../../assets/photos/lisbon-bridge.jpg'),
  sunset: require('../../assets/photos/portugal-sunset.jpg'),
};

/** The numbers and places from the designs, to compare the screens with them. Development only. */
export const EXAMPLE: Library = {
  keptPhotos: 22,
  keptVideos: 3,
  places: [
    { id: 'lviv', place: 'Lviv', when: 'September 2026', kept: 12, cover: PHOTOS.tower },
    { id: 'lisbon', place: 'Lisbon', when: 'May to June 2025', kept: 8, cover: PHOTOS.bridge },
    { id: 'rome', place: 'Rome', when: 'April 2024', kept: 5, cover: PHOTOS.colosseum },
  ],
  newCount: 20,
  newGroups: [
    { id: 'lviv', place: 'Lviv', when: '14 from today', count: 14, photos: [PHOTOS.street, PHOTOS.tower, PHOTOS.sunset] },
    { id: 'rome', place: 'Rome', when: '6 from yesterday', count: 6, photos: [PHOTOS.colosseum, PHOTOS.rome, PHOTOS.street] },
  ],
  unplaced: 6,
  hiddenAreas: 1,
  dots: [
    { lat: 49.84, lng: 24.02, kept: true },
    { lat: 38.72, lng: -9.15, kept: true },
    { lat: 41.89, lng: 12.51, kept: true },
    { lat: 50.45, lng: 30.52, kept: false },
  ],
};
