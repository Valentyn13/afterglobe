import { useEffect, useRef, type RefObject } from 'react';
import type { FlatList, FlatListProps } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { margin } from '../theme/theme';

/** A phone on its side: wide enough for two things next to each other, and too low for things below each other. */
const SIDEWAYS = { wide: 560, low: 500 };
/** On a phone on its side, lines of text, messages and buttons do not get wider than this. */
export const WIDEST = 480;

/**
 * The size of the screen, and how far the content stays from its sides. A phone on its side has its camera, and
 * sometimes its three buttons, at the left or right. Inside a tab, the left side also has the tab bar. See BesideTabBar.
 */
export function useRoom(space = margin.screen) {
  // Not the size of the window, because Android can leave its own buttons out of that.
  const { width, height } = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const left = insets.left + space;
  const right = insets.right + space;
  return {
    width,
    height,
    insets,
    sideways: width >= SIDEWAYS.wide && height < SIDEWAYS.low,
    /** Between the sides. */
    room: width - left - right,
    /** For something that stands over the screen. */
    sides: { left, right },
    /** For something that fills the screen. */
    padding: { paddingLeft: left, paddingRight: right },
  };
}

/**
 * After the user turns the phone, more or fewer things fit next to each other, so everything in a list moves.
 * This scrolls the list back to what was at its top. `topOf` says how far to scroll for that.
 */
export function useSameTop<Row>(list: RefObject<FlatList<Row> | null>, columns: number, rows: Row[], isSame: (row: Row, seen: Row) => boolean, topOf: (index: number) => number) {
  const seen = useRef<Row | null>(null);
  const latest = useRef({ rows, isSame, topOf });
  latest.current = { rows, isSame, topOf };
  const before = useRef(columns);
  useEffect(() => {
    if (before.current === columns) return;
    before.current = columns;
    const top = seen.current;
    if (!top) return;
    const index = latest.current.rows.findIndex(row => latest.current.isSame(row, top));
    // The list itself does not know yet where its rows are now.
    list.current?.scrollToOffset({ offset: index > 0 ? latest.current.topOf(index) : 0, animated: false });
  }, [columns, list]);
  // The list does not allow these to change.
  return useRef<Pick<FlatListProps<Row>, 'viewabilityConfig' | 'onViewableItemsChanged'>>({
    viewabilityConfig: { itemVisiblePercentThreshold: 50 },
    onViewableItemsChanged: ({ viewableItems }) => {
      seen.current = viewableItems[0]?.item ?? null;
    },
  }).current;
}
