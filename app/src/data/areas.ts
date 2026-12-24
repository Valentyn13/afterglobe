import type { SQLiteDatabase } from 'expo-sqlite';

export type Place = { lat: number; lng: number };
/** Photos inside do not show anywhere in the app. */
export type Area = Place & { id: number; name: string; meters: number };

/** From the middle to the edge. */
export const SIZES = [200, 500, 1000, 2000, 5000];

const EARTH = 6_371_000;
const RADIANS = Math.PI / 180;

/** Over the ground. It also works over the 180th meridian and near the poles. */
export function metersBetween(a: Place, b: Place) {
  const north = Math.sin(((b.lat - a.lat) * RADIANS) / 2);
  const east = Math.sin(((b.lng - a.lng) * RADIANS) / 2);
  const part = north * north + Math.cos(a.lat * RADIANS) * Math.cos(b.lat * RADIANS) * east * east;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(part)));
}

/** A degree to the north is at least this long, so most photos need no real calculation. */
const DEGREE = 110_000;

/** The hidden area that this place is in, if any. */
export const areaAt = <A extends Place & { meters: number }>(areas: A[], place: Place) =>
  areas.find(area => Math.abs(area.lat - place.lat) * DEGREE <= area.meters && metersBetween(area, place) <= area.meters);

export const readAreas = (db: SQLiteDatabase) => db.getAllAsync<Area>('SELECT id, name, lat, lng, meters FROM hidden_areas ORDER BY id');
