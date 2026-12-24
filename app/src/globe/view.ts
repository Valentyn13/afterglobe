import type { Place } from '../data/areas';
import type { Item } from '../data/library';
import type { Range } from '../data/photos';
import { createStore } from '../data/store';

/** How the user looks at the globe now. It starts fresh each time the app opens. */
export const globeView = createStore<{
  /** Shows only photos from this year. Null shows all. */
  year: number | null;
  /** The globe flies to this memory, or to the newest photo from this period, once it is there. Or to a place, at once. */
  goTo: Range | { id: number } | Place | null;
  /** These were just kept, and are on their way to their place on the globe. */
  landing: { items: Item[]; place: string } | null;
  /** What just changed, for a short message: "Removed from Lviv". */
  changed: string | null;
  /** What adding older photos has found. It stays until the user closes it. */
  added: (Range & { found: number; placed: number; failed?: boolean }) | null;
  /** The map did not load, although there is internet. */
  failed: boolean;
}>({ year: null, goTo: null, landing: null, changed: null, added: null, failed: false });
