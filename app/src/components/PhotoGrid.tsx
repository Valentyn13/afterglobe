import { memo, useCallback, useMemo, useRef, type ReactElement } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { formatDayAndTime } from '../data/dates';
import { pictureOf, type Item } from '../data/library';
import { tooLong } from '../data/limits';
import { percentOf, uploadStateOf, uploadStatus, type UploadState } from '../data/uploads';
import { text } from '../text';
import { colors } from '../theme/theme';
import { Press } from './Press';
import { PhotoTile } from './PhotoTile';
import { useHeaderSpace } from './Screen';
import { Txt } from './Txt';
import { useRoom, useSameTop } from './useRoom';

const GAP = 4;
const TITLE = 48;
/** Tiles are about this wide. A phone gets three next to each other. */
const TILE = 150;
/** On a phone on its side they are smaller, so more than two rows are on the screen. */
const TILE_SIDEWAYS = 116;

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
  /** The list starts below the header of the screen, not behind it. */
  below?: boolean;
  /** Everything here is kept, so the photos need no amber edge. */
  allKept?: boolean;
  /** For a screen where the user changes it. A tick can be there before the memory is saved. */
  isKept?: (item: Item) => boolean;
  /** What holding a photo does, for screen readers. */
  hint?: string;
};

const wasKept = (item: Item) => !!item.cover;
const isSameRow = (row: Row, seen: Row) => ('title' in seen ? row.key === seen.key : 'items' in row && row.items.some(({ id }) => id === seen.items[0].id));
const digits = (items: Item[], is: (item: Item) => boolean) => items.map(item => (is(item) ? '1' : '0')).join('');

/** One word for each photo, for example "waiting,,uploading 45". */
const uploadsOf = (items: Item[], status: ReturnType<typeof uploadStatus.get>) =>
  items.map(({ id, cover }) => {
    const state = cover && uploadStateOf(id, status);
    return state ? (state === 'uploading' ? `${state} ${percentOf(status)}` : state) : '';
  }).join();

export const describe = ({ video, town, takenAt }: Item) => [video ? text.video : text.photo, town, takenAt != null && formatDayAndTime(takenAt)].filter(Boolean).join(', ');

/** Photos in rows. It draws only the rows near the screen, so it works for thousands. */
export function PhotoGrid({ sections, header, picked, off = tooLong, onPress, onLongPress, bottom, below, allKept = false, isKept = wasKept, hint }: Props) {
  const { fontScale } = useWindowDimensions();
  const uploads = uploadStatus.use();
  const { room, sideways, padding: { paddingLeft, paddingRight } } = useRoom();
  const columns = Math.max(3, Math.floor(room / (sideways ? TILE_SIDEWAYS : TILE)));
  const size = (room - (columns - 1) * GAP) / columns;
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

  const list = useRef<FlatList<Row>>(null);
  // Without the part behind the header of the screen, which changes when the user turns the phone.
  const headerHeight = useRef(0);
  const behind = useHeaderSpace();
  const same = useSameTop(list, columns, rows, isSameRow, index => headerHeight.current + tops[index]);

  const renderItem = useCallback(
    ({ item: row }: { item: Row }) =>
      'title' in row ? (
        <View style={[styles.title, { height: titleHeight, paddingLeft, paddingRight }]}>
          <Txt accessibilityRole="header" kind="headline" maxFontSizeMultiplier={1.6} numberOfLines={1} style={styles.titleText}>{row.title}</Txt>
          {row.action && (
            <Press accessibilityLabel={row.action.label} hitSlop={{ top: 14, bottom: 10, left: 12, right: 12 }} onPress={row.action.onPress}>
              <Txt kind="subheadStrong" maxFontSizeMultiplier={1.6}>{row.action.title}</Txt>
            </Press>
          )}
        </View>
      ) : (
        <Tiles items={row.items} picks={picked && digits(row.items, ({ id }) => picked.has(id))} kept={allKept ? '' : digits(row.items, isKept)} uploads={uploadsOf(row.items, uploads)} hint={hint} off={off} size={size} left={paddingLeft} onPress={onPress} onLongPress={onLongPress} />
      ),
    [picked, off, size, paddingLeft, paddingRight, titleHeight, allKept, isKept, uploads, hint, onPress, onLongPress],
  );
  return (
    <FlatList
      ref={list}
      {...same}
      data={rows}
      renderItem={renderItem}
      keyExtractor={row => row.key}
      getItemLayout={(_, index) => ({ index, offset: tops[index], length: tops[index + 1] - tops[index] })}
      ListHeaderComponent={header && <View onLayout={({ nativeEvent }) => { headerHeight.current = nativeEvent.layout.height - (below ? 0 : behind); }}>{header}</View>}
      stickyHeaderIndices={sticky}
      initialNumToRender={8}
      windowSize={7}
      contentContainerStyle={{ paddingBottom: bottom }}
    />
  );
}

/** `picks`, `kept` and `uploads` are texts about all photos of the row, so a row is drawn again only when something in it changes. */
const Tiles = memo(({ items, picks, kept, uploads, hint, off, size, left, onPress, onLongPress }: { items: Item[]; picks: string | null; kept: string; uploads: string; hint?: string; off: (item: Item) => boolean; size: number; left: number; onPress: OnItem; onLongPress?: OnItem }) => {
  const states = uploads.split(',').map(one => one.split(' ') as [UploadState | '', string?]);
  return (
    <View style={[styles.row, { height: size + GAP, paddingLeft: left }]}>
      {items.map((item, i) => (
        <PhotoTile
          key={item.id}
          photo={pictureOf(item)}
          label={describe(item)}
          state={picks == null ? (kept[i] === '1' ? 'kept' : 'normal') : off(item) ? 'off' : picks[i] === '1' ? 'selected' : 'empty'}
          hint={hint}
          seconds={item.video ? item.seconds : undefined}
          previewOnly={!!item.cover && !item.phoneId && !item.photo && !item.memory}
          upload={states[i][0] || undefined}
          percent={Number(states[i][1] ?? 0)}
          onPress={() => onPress(item)}
          onLongPress={onLongPress && (() => onLongPress(item))}
          style={{ width: size }}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  title: { backgroundColor: colors.background, flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingBottom: 10 },
  titleText: { flex: 1 },
  row: { flexDirection: 'row', gap: GAP },
});
