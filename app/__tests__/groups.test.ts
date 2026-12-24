import type { Dot } from '../src/data/library';
import { dateOf, formatPeriod, lastSummer, lastYear } from '../src/data/dates';
import { around, coverName, isWide, looksBlank, nearest, newest, toShape, townOf, type Tapped } from '../src/globe/groups';

const DAY = 24 * 60 * 60 * 1000;
const make = (id: number, facts: Partial<Dot> = {}): Dot => ({ id, phoneId: String(id), video: false, seconds: 0, lat: 0, lng: 0, townId: 'lviv', town: 'Lviv', takenAt: id * DAY, year: 1970, ...facts });
const properties = (dots: Dot[]) => toShape(dots).shape.features.map(feature => feature.properties!);
const tapped = (facts: Partial<Tapped['properties']>, coordinates = [0, 0]) => ({ type: 'Feature', properties: { kept: 0, cover: 0, ...facts }, geometry: { type: 'Point', coordinates } } as Tapped);

test('the largest cover number belongs to the newest memory, and says its town', () => {
  const memories = [
    make(900_000, { takenAt: DAY * 20_000, townId: 'rome', town: 'Rome', cover: { uri: 'old' } }),
    make(3, { takenAt: DAY * 20_001, cover: { uri: 'new' } }),
    make(4, { takenAt: null, cover: { uri: 'no date' } }),
  ];
  const { covers, shape } = toShape(memories);
  const cover = Math.max(...shape.features.map(feature => feature.properties!.cover));
  expect(covers.get(coverName(cover))).toEqual({ uri: 'new' });
  expect(townOf(tapped({ cover }))).toEqual({ id: 'lviv', name: 'Lviv' });
  // The map must be able to hold the number exactly, and to write the name.
  expect(Number.isSafeInteger(cover)).toBe(true);
  expect(Number(coverName(cover))).toBeLessThan(2 ** 31);
  expect(new Set(covers.keys()).size).toBe(3);
});

test('a phone photo has no cover, and a town keeps its number', () => {
  const [first] = properties([make(1)]);
  expect(first).toMatchObject({ id: 1, kept: 0, cover: 0 });
  expect(properties([make(5, { townId: 'paris', town: 'Paris' }), make(6)])[1].town).toBe(first.town);
  expect(townOf(tapped({ point_count: 2, townMin: first.town, townMax: first.town })).name).toBe('Lviv');
});

test('the newest photo is where the globe opens', () => {
  expect(newest([])).toBeNull();
  expect(newest([make(1), make(9), make(4), make(12, { takenAt: null })])?.id).toBe(9);
});

test('the photo closest to the finger wins, also over the 180th meridian', () => {
  const [a, b] = [tapped({ id: 1 }, [179, 0]), tapped({ id: 2 }, [170, 0])];
  expect(nearest([b, a], { longitude: -179, latitude: 0 })).toBe(a);
  expect(nearest([], { longitude: 0, latitude: 0 })).toBeUndefined();
});

test('only a group with more than one town is wide, until the user is close', () => {
  const wide = tapped({ point_count: 5, townMin: 1, townMax: 2 });
  expect(isWide(wide, 3)).toBe(true);
  expect(isWide(wide, 11)).toBe(false);
  expect(isWide(tapped({ point_count: 5, townMin: 1, townMax: 1 }), 3)).toBe(false);
  expect(isWide(tapped({ id: 1, town: 1 }), 3)).toBe(false);
});

test('a blank globe has moved towards the equator', () => {
  expect(looksBlank([24, 11], [24, 49.8])).toBe(true);
  expect(looksBlank([24, 49.7], [24, 49.8])).toBe(false);
});

test.each([
  ['2025', dateOf(2025), dateOf(2026)],
  ['July 2025', dateOf(2025, 6), dateOf(2025, 7)],
  ['December 2025', dateOf(2025, 11), dateOf(2025, 12)],
  ['10 May', dateOf(2025, 4, 10), dateOf(2025, 4, 11)],
  ['10 to 18 May', dateOf(2025, 4, 10), dateOf(2025, 4, 19)],
  ['28 April to 3 May', dateOf(2025, 3, 28), dateOf(2025, 4, 4)],
  ['28 December 2024 to 3 January 2025', dateOf(2024, 11, 28), dateOf(2025, 0, 4)],
])('formats %s', (expected, from, until) => {
  expect(formatPeriod(from, until)).toBe(expected);
});

test('last year is the calendar year before this one', () => {
  expect(formatPeriod(lastYear(dateOf(2027, 0, 1)).from, lastYear(dateOf(2027, 0, 1)).until)).toBe('2026');
});

test.each([
  ['Europe/Kyiv', dateOf(2026, 11, 24), [2026, 5], [2026, 8]],
  ['Europe/Kyiv', dateOf(2027, 3, 1), [2026, 5], [2026, 8]],
  // This summer has just begun, and all of it is on the globe already.
  ['Europe/Kyiv', dateOf(2026, 5, 10), [2025, 5], [2025, 8]],
  ['Europe/Kyiv', dateOf(2026, 6, 1), [2026, 5], [2026, 8]],
  ['Australia/Sydney', dateOf(2026, 11, 24), [2026, 11], [2027, 2]],
  ['Australia/Sydney', dateOf(2026, 5, 24), [2025, 11], [2026, 2]],
  // Android uses this older name.
  ['America/Buenos_Aires', dateOf(2026, 1, 1), [2025, 11], [2026, 2]],
  ['America/New_York', dateOf(2026, 1, 1), [2025, 5], [2025, 8]],
  ['', dateOf(2026, 1, 1), [2025, 5], [2025, 8]],
])('the last summer in %s', (zone, now, from, until) => {
  expect(lastSummer(now, zone)).toEqual({ from: dateOf(from[0], from[1]), until: dateOf(until[0], until[1]) });
});

describe('the whole trip on the globe', () => {
  const at = (lat: number, lng: number) => ({ lat, lng });

  test('one town is close, and a larger trip is farther away', () => {
    const town = around([at(41.9, 12.49), at(41.9, 12.49)]);
    expect(town).toMatchObject({ zoom: 9 });
    expect(town.lat).toBeCloseTo(41.9);
    const country = around([at(45.46, 9.19), at(41.9, 12.49), at(40.85, 14.27)]);
    const world = around([at(41.9, 12.49), at(35.68, 139.69)]);
    expect(country.zoom).toBeGreaterThan(world.zoom);
    expect(country.zoom).toBeLessThan(9);
    expect(country.zoom).toBeGreaterThan(3);
    expect(world.zoom).toBeGreaterThanOrEqual(1);
  });

  test('a town with many photos does not pull it to one side, and the date line does not either', () => {
    const middle = around([...Array(500).fill(at(0, 0)), at(0, 20)]);
    expect(middle.lng).toBeCloseTo(10);
    const fiji = around([at(-18, 178), at(-18, -178)]);
    expect(Math.abs(fiji.lng)).toBeCloseTo(180);
    expect(fiji.zoom).toBeGreaterThan(3);
  });

  test('places on opposite sides still give a place to fly to', () => {
    expect(around([at(0, 0), at(0, 180)])).toMatchObject({ lat: 0, lng: 0, zoom: 1 });
  });
});
