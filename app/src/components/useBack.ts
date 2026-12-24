import { useIsFocused } from '@react-navigation/native';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/** On Android, Back leaves a mode first, for example selecting, and only then the screen. */
export function useBack(on: boolean, leave: () => void) {
  const focused = useIsFocused();
  useEffect(() => {
    if (!on || !focused) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => listener.remove();
  }, [on, focused, leave]);
}
