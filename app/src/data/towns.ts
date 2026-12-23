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
