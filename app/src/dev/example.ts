import { MADE_UP, type Dot, type Library, type Picture } from '../data/library';

export const PHOTOS = {
  street: require('../../assets/photos/lviv-evening-street.jpg'),
  tower: require('../../assets/photos/lviv-tower.jpg'),
  colosseum: require('../../assets/photos/rome-colosseum-dusk.jpg'),
  rome: require('../../assets/photos/rome-aerial.jpg'),
  tram: require('../../assets/photos/lisbon-tram-yellow.jpg'),
  bridge: require('../../assets/photos/lisbon-bridge.jpg'),
  sunset: require('../../assets/photos/portugal-sunset.jpg'),
};

const NEW = {
  lviv: many('Lviv', 49.84, 24.02, 14).map((item, i) => ({ ...item, id: MADE_UP + i, photo: [PHOTOS.street, PHOTOS.tower, PHOTOS.sunset][i % 3] })),
  rome: many('Rome', 41.89, 12.51, 6).map((item, i) => ({ ...item, id: MADE_UP + 100 + i, photo: [PHOTOS.colosseum, PHOTOS.rome, PHOTOS.street][i % 3] })),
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
    { id: 'lviv', place: 'Lviv', when: '14 from today', items: NEW.lviv },
    { id: 'rome', place: 'Rome', when: '6 from yesterday', items: NEW.rome },
  ],
  used: { photos: 22, videos: 3 },
  unplaced: many('', 0, 0, 6).map(item => ({ ...item, id: MADE_UP + 200 + item.id, townId: '', lat: null, lng: null })),
  areas: [{ id: 1, name: 'Home', lat: 49.8, lng: 24.1, meters: 500 }],
  dots: [
    ...NEW.lviv,
    ...NEW.rome,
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
  trips: [],
  version: 0,
};

function many(town: string, lat: number, lng: number, amount: number, cover?: Picture): Dot[] {
  return Array.from({ length: amount }, (_, i) => ({ id: MADE_UP + Math.round(Math.abs(lng) * 1000) + i, phoneId: null, video: false, seconds: 0, lat: lat + (i % 7) / 1000, lng: lng + (i % 5) / 1000, townId: town.toLowerCase(), town, takenAt: Date.UTC(2026, town === 'Lviv' ? 8 : 5, 1) - i * 1000, year: 2026, cover, photo: PHOTOS.street }));
}
