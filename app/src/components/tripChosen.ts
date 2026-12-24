import { useEffect, useRef } from 'react';
import { createStore } from '../data/store';

/** The user has just chosen a trip for several photos. `title` says what changed. The sheet closes, and the list below it shows this. */
export const tripChosen = createStore<{ title: string | null }>({ title: null });

/** Runs once after each choice. */
export function useTripChosen(then: (title: string) => void) {
  const latest = useRef(then);
  latest.current = then;
  useEffect(
    () =>
      tripChosen.follow(() => {
        const { title } = tripChosen.get();
        if (title) latest.current(title);
      }),
    [],
  );
}
