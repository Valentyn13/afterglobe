// Makes src/data/towns.json from the GeoNames list (CC BY 4.0).
// Download https://download.geonames.org/export/dump/cities15000.zip, unzip it, then run:
//   node scripts/make-towns.mjs path/to/cities15000.txt
import { readFileSync, writeFileSync } from 'node:fs';

// Parts of a city, and towns that no longer exist. They would split one trip into many places.
const SKIP = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW']);

const towns = readFileSync(process.argv[2], 'utf8')
  .split('\n')
  .map(line => line.split('\t'))
  .filter(columns => columns.length > 14 && !SKIP.has(columns[7]))
  .map(columns => ({ name: columns[1], lat: +columns[4], lng: +columns[5], people: +columns[14] }))
  // The search in towns.ts needs them in this order.
  .sort((a, b) => a.lat - b.lat || a.lng - b.lng);

const thousandths = value => Math.round(value * 1000);
// A big city reaches further from its center than a small town: about 1 km for 15,000 people, 15 km for 2.3 million.
const reach = people => Math.min(40, Math.round(Math.sqrt(people) / 100));

writeFileSync(
  new URL('../src/data/towns.json', import.meta.url),
  JSON.stringify({
    names: towns.map(town => town.name).join('\n'),
    // Latitude and longitude in thousandths of a degree, and the reach in km.
    places: towns.map(town => [thousandths(town.lat), thousandths(town.lng), reach(town.people)].join()).join(' '),
  }),
);
console.log(`${towns.length} towns`);
