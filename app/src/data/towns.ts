import { metersBetween } from './areas';

/** `id` stays the same for every photo from the same place, so photos can be grouped by it. */
export type Town = { id: string; name: string };

/** From this far, the app says "Near Lviv". */
const NEAR_KM = 50;
/** From this far, a town says nothing useful about the place. For example on an ocean. */
const FAR_KM = 300;
const FAR: Town = { id: 'far', name: 'Far from any town' };

const EARTH_KM = 6371;
const KM_PER_DEGREE = (Math.PI * EARTH_KM) / 180;
const LONGEST_REACH = 40;

type Towns = { names: string[]; keys: string[]; lat: Float64Array; x: Float64Array; y: Float64Array; z: Float64Array; reach: Float64Array };

/** A point on a ball with radius 1. Distances then work the same at the poles and at the date line. */
function point(lat: number, lng: number) {
  const a = (lat * Math.PI) / 180;
  const b = (lng * Math.PI) / 180;
  return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)] as const;
}

let loaded: Towns | undefined;

/** The list is from GeoNames. scripts/make-towns.mjs makes it, sorted from south to north. */
function load(): Towns {
  const { names, places } = require('./towns.json') as { names: string; places: string };
  const rows = places.split(' ');
  const make = () => new Float64Array(rows.length);
  const towns: Towns = { names: names.split('\n'), keys: rows, lat: make(), x: make(), y: make(), z: make(), reach: make() };
  rows.forEach((row, i) => {
    const [lat, lng, reach] = row.split(',').map(Number);
    towns.lat[i] = lat / 1000;
    [towns.x[i], towns.y[i], towns.z[i]] = point(lat / 1000, lng / 1000);
    towns.reach[i] = reach;
  });
  return towns;
}

const answers = new Map<string, Town>();

/** Finds the nearest town on the phone, without the internet. People take many photos in one place, so it remembers the answer for each square kilometer. */
export function townAt(lat: number, lng: number): Town {
  const square = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  let town = answers.get(square);
  if (!town) {
    const [squareLat, squareLng] = square.split(',').map(Number);
    town = nearest(squareLat, squareLng);
    answers.set(square, town);
  }
  return town;
}

/** A big city reaches further than a small town. */
function nearest(lat: number, lng: number): Town {
  const towns = (loaded ??= load());
  const { names, keys, x, y, z, reach } = towns;
  const [px, py, pz] = point(lat, lng);
  let best = Infinity;
  let found = -1;
  /** Returns false when every town further in this direction is too far north or south to win. */
  const look = (i: number) => {
    if (Math.abs(towns.lat[i] - lat) * KM_PER_DEGREE - LONGEST_REACH > Math.min(best, FAR_KM)) return false;
    const dx = x[i] - px;
    const dy = y[i] - py;
    const dz = z[i] - pz;
    // A straight line through the Earth. For the distances that matter here, it is as long as the way over the ground.
    const km = EARTH_KM * Math.sqrt(dx * dx + dy * dy + dz * dz) - reach[i];
    if (km < best) {
      best = km;
      found = i;
    }
    return true;
  };
  let north = firstFrom(towns.lat, lat);
  let south = north - 1;
  while (north < names.length || south >= 0) {
    north = north < names.length && look(north) ? north + 1 : names.length;
    south = south >= 0 && look(south) ? south - 1 : -1;
  }
  if (best > FAR_KM) return FAR;
  return best > NEAR_KM ? { id: `near ${keys[found]}`, name: `Near ${names[found]}` } : { id: keys[found], name: names[found] };
}

