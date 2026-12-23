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
