import { useEffect } from 'react';
import { AppState } from 'react-native';
import { refreshLibrary } from './library';
import { checkPhotos, photoStatus } from './photos';
import { useSettings } from './settings';

/** Looks for new photos when the app opens and each time the user comes back to it. Before the first launch is finished, it reads nothing. */
export function usePhotoChecks() {
  const { firstLaunchDone } = useSettings();
  useEffect(() => {
    if (!firstLaunchDone) return;
    const warn = (error: unknown) => console.warn('Photos could not be read', error);
    const refresh = () => {
      refreshLibrary().catch(warn);
    };
    const check = () => {
      checkPhotos().catch(warn);
    };
    let { access, version } = photoStatus.get();
    const stopFollowing = photoStatus.follow(() => {
      const now = photoStatus.get();
      if (now.access === access && now.version === version) return;
      ({ access, version } = now);
      refresh();
    });
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    refresh();
    check();
    return () => {
      stopFollowing();
      listener.remove();
    };
  }, [firstLaunchDone]);
}
