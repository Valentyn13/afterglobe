import type { Dot, Library, Picture } from '../data/library';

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
    ...many('Reykjavik', 64.1, -21.9, 97),
    ...many('Stockholm', 59.3, 18.1, 9),
    ...many('Paris', 48.9, 2.3, 61),
    ...many('Barcelona', 41.4, 2.2, 43),
    ...many('Athens', 38, 23.7, 52),
    ...many('Cairo', 30, 31.2, 18),
    ...many('Lviv', 49.84, 24.02, 12, PHOTOS.tower),
    ...many('Lisbon', 38.72, -9.15, 8, PHOTOS.tram),
    ...many('Rome', 41.89, 12.51, 5, PHOTOS.colosseum),
  ],
  periods: [],
  version: 0,
};

function many(town: string, lat: number, lng: number, amount: number, cover?: Picture): Dot[] {
  return Array.from({ length: amount }, (_, i) => ({ id: Math.round(Math.abs(lng) * 1000) + i, lat: lat + (i % 7) / 1000, lng: lng + (i % 5) / 1000, townId: town, town, takenAt: Date.UTC(2026, town === 'Lviv' ? 8 : 5, 1) - i * 1000, year: 2026, cover }));
}
