import { useSyncExternalStore } from 'react';

/** A value that screens can follow. */
export function createStore<T extends object>(initial: T) {
  let current = initial;
  const listeners = new Set<() => void>();
  const get = () => current;
  const follow = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    get,
    set(change: Partial<T>) {
      current = { ...current, ...change };
      listeners.forEach(listener => listener());
    },
    follow,
    use: () => useSyncExternalStore(follow, get),
  };
}
