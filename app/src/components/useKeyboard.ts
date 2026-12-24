import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useRoom } from './useRoom';

/** How much of the screen the keyboard covers. The app goes behind it on both systems. */
export function useKeyboard() {
  const { height } = useRoom();
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    // An iPhone says it before the keyboard moves, and Android only after that.
    const [show, hide] = Platform.OS === 'ios' ? (['keyboardWillShow', 'keyboardWillHide'] as const) : (['keyboardDidShow', 'keyboardDidHide'] as const);
    const listeners = [Keyboard.addListener(show, ({ endCoordinates }) => setTop(endCoordinates.screenY)), Keyboard.addListener(hide, () => setTop(null))];
    return () => listeners.forEach(listener => listener.remove());
  }, []);
  return top == null ? 0 : Math.max(0, height - top);
}