/** The first position in a sorted list with a value of at least `value`. */
function firstFrom(sorted: Float64Array, value: number) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (sorted[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

// ---------------------------------------------------------------- Search

export type FoundTown = { key: string; name: string; /** "Ukraine", "TX, United States", or "near Córdoba, Argentina". */ where: string; lat: number; lng: number };

/** Letters that do not fall apart into a plain letter and an accent. */
const PLAIN: Record<string, string> = { ł: 'l', ø: 'o', ß: 'ss', đ: 'd', ð: 'd', ı: 'i', æ: 'ae', œ: 'oe', þ: 'th', ə: 'e' };

/** "São Paulo" and "sao paulo" are the same. */
function simple(name: string) {
  const small = name.toLowerCase();
  if (/^[a-z ]*$/.test(small)) return small;
  return small
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘`]/g, '')
    .replace(/[łøßđðıæœþə]/g, letter => PLAIN[letter])
    .replace(/[-.,/()| ]+/g, ' ')
    .trim();
}

type Search = { names: string[]; /** For each town "|lvov|львів|", or nothing. */ others: string[]; places: string[]; countries: string; countryNames: Record<string, string>; states: Map<number, string> };
let search: Search | undefined;

function loadSearch(): Search {
  const { names, keys } = (loaded ??= load());
  const { countries, countryNames, states } = require('./towns.json') as { countries: string; states: string; countryNames: Record<string, string> };
  const byTown = new Map<number, string>();
  for (let i = 0; i < names.length; i++) if (countries.slice(2 * i, 2 * i + 2) === 'US') byTown.set(i, states.slice(2 * byTown.size, 2 * byTown.size + 2));
  const others = (require('./town-names.json') as string).split('\n');
  return { names: names.map(simple), others, places: keys, countries, countryNames, states: byTown };
}

/**
 * Towns whose name starts with this, or has a word that does. Many names in other languages work too: "Львів", "Wien". It uses only the list in the app, so it works without
 * the internet and nobody sees what the user looks for. The whole name comes first, and then larger towns.
 */
export function findTowns(text: string, most = 20): FoundTown[] {
  const wanted = simple(text.trim());
  if (!wanted) return [];
  const { names, others, places, countries, countryNames, states } = (search ??= loadSearch());
  const { names: written, reach } = loaded!;
  const found: { i: number; rank: number }[] = [];
  names.forEach((name, i) => {
    const other = others[i];
    const rank =
      name === wanted || other.includes(`|${wanted}|`) ? 200
      : name.startsWith(wanted) ? 100
      : other.includes(`|${wanted}`) ? 50
      : name.includes(` ${wanted}`) ? 0
      : -1;
    if (rank >= 0) found.push({ i, rank: rank + reach[i] });
  });
  const towns = found
    .sort((a, b) => b.rank - a.rank)
    .slice(0, most)
    .map(({ i }) => {
      const [lat, lng] = places[i].split(',').map(value => Number(value) / 1000);
      return { key: places[i], name: written[i], where: [states.get(i), countryNames[countries.slice(2 * i, 2 * i + 2)]].filter(Boolean).join(', '), lat, lng };
    });
  // Two with the same name in the same country need one thing more.
  const same = towns.filter(town => towns.some(other => other !== town && other.name === town.name && other.where === town.where));
  for (const town of same) {
    const city = cityNear(town);
    if (city) town.where = `near ${city}, ${town.where}`;
  }
  return towns;
}

/** The nearest city that is not this town, in the same country. In a small country it can be a smaller one. The numbers are the reach. */
function cityNear(town: FoundTown) {
  const { names, reach, keys } = loaded!;
  const { countries } = search!;
  const country = (i: number) => countries.slice(2 * i, 2 * i + 2);
  const home = country(keys.indexOf(town.key));
  for (const least of [5, 3, 1]) {
    let [best, distance] = ['', Infinity];
    keys.forEach((key, i) => {
      if (reach[i] < least || country(i) !== home || names[i] === town.name) return;
      const [lat, lng] = key.split(',').map(value => Number(value) / 1000);
      const meters = metersBetween(town, { lat, lng });
      if (meters < distance) [best, distance] = [names[i], meters];
    });
    if (best) return best;
  }
}
