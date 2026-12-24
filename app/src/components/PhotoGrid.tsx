import { memo, useCallback, useMemo, type ReactElement, type Ref } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { formatDayAndTime } from '../data/dates';
import { pictureOf, type Item } from '../data/library';
import { tooLong } from '../data/limits';
import { text } from '../text';
import { margin } from '../theme/theme';
import { PhotoTile } from './PhotoTile';
import { Txt } from './Txt';

const GAP = 4;
const TITLE = 48;
/** Tiles are about this wide. A phone gets three next to each other. */
const TILE = 150;

export type Section = { title?: string; items: Item[] };
type Row = { key: string; title: string } | { key: string; items: Item[] };
type OnItem = (item: Item) => void;

type Props = {
  sections: Section[];
  header?: ReactElement;
  /** The selected photos, while the user selects. */
  picked: ReadonlySet<number> | null;
  onPress: OnItem;
  onLongPress: OnItem;
  bottom: number;
  ref?: Ref<FlatList<Row>>;
};

export const describe = ({ video, town, takenAt }: Item) => [video ? text.video : text.photo, town, takenAt != null && formatDayAndTime(takenAt)].filter(Boolean).join(', ');

/** Photos in rows. It draws only the rows near the screen, so it works for thousands. */
export function PhotoGrid({ sections, header, picked, onPress, onLongPress, bottom, ref }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const columns = Math.max(3, Math.floor((width - 2 * margin.screen) / TILE));
  const size = (width - 2 * margin.screen - (columns - 1) * GAP) / columns;
  const titleHeight = TITLE * Math.max(1, Math.min(fontScale, 1.6));

  const { rows, tops } = useMemo(() => {
    const all: Row[] = [];
    for (const { title, items } of sections) {
      if (!items.length) continue;
      if (title) all.push({ key: title, title });
      for (let i = 0; i < items.length; i += columns) all.push({ key: String(items[i].id), items: items.slice(i, i + columns) });
    }
    let top = 0;
    const start = all.map(row => {
      const here = top;
      top += 'title' in row ? titleHeight : size + GAP;
      return here;
    });
    return { rows: all, tops: [...start, top] };
  }, [sections, columns, size, titleHeight]);

  const renderItem = useCallback(
    ({ item: row }: { item: Row }) =>
      'title' in row ? (
        <View style={[styles.title, { height: titleHeight }]}>
          <Txt accessibilityRole="header" kind="headline" maxFontSizeMultiplier={1.6}>{row.title}</Txt>
        </View>
      ) : (
        <Tiles items={row.items} picks={picked && row.items.map(({ id }) => (picked.has(id) ? '1' : '0')).join('')} size={size} onPress={onPress} onLongPress={onLongPress} />
      ),
    [picked, size, titleHeight, onPress, onLongPress],
  );
  return (
    <FlatList
      ref={ref}
      data={rows}
      renderItem={renderItem}
      keyExtractor={row => row.key}
      getItemLayout={(_, index) => ({ index, offset: tops[index], length: tops[index + 1] - tops[index] })}
      ListHeaderComponent={header}
      initialNumToRender={8}
      windowSize={7}
      contentContainerStyle={{ paddingBottom: bottom }}
    />
  );
}

/** `picks` has one digit for each photo, so a row is drawn again only when something in it changes. */
const Tiles = memo(({ items, picks, size, onPress, onLongPress }: { items: Item[]; picks: string | null; size: number; onPress: OnItem; onLongPress: OnItem }) => {
  return (
    <View style={[styles.row, { height: size + GAP }]}>
      {items.map((item, i) => (
        <PhotoTile
          key={item.id}
          photo={pictureOf(item)}
          label={describe(item)}
          state={item.cover ? 'kept' : picks == null ? 'normal' : tooLong(item) ? 'off' : picks[i] === '1' ? 'selected' : 'empty'}
          seconds={item.video ? item.seconds : undefined}
          previewOnly={!!item.cover && !item.phoneId && !item.photo}
          onPress={() => onPress(item)}
          onLongPress={() => onLongPress(item)}
          style={{ width: size }}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  title: { justifyContent: 'flex-end', paddingBottom: 10, paddingHorizontal: margin.screen },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: margin.screen },
});
