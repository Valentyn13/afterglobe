import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState, Notice, ProgressNotice } from '../components/Messages';
import { PhotoGrid } from '../components/PhotoGrid';
import { Press } from '../components/Press';
import { BottomShade, Footer, Header, useHeaderSpace } from '../components/Screen';
import { SideBySide } from '../components/Sheet';
import { useTripChosen } from '../components/tripChosen';
import { Txt } from '../components/Txt';
import { useBack } from '../components/useBack';
import { useHoldToKeep } from '../components/useHoldToKeep';
import { useRoom } from '../components/useRoom';
import { dayOf, formatDay, nextDay } from '../data/dates';
import { group, useLibrary, type Item } from '../data/library';
import { photoStatus, withoutParts } from '../data/photos';
import { formatTrip } from '../data/trips';
import { addOlder } from '../globe/addOlder';
import { showTrip } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { colors, radius } from '../theme/theme';

const words = text.trips;
const NONE: ReadonlySet<number> = new Set();
const allOn = () => false;
const capital = (day: string) => day[0].toUpperCase() + day.slice(1);

/** Everything from one trip by day, also photos without a location. A tap opens a photo, and holding it keeps it, as in a place. */
export function TripScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Trip'>) {
  const { insets, padding } = useRoom();
  const { trips, periods, areas } = useLibrary();
  const { access, placing, reading } = photoStatus.use();
  const top = useHeaderSpace();
  const [footerHeight, setFooterHeight] = useState(0);
  /** The ones for another trip. Null when the user is not choosing. */
  const [picked, setPicked] = useState<ReadonlySet<number> | null>(null);
  const { isKept, change, hint, setHint } = useHoldToKeep();
  const stop = useCallback(() => {
    setHint(null);
    setPicked(null);
  }, [setHint]);
  useBack(!!picked, stop);
  useTripChosen(title => {
    setPicked(null);
    setHint({ title });
  });

  const trip = trips.find(({ id }) => id === route.params.id);
  const items = useMemo(() => trip?.items ?? [], [trip]);
  const sections = useMemo(
    () => group(items, ({ takenAt }) => (takenAt == null ? '' : String(dayOf(takenAt)))).map(([day, of]) => ({ title: day ? capital(formatDay(Number(day))) : text.viewer.noDate, items: of })),
    [items],
  );
  if (!trip) return <View style={styles.screen}><Header title={words.title} onBack={navigation.goBack} /></View>;

  const { id, name, from, until } = trip;
  const active = until == null;
  const unplaced = items.filter(({ lat }) => lat == null).length;
  // Whole days, so they are the same ones that the user sees under Add older photos.
  const days = { from: dayOf(from), until: nextDay((until ?? Date.now()) - 1) };
  const missing = access === 'all' && withoutParts({ from, until: until ?? Date.now() }, periods).length > 0;
  const chosen = picked ? items.filter(item => picked.has(item.id)) : [];
  const allPicked = chosen.length === items.length;

  const look = (item: Item) => navigation.navigate('Viewer', { ids: items.map(other => other.id), id: item.id });
  const pick = (item: Item) =>
    setPicked(before => {
      const after = new Set(before);
      if (!after.delete(item.id)) after.add(item.id);
      return after;
    });
  const seeGlobe = () => {
    showTrip(trip);
    navigation.popTo('Tabs', { screen: 'Globe' });
  };

  const facts = (
    <View style={[styles.facts, padding, { paddingTop: top + 14 }]}>
      <View style={styles.line}>
        <View style={styles.words}>
          <Txt kind="subheadStrong">{words.items(items.length, trip.kept)}</Txt>
          <Txt kind="footnote" color="textSecondary">{picked ? words.chooseHint : `${formatTrip(trip)}${active ? `. ${words.active}` : ''}`}</Txt>
          {!picked && items.length > 0 && <Txt kind="footnote" color="textSecondary">{text.place.hint}</Txt>}
        </View>
        {!picked && items.length > 0 && <Button small kind="quiet" title={words.choose} accessibilityLabel={words.chooseLabel} onPress={() => { setHint(null); setPicked(NONE); }} />}
      </View>
      {!picked && placing && reading && <ProgressNotice title={text.globe.placing} {...reading} quiet={areas.length > 0} />}
      {!picked && missing && !placing && <Notice icon="calendar" title={words.missing.title} body={words.missing.body} action={{ title: words.missing.add, onPress: () => { addOlder(days); } }} />}
      {!picked && unplaced > 0 && (
        <Press onPress={() => navigation.navigate('Unplaced', { trip: id })} style={styles.unplaced}>
          <Icon name="unplaced" size={22} color="textSecondary" />
          <View style={styles.words}>
            <Txt kind="subheadStrong">{words.noLocation(unplaced)}</Txt>
            <Txt kind="footnote" color="textSecondary">{words.placeThem}</Txt>
          </View>
          <Icon name="forward" size={18} color="quietIcon" />
        </Press>
      )}
    </View>
  );
  const placed = items.length > unplaced;
  const buttons = picked ? (
    <Button title={text.trips.pick.button} accessibilityLabel={text.trips.pick.label} disabled={!chosen.length} onPress={() => navigation.navigate('ChooseTrip', { items: chosen.map(item => item.id) })} />
  ) : (active || placed) && (
    <SideBySide>
      {active && <Button kind="quiet" title={words.end.button} onPress={() => navigation.navigate('EndTrip', { id })} style={styles.half} />}
      {placed && <Button title={words.seeGlobe} onPress={seeGlobe} style={active ? styles.wide : styles.half} />}
    </SideBySide>
  );
  const message = hint && <Notice kind={hint.error ? 'error' : undefined} title={hint.title} body={hint.body} action={hint.action} />;
  const footer = message || buttons ? <>{message}{buttons}</> : null;
  const end = picked ? (
    <Button small kind="quiet" title={allPicked ? text.place.none : text.place.all} accessibilityLabel={allPicked ? text.place.noneLabel : text.place.allLabel} onPress={() => setPicked(allPicked ? NONE : new Set(items.map(item => item.id)))} />
  ) : (
    <Button small kind="quiet" title={words.edit} accessibilityLabel={words.editLabel} onPress={() => navigation.navigate('EditTrip', { id })} />
  );
  const bottom = footer ? footerHeight : insets.bottom + 20;
  return (
    <View style={styles.screen}>
      {items.length ? (
        <PhotoGrid
          sections={sections}
          picked={picked}
          off={allOn}
          isKept={isKept}
          hint={picked ? undefined : text.place.holdHint}
          onPress={picked ? pick : look}
          onLongPress={picked ? look : change}
          bottom={bottom}
          header={facts}
        />
      ) : (
        <View style={[styles.screen, { paddingBottom: bottom }]}>
          {facts}
          <EmptyState icon="trip" {...words.nothing[active ? 'active' : 'ended']} />
        </View>
      )}
      {footer ? <Footer bottom={insets.bottom + 16} onHeight={setFooterHeight}>{footer}</Footer> : <BottomShade />}
      <Header over title={!picked ? name : chosen.length ? text.place.selected(chosen.length) : text.place.choosing} onBack={picked ? stop : navigation.goBack} cancel={!!picked} end={end} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  facts: { gap: 12, paddingBottom: 4 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 10 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 200, gap: 2 },
  unplaced: { minHeight: 64, paddingLeft: 16, paddingRight: 14, paddingVertical: 10, gap: 12, borderRadius: radius.card, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1 },
  wide: { flex: 1.6 },
});
