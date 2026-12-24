import { findTowns, townAt } from '../src/data/towns';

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

describe('the search', () => {
  const names = (typed: string) => findTowns(typed).map(({ name, where }) => `${name}, ${where}`);

  test('finds a town by the start of its name or of a word in it, and larger ones first', () => {
    expect(names('lviv')[0]).toBe('Lviv, Ukraine');
    expect(names('Par')[0]).toBe('Paris, France');
    expect(names('paris').slice(0, 2)).toEqual(['Paris, France', 'Paris, TX, United States']);
    expect(names('york')).toContain('New York City, NY, United States');
    expect(names('ork')).not.toContain('New York City, NY, United States');
    expect(findTowns('san')).toHaveLength(20);
  });

  test('accents, capitals and signs do not matter', () => {
    expect(names('SAO PAULO')[0]).toBe('São Paulo, Brazil');
    expect(names('são')).toContain('São Paulo, Brazil');
    expect(names('lodz')[0]).toBe('Łódź, Poland');
    expect(names('  kyiv ')[0]).toBe('Kyiv, Ukraine');
    expect(names('ivano frankivsk')[0]).toBe('Ivano-Frankivsk, Ukraine');
  });

  test('names in other languages work too', () => {
    const first = { Львів: 'Lviv', Львов: 'Lviv', льв: 'Lviv', Київ: 'Kyiv', Kiev: 'Kyiv', Рим: 'Rome', Roma: 'Rome', Wien: 'Vienna', Лісабон: 'Lisbon', 'Нью Йорк': 'New York City', 'Івано-Франківськ': 'Ivano-Frankivsk' };
    for (const [typed, town] of Object.entries(first)) expect([typed, findTowns(typed)[0]?.name]).toEqual([typed, town]);
    // An English name that starts like this still comes before another name that does.
    expect(names('lon')[0]).toBe('London, United Kingdom');
    // The list was made with the same rules as the search uses.
    const list = (require('../src/data/town-names.json') as string).split('\n');
    expect(list).toHaveLength((require('../src/data/towns.json') as { names: string }).names.split('\n').length);
    expect(list.join('')).not.toMatch(/[A-ZА-ЯІЇЄŁłøß'’.\-\u0300-\u036f]/);
  });

  test('towns with the same name can be told apart', () => {
    const same = names('springfield').filter(name => name.startsWith('Springfield, '));
    expect(same.length).toBeGreaterThan(5);
    // Two of them are neighbors in Pennsylvania.
    expect(new Set(same).size).toBeGreaterThanOrEqual(same.length - 1);
    expect(names('Rawson')).toEqual(expect.arrayContaining([expect.stringMatching(/^Rawson, near \S.*, Argentina$/)]));
    // The other city is in the same country.
    expect(names('San José').find(name => name.endsWith('Costa Rica'))).not.toContain('Managua');
  });

  test('says where the town is, and finds nothing for nonsense', () => {
    const [lviv] = findTowns('Lviv');
    expect(townAt(lviv.lat, lviv.lng).name).toBe('Lviv');
    for (const typed of ['', '   ', 'qqqq', '*', '(', '\\']) expect(findTowns(typed)).toEqual([]);
  });

  test('is quick while the user types', () => {
    findTowns('a');
    const start = Date.now();
    for (const typed of ['k', 'ky', 'kyi', 'kyiv']) findTowns(typed);
    expect(Date.now() - start).toBeLessThan(200);
  });
});
