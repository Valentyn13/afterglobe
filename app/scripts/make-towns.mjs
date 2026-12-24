// Makes src/data/towns.json and src/data/town-names.json from the GeoNames list (CC BY 4.0).
// Download https://download.geonames.org/export/dump/cities15000.zip, unzip it, then run:
//   node scripts/make-towns.mjs path/to/cities15000.txt
import { readFileSync, writeFileSync } from 'node:fs';

// Parts of a city, and towns that no longer exist. They would split one trip into many places.
const SKIP = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW']);

const towns = readFileSync(process.argv[2], 'utf8')
  .split('\n')
  .map(line => line.split('\t'))
  .filter(columns => columns.length > 14 && !SKIP.has(columns[7]))
  .map(columns => ({ name: columns[1], lat: +columns[4], lng: +columns[5], people: +columns[14], country: columns[8], state: columns[10], other: columns[3] }))
  // The search in towns.ts needs them in this order.
  .sort((a, b) => a.lat - b.lat || a.lng - b.lng);

const countryName = new Intl.DisplayNames('en', { type: 'region' });
const thousandths = value => Math.round(value * 1000);
// A big city reaches further from its center than a small town: about 1 km for 15,000 people, 15 km for 2.3 million.
const reach = people => Math.min(40, Math.round(Math.sqrt(people) / 100));

writeFileSync(
  new URL('../src/data/towns.json', import.meta.url),
  JSON.stringify({
    names: towns.map(town => town.name).join('\n'),
    // Latitude and longitude in thousandths of a degree, and the reach in km.
    places: towns.map(town => [thousandths(town.lat), thousandths(town.lng), reach(town.people)].join()).join(' '),
    // For the search: two letters for each town, and two more for each town in the United States, in the same order.
    countries: towns.map(town => town.country).join(''),
    states: towns.filter(town => town.country === 'US').map(town => town.state).join(''),
    countryNames: Object.fromEntries([...new Set(towns.map(town => town.country))].sort().map(code => [code, countryName.of(code)])),
  }),
);

// The same as `simple` in towns.ts, so the phone does not have to do it for every name. A test checks that.
const PLAIN = { ł: 'l', ø: 'o', ß: 'ss', đ: 'd', ð: 'd', ı: 'i', æ: 'ae', œ: 'oe', þ: 'th', ə: 'e' };
const simple = name =>
  name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’‘`]/g, '').replace(/[łøßđðıæœþə]/g, letter => PLAIN[letter]).replace(/[-.,/() ]+/g, ' ').trim();

// Names in other languages, only for the search: "Львів", "Wien". All in Cyrillic letters, and in Latin letters
// those of the larger cities. All of them would make the list twice as long.
const CYRILLIC = /^[\p{Script=Cyrillic}\s'’.-]+$/u;
const LATIN = /^[\p{Script=Latin}\s'’.-]+$/u;
const AIRPORT = /^[A-Z]{3}$/;
const others = ({ name, people, other }) => {
  const good = other.split(',').filter(one => one.length > 2 && one.length <= 30 && (CYRILLIC.test(one) || (people >= 100_000 && LATIN.test(one) && !AIRPORT.test(one))));
  const names = new Set(good.map(simple));
  names.delete(simple(name));
  return names.size ? `|${[...names].join('|')}|` : '';
};
writeFileSync(new URL('../src/data/town-names.json', import.meta.url), JSON.stringify(towns.map(others).join('\n')));
console.log(`${towns.length} towns`);
