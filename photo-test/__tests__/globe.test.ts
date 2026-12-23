import { START, keyProblem, looksBlank, testPlaces, toDots } from '../globe';

test('only a public Mapbox key is accepted', () => {
  expect(keyProblem('pk.abc')).toBeNull();
  expect(keyProblem('')).toMatch('Add your Mapbox key');
  expect(keyProblem('sk.abc')).toMatch('secret key');
  expect(keyProblem('abc')).toMatch('does not look right');
});

test('test dots are the same every time and stay on the map', () => {
  const places = testPlaces(20_000);
  expect(places).toHaveLength(20_000);
  expect(testPlaces(20_000)).toEqual(places);
  expect(places.every(([lng, lat]) => Math.abs(lng) <= 180 && Math.abs(lat) <= 85)).toBe(true);
  expect(toDots(places.slice(0, 1)).features[0].geometry.coordinates).toEqual(places[0]);
});

test('a globe pulled towards the equator counts as blank', () => {
  expect(looksBlank(START.center)).toBe(false);
  expect(looksBlank([15, 27.03])).toBe(true);
});
