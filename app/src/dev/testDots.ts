import { MADE_UP, placesOf, type Dot, type Library } from '../data/library';

export const TEST_DOTS = 20_000;
export const TEST_MEMORIES = 500;

const CITIES: [string, number, number][] = [
  ['Lviv', 49.84, 24.03], ['Lisbon', 38.72, -9.14], ['Rome', 41.9, 12.5], ['Paris', 48.86, 2.35], ['London', 51.51, -0.13], ['Stockholm', 59.33, 18.07],
  ['Reykjavik', 64.15, -21.94], ['Cairo', 30.04, 31.24], ['Istanbul', 41.01, 28.98], ['New York', 40.71, -74.01], ['Los Angeles', 34.05, -118.24],
  ['Rio de Janeiro', -22.91, -43.17], ['Cape Town', -33.92, 18.42], ['Tokyo', 35.68, 139.69], ['Bangkok', 13.76, 100.5], ['Sydney', -33.87, 151.21],
];
const COVERS = [
  require('../../assets/photos/lviv-tower.jpg'),
  require('../../assets/photos/lisbon-tram-yellow.jpg'),
  require('../../assets/photos/rome-colosseum-dusk.jpg'),
  require('../../assets/photos/portugal-cove.jpg'),
];

/** Made-up photos around well-known cities. They are the same each time, so speeds can be compared. */
function make(amount: number, firstId: number, kept: boolean): Dot[] {
  let seed = firstId;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const now = Date.now();
  return Array.from({ length: amount }, (_, i) => {
    const [town, lat, lng] = CITIES[i % CITIES.length];
    // Squared, so most are close to the city and a few are far away.
    const distance = random() ** 2 * 6;
    const angle = random() * 2 * Math.PI;
    const near = distance < 0.3;
    const takenAt = now - i * 0.15 * 24 * 60 * 60 * 1000;
    return {
      id: MADE_UP + firstId + i,
      phoneId: null,
      video: false,
      seconds: 0,
      lat: lat + Math.sin(angle) * distance,
      lng: lng + Math.cos(angle) * distance,
      townId: near ? town : `near ${town} ${Math.round(angle * 3)}`,
      town: near ? town : `Near ${town}`,
      takenAt,
      year: new Date(takenAt).getFullYear(),
      [kept ? 'cover' : 'photo']: COVERS[i % COVERS.length],
    };
  });
}

let photos: Dot[] | undefined;
let memories: Dot[] | undefined;
let last: { real: Library; dots: boolean; kept: boolean; result: Library } | undefined;

export function withTestDots(real: Library, dots: boolean, kept: boolean): Library {
  if (last?.real !== real || last.dots !== dots || last.kept !== kept) {
    photos ??= make(TEST_DOTS, 1, false);
    memories ??= make(TEST_MEMORIES, TEST_DOTS + 1, true);
    last = { real, dots, kept, result: { ...real, ...(kept && { keptPhotos: TEST_MEMORIES, keptVideos: 0, places: placesOf(memories) }), dots: [...(dots ? photos : []), ...(kept ? memories : [])] } };
  }
  return last.result;
}
