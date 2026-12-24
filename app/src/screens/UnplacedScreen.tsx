import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { EmptyState } from '../components/Messages';
import { PhotoGrid, type Section } from '../components/PhotoGrid';
import { Header } from '../components/Screen';
import { Txt } from '../components/Txt';
import { useBack } from '../components/useBack';
import { dayOf, formatDay } from '../data/dates';
import { group, useLibrary, type Item } from '../data/library';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { margin } from '../theme/theme';

const words = text.unplaced;
const NONE: ReadonlySet<number> = new Set();
/** A long video can have a place, too. It only can't be kept. */
const allOn = () => false;
const capital = (day: string) => day[0].toUpperCase() + day.slice(1);

/** Photos and videos without a location, by day. The user selects some and puts them on the map. */
export function UnplacedScreen({ navigation }: NativeStackScreenProps<RootParams, 'Unplaced'>) {
  const insets = useSafeAreaInsets();
  const { unplaced } = useLibrary();
  const [picked, setPicked] = useState<ReadonlySet<number> | null>(null);
  const chosen = useMemo(() => (picked ? unplaced.filter(({ id }) => picked.has(id)) : []), [unplaced, picked]);
  const selecting = !!picked;
  const stop = useCallback(() => setPicked(null), []);
  useBack(selecting, stop);

  const change = useCallback((items: Item[], on: boolean) => {
    setPicked(before => {
      const after = new Set(before);
      for (const { id } of items) {
        if (on) after.add(id);
        else after.delete(id);
      }
      return after;
    });
  }, []);
  const days = useMemo(() => group(unplaced, ({ takenAt }) => (takenAt == null ? '' : String(dayOf(takenAt)))), [unplaced]);
  const sections = useMemo(
    () =>
      days.map(([day, items]): Section => {
        const title = day ? formatDay(Number(day)) : words.noDate;
        const all = !!picked && items.every(({ id }) => picked.has(id));
        return {
          title: capital(title),
          action: { title: all ? words.unselect : words.select(items.length), label: all ? words.unselectLabel(title) : words.selectLabel(items.length, title), onPress: () => change(items, !all) },
          items,
        };
      }),
    [days, picked, change],
  );

  const look = useCallback((item: Item) => navigation.navigate('Viewer', { ids: unplaced.map(({ id }) => id), id: item.id }), [navigation, unplaced]);
  const toggle = useCallback((item: Item) => change([item], !picked?.has(item.id)), [change, picked]);
  const allPicked = chosen.length === unplaced.length;
  if (!unplaced.length) {
    return (
      <View style={styles.screen}>
        <Header title={words.title} onBack={navigation.goBack} />
        <EmptyState icon="pin" {...words.empty} />
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <Header
        title={!selecting ? words.title : chosen.length ? text.place.selected(chosen.length) : text.place.choosing}
        onBack={selecting ? stop : navigation.goBack}
        cancel={selecting}
        end={
          selecting ? (
            <Button small kind="quiet" title={allPicked ? text.place.none : text.place.all} accessibilityLabel={allPicked ? text.place.noneLabel : text.place.allLabel} onPress={() => setPicked(allPicked ? NONE : new Set(unplaced.map(({ id }) => id)))} />
          ) : (
            <Button small kind="quiet" title={text.place.select} onPress={() => setPicked(NONE)} />
          )
        }
      />
      <PhotoGrid
        sections={sections}
        picked={picked}
        off={allOn}
        onPress={selecting ? toggle : look}
        onLongPress={selecting ? look : toggle}
        bottom={insets.bottom + 20}
        header={
          <View style={styles.facts}>
            <Txt kind="subheadStrong">{words.count(unplaced.length)}</Txt>
            <Txt kind="footnote" color="textSecondary">{words.hint}</Txt>
          </View>
        }
      />
      {selecting && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Button title={words.button(chosen.length)} disabled={!chosen.length} onPress={() => navigation.navigate('PlaceOnMap', { items: chosen.map(({ id }) => id) })} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  facts: { paddingHorizontal: margin.screen, paddingTop: 14, paddingBottom: 4, gap: 2 },
  footer: { paddingHorizontal: margin.screen, paddingTop: 12 },
});
