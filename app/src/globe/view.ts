import type { Place } from '../data/areas';
import type { Item } from '../data/library';
import type { Range } from '../data/photos';
import { createStore } from '../data/store';

/** How the user looks at the globe now. It starts fresh each time the app opens. */
export const globeView = createStore<{
  /** Shows only photos from this year, or only this trip. Never both. Null shows all. */
  year: number | null;
  trip: number | null;
  /** The globe flies to this memory, or to the newest photo from this period, once it is there. Or to a place or all of a trip, at once. */
  goTo: Range | { id: number } | { trip: number } | Place | null;
  /** These were just kept, and are on their way to their place on the globe. */
  landing: { items: Item[]; place: string } | null;
  /** What just changed, for a short message: "Removed from Lviv". */
  changed: string | null;
  /** What adding older photos has found. It stays until the user closes it. */
  added: (Range & { found: number; placed: number; failed?: boolean }) | null;
  /** The map did not load, although there is internet. */
  failed: boolean;
}>({ year: null, trip: null, goTo: null, landing: null, changed: null, added: null, failed: false });

/** The user is about to see these on the globe. A chosen trip stays only when all of them are in it. */
export const widerFor = (items: Item[]) => ({ year: null, trip: items.every(({ trip }) => trip === globeView.get().trip) ? globeView.get().trip : null });

/** Shows only this trip, and the globe turns to it. */
export function showTrip({ id, items }: { id: number; items: Item[] }) {
  globeView.set({ year: null, trip: id, goTo: items.some(({ lat }) => lat != null) ? { trip: id } : null, landing: null, changed: null });
}
