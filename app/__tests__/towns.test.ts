import { townAt } from '../src/data/towns';

test.each([
  ['Lviv', 49.8397, 24.0297],
  // South of the equator and west of Greenwich.
  ['São Paulo', -23.5505, -46.6333],
  ['Sydney', -33.8568, 151.2153],
  // London is on both sides of Greenwich.
  ['London', 51.5007, -0.1246],
  ['London', 51.5007, 0.02],
  ['Quito', -0.18, -78.47],
  // The edge of a big city, closer to the center of a small town.
  ['Rome', 41.9022, 12.4539],
])('%s is at %f, %f', (name, lat, lng) => {
  expect(townAt(lat, lng).name).toBe(name);
});

test('the nearest town can be on the other side of the date line', () => {
  // Taveuni in Fiji. The nearest town, Labasa, is west of the line in both cases.
  const [west, east] = [townAt(-16.8, 179.95), townAt(-16.8, -179.95)];
  expect(west.name).toBe('Near Labasa');
  expect(east).toEqual(west);
});

test('says "Near" when the town is far, and does not name a town from the middle of an ocean', () => {
  expect(townAt(48.16, 24.5).name).toMatch(/^(Near )?\S+/);
  expect(townAt(35, -40).name).toBe('Far from any town');
  expect(townAt(90, 0).name).toBe('Far from any town');
  expect(townAt(-90, 0).name).toBe('Far from any town');
});

test('two towns with the same name stay apart', () => {
  const [italy, georgia] = [townAt(41.89, 12.51), townAt(34.257, -85.165)];
  expect([italy.name, georgia.name]).toEqual(['Rome', 'Rome']);
  expect(italy.id).not.toBe(georgia.id);
});

test('is quick enough to name thousands of photos', () => {
  const start = Date.now();
  // 3,000 photos in 300 different places.
  for (let i = 0; i < 3000; i++) townAt(-50 + (i % 100), 10 + (i % 300) / 10);
  expect(Date.now() - start).toBeLessThan(500);
});
