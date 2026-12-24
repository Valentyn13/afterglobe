import { useEffect } from 'react';
import { Notice } from '../components/Messages';
import { formatPeriod } from '../data/dates';
import { useLibrary } from '../data/library';
import { text } from '../text';
import { globeView } from './view';

const words = text.olderPhotos.result;
const SHOWN = 8000;

/** What adding older photos has found, also when that is nothing. */
export function AddedNotice() {
  const { added } = globeView.use();
  const { areas } = useLibrary();
  // Good news goes away by itself, because the photos are on the globe. The rest waits for the user.
  useEffect(() => {
    if (!added?.placed) return;
    const timer = setTimeout(() => globeView.set({ added: null }), SHOWN);
    return () => clearTimeout(timer);
  }, [added]);
  if (!added) return null;
  const { from, until, found, placed, failed } = added;
  const period = formatPeriod(from, until);
  const says = failed
    ? { title: words.failed, body: words.failedBody }
    : !found
    ? { title: words.nothing(period), body: areas.length ? words.nothingToShow : words.nothingBody }
    : !placed
    ? { title: words.noPlace(period), body: words.noPlaceBody(found) }
    : { title: words.done(period), body: words.found(placed, found - placed) };
  return <Notice kind={failed ? 'error' : 'info'} icon={placed ? 'tick' : failed ? 'alert' : 'unplaced'} {...says} action={{ title: words.ok, onPress: () => globeView.set({ added: null }) }} />;
}
