import { addPeriod, type Range } from '../data/photos';
import { saveSettings } from '../data/settings';
import { globeView } from './view';

/** Adds a period, and tells the globe what was found. The user can close the sheet and use the globe while it reads. Returns true when there is something to see. */
export async function addOlder(range: Range) {
  globeView.set({ added: null });
  try {
    const result = await addPeriod(range.from, range.until);
    if (!result) return false;
    globeView.set({ added: { ...range, ...result } });
    if (!result.placed) return false;
    // Otherwise the user would not see what they just added.
    globeView.set({ year: null, trip: null });
    saveSettings({ showPhonePhotos: true });
    return true;
  } catch (error) {
    console.warn('Older photos could not be added', error);
    globeView.set({ added: { ...range, found: 0, placed: 0, failed: true } });
    return false;
  }
}
