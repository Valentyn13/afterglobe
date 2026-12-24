import { text } from '../text';

export const DAY = 24 * 60 * 60 * 1000;

/** Midnight at the start of the day, where the user is now. */
export const dayOf = (time: number) => new Date(time).setHours(0, 0, 0, 0);

/** Midnight at the end of the day. A day is not always 24 hours long. */
export const nextDay = (time: number) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
};

const { months } = text.dates;

/** "today", "yesterday", "14 May" or "14 May 2025". */
export function formatDay(time: number, now = Date.now()) {
  // A day is 23 or 25 hours long when the clock changes, so round.
  const ago = Math.round((dayOf(now) - dayOf(time)) / DAY);
  if (ago === 0) return text.dates.today;
  if (ago === 1) return text.dates.yesterday;
  const date = new Date(time);
  const day = `${date.getDate()} ${months[date.getMonth()]}`;
  return date.getFullYear() === new Date(now).getFullYear() ? day : `${day} ${date.getFullYear()}`;
}

/** "Today, 18:32" or "14 May 2025, 18:32". */
export function formatDayAndTime(time: number, now = Date.now()) {
  const day = formatDay(time, now);
  const date = new Date(time);
  const two = (part: number) => String(part).padStart(2, '0');
  return `${day[0].toUpperCase()}${day.slice(1)}, ${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** "May 2025", "May to June 2025" or "December 2024 to January 2025". */
export function formatMonths(from: number, to: number) {
  const [first, last] = [new Date(from), new Date(to)];
  const end = `${months[last.getMonth()]} ${last.getFullYear()}`;
  if (first.getFullYear() !== last.getFullYear()) return `${months[first.getMonth()]} ${first.getFullYear()} to ${end}`;
  return first.getMonth() === last.getMonth() ? end : `${months[first.getMonth()]} to ${end}`;
}

/** Midnight at the start of a day. A month or day that does not exist goes on into the next one. */
export const dateOf = (year: number, month = 0, day = 1) => {
  const date = new Date(2000, month, day);
  // new Date(99, 0) would mean 1999.
  date.setFullYear(year, month, day);
  return date.getTime();
};

/** "2025", "July 2025", "10 May", "10 to 18 May", "28 April to 3 May" or "28 December 2024 to 3 January 2025". `until` is not included. */
export function formatPeriod(from: number, until: number) {
  const first = new Date(from);
  const last = new Date(until - 1);
  const [year, month] = [first.getFullYear(), first.getMonth()];
  if (from === dateOf(year) && until === dateOf(year + 1)) return String(year);
  if (from === dateOf(year, month) && until === dateOf(year, month + 1)) return `${months[month]} ${year}`;
  const sameYear = year === last.getFullYear();
  const day = (date: Date) => `${date.getDate()} ${months[date.getMonth()]}${sameYear ? '' : ` ${date.getFullYear()}`}`;
  if (sameYear && month === last.getMonth()) return first.getDate() === last.getDate() ? day(first) : `${first.getDate()} to ${day(last)}`;
  return `${day(first)} to ${day(last)}`;
}

/** The calendar year before this one. */
export const lastYear = (now = Date.now()) => {
  const year = new Date(now).getFullYear();
  return { from: dateOf(year - 1), until: dateOf(year) };
};

// Time zones south of the equator, by the last part of their name. Phones also use some older names, such as Enderbury.
const SOUTH = new Set(
  ('Luanda Bujumbura Gaborone Kinshasa Lubumbashi Brazzaville Nairobi Maseru Blantyre Maputo Windhoek Kigali Mbabane Dar_es_Salaam Johannesburg Lusaka Harare ' +
    'Buenos_Aires Cordoba Rosario Salta Jujuy Tucuman Catamarca ComodRivadavia La_Rioja San_Juan Mendoza San_Luis Rio_Gallegos Ushuaia La_Paz Noronha Belem Fortaleza Recife Araguaina Maceio Bahia Sao_Paulo ' +
    'Campo_Grande Cuiaba Santarem Porto_Velho Manaus Eirunepe Rio_Branco Porto_Acre Santiago Coyhaique Punta_Arenas Guayaquil Lima Asuncion Montevideo ' +
    'Pago_Pago Rarotonga Easter Galapagos Fiji Kanton Enderbury Noumea Norfolk Nauru Niue Auckland Chatham Tahiti Marquesas Gambier Port_Moresby Bougainville Pitcairn Guadalcanal Fakaofo Tongatapu Funafuti Efate Wallis Apia ' +
    'Cocos Christmas Chagos Comoro Antananarivo Mauritius Reunion Mahe Kerguelen Mayotte Stanley South_Georgia St_Helena Jakarta Pontianak Makassar Ujung_Pandang Jayapura Dili').split(' '),
);
const isSouth = (zone: string) => /^(Australia|Antarctica)\//.test(zone) || SOUTH.has(zone.split('/').pop()!);

const zoneOfPhone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';

/** The most recent summer where the user lives. The time zone tells which half of the Earth that is, so the app does not ask for the phone's location. */
export function lastSummer(now = Date.now(), zone = zoneOfPhone()) {
  const month = isSouth(zone) ? 11 : 5;
  const of = (year: number) => ({ from: dateOf(year, month), until: dateOf(year, month + 3) });
  const year = new Date(now).getFullYear();
  // A summer that has only just begun is already on the globe, with the last 2 weeks.
  return of(now - of(year).from > 14 * DAY ? year : year - 1);
}
