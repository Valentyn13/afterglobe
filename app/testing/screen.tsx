import { useSyncExternalStore, type ReactNode } from 'react';
import type * as SafeArea from 'react-native-safe-area-context';

const real: typeof SafeArea = jest.requireActual('react-native-safe-area-context');
type Shape = { frame: { x: number; y: number; width: number; height: number }; insets: { top: number; right: number; bottom: number; left: number } };

export const UPRIGHT: Shape = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 62, right: 0, bottom: 34, left: 0 } };
/** The camera is at the side then, and an iPhone keeps both sides free. */
export const LYING: Shape = { frame: { x: 0, y: 0, width: 874, height: 402 }, insets: { top: 0, right: 62, bottom: 21, left: 62 } };

let now = UPRIGHT;
const listeners = new Set<() => void>();
/** The screen of the pretend phone. The user can turn it. */
export const screen = {
  turn(shape: Shape) {
    now = shape;
    listeners.forEach(listener => listener());
  },
};

function SafeAreaProvider({ children }: { children?: ReactNode }) {
  const { frame, insets } = useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => now,
  );
  return (
    <real.SafeAreaFrameContext.Provider value={frame}>
      <real.SafeAreaInsetsContext.Provider value={insets}>{children}</real.SafeAreaInsetsContext.Provider>
    </real.SafeAreaFrameContext.Provider>
  );
}
export const safeArea = { ...real, initialWindowMetrics: UPRIGHT, SafeAreaProvider };
