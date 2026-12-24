import { useCallback, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { keepAll, type KeepResult } from '../data/keeping';
import { MADE_UP, type Item } from '../data/library';
import { text } from '../text';

/** Keeps photos, and follows how it goes. */
export function useKeep() {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  /** These could not be saved. */
  const [failed, setFailed] = useState<number[]>([]);

  async function keep(items: Item[]): Promise<KeepResult> {
    const ids = items.map(({ id }) => id);
    setFailed([]);
    setProgress({ done: 0, total: ids.length });
    let result: KeepResult = { kept: [], failed: ids, refused: [] };
    try {
      result = await keepAll(ids, done => setProgress({ done, total: ids.length }));
    } catch (error) {
      console.warn('Photos could not be kept', error);
    }
    setProgress(null);
    setFailed(result.failed);
    if (result.kept.length) AccessibilityInfo.announceForAccessibility(text.keep.done(result.kept.length));
    return result;
  }
  const clear = useCallback(() => setFailed([]), []);
  return { keep, progress, failed, clear };
}

export const isMadeUp = ({ id }: Item) => id >= MADE_UP;
