import { memo, useCallback, useMemo, type ReactElement, type Ref } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { formatDayAndTime } from '../data/dates';
import { pictureOf, type Item } from '../data/library';
import { tooLong } from '../data/limits';
import { text } from '../text';
import { colors, margin } from '../theme/theme';
import { Press } from './Press';
import { PhotoTile } from './PhotoTile';
import { Txt } from './Txt';

const GAP = 4;
const TITLE = 48;
/** Tiles are about this wide. A phone gets three next to each other. */
const TILE = 150;

/** A button at the end of a title. */
type TitleAction = { title: string; label: string; onPress: () => void };
export type Section = { title?: string; action?: TitleAction; items: Item[] };
type Row = { key: string; title: string; action?: TitleAction } | { key: string; items: Item[] };
type OnItem = (item: Item) => void;

type Props = {
  sections: Section[];
  header?: ReactElement;
  /** The selected photos, while the user selects. */
  picked: ReadonlySet<number> | null;
  /** Says which ones the user can't select. */
  off?: (item: Item) => boolean;
  onPress: OnItem;
  onLongPress?: OnItem;
  bottom: number;
  /** Everything here is kept, so the photos need no amber edge. */
  allKept?: boolean;
  /** For a screen where the user changes it. A tick can be there before the memory is saved. */
  isKept?: (item: Item) => boolean;
  /** What holding a photo does, for screen readers. */
  hint?: string;
  ref?: Ref<FlatList<Row>>;
};

const wasKept = (item: Item) => !!item.cover;
const digits = (items: Item[], is: (item: Item) => boolean) => items.map(item => (is(item) ? '1' : '0')).join('');

export const describe = ({ video, town, takenAt }: Item) => [video ? text.video : text.photo, town, takenAt != null && formatDayAndTime(takenAt)].filter(Boolean).join(', ');

/** Photos in rows. It draws only the rows near the screen, so it works for thousands. */
export function PhotoGrid({ sections, header, picked, off = tooLong, onPress, onLongPress, bottom, allKept = false, isKept = wasKept, hint, ref }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const columns = Math.max(3, Math.floor((width - 2 * margin.screen) / TILE));
  const size = (width - 2 * margin.screen - (columns - 1) * GAP) / columns;
  const titleHeight = TITLE * Math.max(1, Math.min(fontScale, 1.6));

  const first = header ? 1 : 0;
  const { rows, tops, sticky } = useMemo(() => {
    const all: Row[] = [];
    for (const { title, action, items } of sections) {
      if (!items.length) continue;
      if (title) all.push({ key: title, title, action });
      for (let i = 0; i < items.length; i += columns) all.push({ key: String(items[i].id), items: items.slice(i, i + columns) });
    }
    let top = 0;
    const start = all.map(row => {
      const here = top;
      top += 'title' in row ? titleHeight : size + GAP;
      return here;
    });
    // A day can fill many screens, so a title with a button stays at the top. The header of the list counts as one, too.
    const stay = all.flatMap((row, i) => ('title' in row && row.action ? [i + first] : []));
    return { rows: all, tops: [...start, top], sticky: stay };
  }, [sections, columns, size, titleHeight, first]);

  const renderItem = useCallback(
    ({ item: row }: { item: Row }) =>
      'title' in row ? (
        <View style={[styles.title, { height: titleHeight }]}>
          <Txt accessibilityRole="header" kind="headline" maxFontSizeMultiplier={1.6} numberOfLines={1} style={styles.titleText}>{row.title}</Txt>
          {row.action && (
            <Press accessibilityLabel={row.action.label} hitSlop={{ top: 14, bottom: 10, left: 12, right: 12 }} onPress={row.action.onPress}>
              <Txt kind="subheadStrong" maxFontSizeMultiplier={1.6}>{row.action.title}</Txt>
            </Press>
          )}
        </View>
      ) : (
        <Tiles items={row.items} picks={picked && digits(row.items, ({ id }) => picked.has(id))} kept={allKept ? '' : digits(row.items, isKept)} hint={hint} off={off} size={size} onPress={onPress} onLongPress={onLongPress} />
      ),
    [picked, off, size, titleHeight, allKept, isKept, hint, onPress, onLongPress],
  );
  return (
    <FlatList
      ref={ref}
      data={rows}
      renderItem={renderItem}
      keyExtractor={row => row.key}
      getItemLayout={(_, index) => ({ index, offset: tops[index], length: tops[index + 1] - tops[index] })}
      ListHeaderComponent={header}
      stickyHeaderIndices={sticky}
      initialNumToRender={8}
      windowSize={7}
      contentContainerStyle={{ paddingBottom: bottom }}
    />
  );
}

/** `picks` and `kept` have one digit for each photo, so a row is drawn again only when something in it changes. */
const Tiles = memo(({ items, picks, kept, hint, off, size, onPress, onLongPress }: { items: Item[]; picks: string | null; kept: string; hint?: string; off: (item: Item) => boolean; size: number; onPress: OnItem; onLongPress?: OnItem }) => {
  return (
    <View style={[styles.row, { height: size + GAP }]}>
      {items.map((item, i) => (
        <PhotoTile
          key={item.id}
          photo={pictureOf(item)}
          label={describe(item)}
          state={picks == null ? (kept[i] === '1' ? 'kept' : 'normal') : off(item) ? 'off' : picks[i] === '1' ? 'selected' : 'empty'}
          hint={hint}
          seconds={item.video ? item.seconds : undefined}
          previewOnly={!!item.cover && !item.phoneId && !item.photo}
          onPress={() => onPress(item)}
          onLongPress={onLongPress && (() => onLongPress(item))}
          style={{ width: size }}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  title: { backgroundColor: colors.background, flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingBottom: 10, paddingHorizontal: margin.screen },
  titleText: { flex: 1 },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: margin.screen },
});
