import type { Feature, FeatureCollection, Point } from 'geojson';
import type { Dot, Item } from '../data/library';

/** How wide a kept picture is on the globe. */
export const PICTURE = 55;

/**
 * How close groups can get before they become one, when the user zooms out. The map decides this only at whole
 * zoom levels, so between them the distance on the screen is up to twice as large. Below 55, pictures can overlap.
 */
export const GROUPING = { early: 56, normal: 40, late: 28, latest: 18 };
export type Grouping = keyof typeof GROUPING;

/** The same distance for the closer view. A smaller one splits groups earlier when the user zooms in. */
export const SPLITTING = { late: 40, normal: 28, early: 18, earliest: 10 };
export type Splitting = keyof typeof SPLITTING;

/** The closer view starts at this zoom. About half of Europe is on the screen then. */
export const CLOSER = 3;

/** Both views. Coming closer makes distances twice as large, so with this limit it never joins groups again. */
export const viewsOf = (grouping: Grouping, splitting: Splitting) => {
  const far = GROUPING[grouping];
  return [
    { id: `far-${far}`, distance: far, zooms: { maxZoomLevel: CLOSER } },
    { id: `close-${Math.min(SPLITTING[splitting], far * 2)}`, distance: Math.min(SPLITTING[splitting], far * 2), zooms: { minZoomLevel: CLOSER } },
  ];
};

/** From this zoom, a group is opened even when its photos are from more than one town. */
const CLOSE_ENOUGH = 10;

// Every town gets a number, because the map can only find the smallest or largest number in a group, not a text.
const townNumbers = new Map<string, number>();
const townNames: string[] = [];
const TOWNS = 2 ** 13;
const IDS = 2 ** 20;
const DAY = 24 * 60 * 60 * 1000;

export type Shape = {
  shape: FeatureCollection<Point>;
  /** The names by number. */
  towns: string[];
  /** The pictures by name. See coverName. */
  covers: Map<string, NonNullable<Item['cover']>>;
};

/**
 * What the map needs. `cover` is one number that says how new a kept memory is, which one it is, and its town.
 * The largest one in a group is its newest memory, and that is the picture on the globe.
 */
export function toShape(dots: Dot[]): Shape {
  const covers: Shape['covers'] = new Map();
  const features = dots.map(({ id, lat, lng, townId, town, takenAt, cover }): Feature<Point> => {
    let number = townNumbers.get(townId);
    if (number == null) {
      number = townNames.push(town) - 1;
      townNumbers.set(townId, number);
    }
    const rank = cover ? (Math.max(1, Math.floor((takenAt ?? 0) / DAY)) * IDS + (id % IDS)) * TOWNS + number : 0;
    if (cover) covers.set(coverName(rank), cover);
    return { type: 'Feature', properties: { id, town: number, kept: cover ? 1 : 0, cover: rank }, geometry: { type: 'Point', coordinates: [lng, lat] } };
  });
  return { shape: { type: 'FeatureCollection', features }, towns: [...townNames], covers };
}

const keptTown = (otherwise: number) => ['case', ['==', ['get', 'kept'], 1], ['get', 'town'], otherwise];

/** What the map works out for each group. */
export const GROUP_PROPERTIES = {
  kept: ['+', ['get', 'kept']],
  cover: ['max', ['get', 'cover']],
  // The towns are the same when the smallest and the largest number are.
  townMin: ['min', ['get', 'town']],
  townMax: ['max', ['get', 'town']],
  keptTownMin: ['min', keptTown(TOWNS)],
  keptTownMax: ['max', keptTown(-1)],
};

/** The town of the newest memory in a group. */
export const COVER_TOWN = ['%', ['get', 'cover'], TOWNS];
/** The name of its picture. It is short, because the map can't write a number above two billion as text. */
export const COVER_NAME = ['to-string', ['%', ['floor', ['/', ['get', 'cover'], TOWNS]], IDS]];
export const coverName = (cover: number) => String(Math.floor(cover / TOWNS) % IDS);

export type Tapped = Feature<Point, { id?: number; town?: number; kept: number; cover: number; point_count?: number; townMin?: number; townMax?: number }>;

/** The one closest to the finger, because several can be under it. */
export function nearest(features: Tapped[], { longitude, latitude }: { longitude: number; latitude: number }) {
  const width = Math.cos((latitude * Math.PI) / 180);
  const distance = ({ geometry: { coordinates: [lng, lat] } }: Tapped) => Math.hypot((((lng - longitude + 540) % 360) - 180) * width, lat - latitude);
  return features.reduce<Tapped | undefined>((best, feature) => (!best || distance(feature) < distance(best) ? feature : best), undefined);
}

/** A group that covers more than one town is not a place yet. The globe flies closer instead of opening it. */
export const isWide = ({ properties }: Tapped, zoom: number) => !!properties.point_count && properties.townMin !== properties.townMax && zoom < CLOSE_ENOUGH;

/** The town of the newest memory, or of the phone photos when nothing is kept. */
export function townOf({ properties }: Tapped) {
  const number = properties.cover ? properties.cover % TOWNS : properties.town ?? properties.townMin ?? 0;
  return { id: [...townNumbers.keys()][number], name: townNames[number] };
}

/** The newest photo, or null when no photo has a date. */
export const newest = (dots: Dot[]) => dots.reduce<Dot | null>((best, dot) => ((dot.takenAt ?? 0) > (best?.takenAt ?? 0) ? dot : best), null);

/**
 * Mapbox has an open bug where a globe that is on the screen while the app starts stays blank, without an error
 * (mapbox-maps-ios#2436). Its center then moves towards the equator, which a working globe never does.
 */
export const looksBlank = ([, lat]: number[], asked: number[]) => Math.abs(lat - asked[1]) > 2;
