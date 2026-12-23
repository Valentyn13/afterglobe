import { text } from '../text';

export const DAY = 24 * 60 * 60 * 1000;

/** Midnight at the start of the day, where the user is now. */
export const dayOf = (time: number) => new Date(time).setHours(0, 0, 0, 0);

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
