import { useEffect } from 'react';
import { AppState } from 'react-native';
import { NetworkStateType, useNetworkState } from 'expo-network';
import { photoStatus } from './photos';
import { useSettings } from './settings';
import { exchange, upload } from './uploads';

/** Sends what waits, and gets what is new in the account: after logging in, after keeping something, when the internet is back, and when the user comes back to the app. */
export function useUploads() {
  const { account, firstLaunchDone, autoUpload, uploadOnMobile } = useSettings();
  const { isConnected, isInternetReachable, type } = useNetworkState();
  const connection = isConnected === false || isInternetReachable === false ? 'none' : type === NetworkStateType.CELLULAR ? 'mobile' : 'wifi';
  const ready = !!account && firstLaunchDone;
  useEffect(() => {
    if (!ready) return;
    exchange(connection);
    let { version } = photoStatus.get();
    const stopFollowing = photoStatus.follow(() => {
      if (photoStatus.get().version === version) return;
      ({ version } = photoStatus.get());
      upload(connection);
    });
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') exchange(connection);
    });
    return () => {
      stopFollowing();
      listener.remove();
    };
  }, [ready, account?.id, connection, autoUpload, uploadOnMobile]);
}
