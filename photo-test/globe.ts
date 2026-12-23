import type { FeatureCollection, Point } from 'geojson';

/** Longitude first, as map data expects. */
export type Place = [lng: number, lat: number];
export type Dots = FeatureCollection<Point>;

export const TEST_DOTS = 20_000;
export const START: { center: Place; zoom: number } = { center: [15, 50], zoom: 1 };

export const toDots = (places: Place[]): Dots => ({
  type: 'FeatureCollection',
  features: places.map(coordinates => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates } })),
});

const CITIES: Place[] = [
  [24.03, 49.84], [-9.14, 38.72], [12.5, 41.9], [2.35, 48.86], [-0.13, 51.51], [18.07, 59.33], [-21.94, 64.15], [31.24, 30.04],
  [28.98, 41.01], [-74.01, 40.71], [-118.24, 34.05], [-43.17, -22.91], [18.42, -33.92], [139.69, 35.68], [100.5, 13.76], [151.21, -33.87],
];

/** Made-up places around well-known cities, the same on every run, so speeds can be compared. */
export function testPlaces(amount: number): Place[] {
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: amount }, (_, i) => {
    const [lng, lat] = CITIES[i % CITIES.length];
    // Squared, so most dots are close to the city and a few are far away.
    const distance = random() ** 2 * 6;
    const angle = random() * 2 * Math.PI;
    return [lng + Math.cos(angle) * distance, lat + Math.sin(angle) * distance];
  });
}

export function keyProblem(key: string): string | null {
  if (!key) return 'Add your Mapbox key to mapbox-key.ts, then install the app again.';
  if (key.startsWith('sk.')) return 'mapbox-key.ts has a secret key. Replace it with the public one, which starts with "pk.".';
  return key.startsWith('pk.') ? null : 'The key in mapbox-key.ts does not look right. A public key starts with "pk.".';
}

/**
 * Mapbox has an open bug where a globe shown while the app starts stays blank and reports no error
 * (mapbox-maps-ios#2436). The map then pulls its center towards the equator, which a working globe never does.
 */
export const looksBlank = ([, lat]: number[]) => Math.abs(lat - START.center[1]) > 2;
