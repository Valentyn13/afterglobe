import { useNavigation } from '@react-navigation/native';
import { useCallback, useContext, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Fade } from '../components/Fade';
import { Notice, ProgressNotice } from '../components/Messages';
import { PhotoImage } from '../components/PhotoImage';
import { Pill } from '../components/Pill';
import { RoundButton } from '../components/RoundButton';
import { TOP } from '../components/Screen';
import { FloatingSheet } from '../components/Sheet';
import { PhoneInsets, useTabBarSpace } from '../components/TabBar';
import { Txt } from '../components/Txt';
import { useUploadCounts } from '../components/UploadNotice';
import { useRoom, WIDEST } from '../components/useRoom';
import { pictureOf, useLibrary, type Item, type Library } from '../data/library';
import { changeAccess, chooseMorePhotos, photoStatus } from '../data/photos';
import { saveSettings, useSettings } from '../data/settings';
import { ASK_AFTER, stillGoing, type TripWithItems } from '../data/trips';
import { formatDay } from '../data/dates';
import { useOffline } from '../data/useOffline';
import { AddedNotice } from '../globe/AddedNotice';
import { addOffered, closeRule, OfferSheet, RuleSheet, useFirstPhotos } from '../globe/FirstPhotos';
import { Globe } from '../globe/Globe';
import { ChangedNotice, Landing, LandingNotice } from '../globe/Landing';
import { globeView } from '../globe/view';
import { chooseFrom } from '../navigation/routes';
import { text } from '../text';
import { colors, radius, TOUCH } from '../theme/theme';

const words = text.globe;
/** Between the first message and the edges of the screen. */
const EDGE = 8;
const warn = (error: unknown) => console.warn(error);

export function GlobeScreen() {
  const { insets, sides, sideways, height } = useRoom();
  // On an iPhone, the map leaves room for the camera by itself.
  const phone = useContext(PhoneInsets);
  const marks = Platform.OS === 'ios' ? { left: sides.left - phone.left, right: sides.right - phone.right } : sides;
  const { rule } = useFirstPhotos();
  const aboveTabs = useTabBarSpace() - 10;
  const bottom = rule ? EDGE : aboveTabs;
  const { navigate } = useNavigation();
  const { showPhonePhotos, look, uploadOnMobile, account, accountRead } = useSettings();
  const library = useLibrary();
  const { placing, reading } = photoStatus.use();
  const { failed, trip: chosen } = globeView.use();
  const trip = library.trips.find(({ id }) => id === chosen);
  const gone = chosen != null && library.version >= 0 && !trip;
  // It was deleted, maybe on another phone. Otherwise the globe would show nothing.
  useEffect(() => { if (gone) globeView.set({ trip: null }); }, [gone]);
  const active = library.trips.find(({ until }) => until == null);
  // The numbers are about what is on the globe.
  const unplaced = trip ? trip.items.filter(({ lat }) => lat == null).length : library.unplaced.length;
  const keptText = trip ? keptIn(trip.items) : text.keptIn(library.keptPhotos + library.keptVideos, library.places.length);
  const offline = useOffline();
  const { sending, quiet } = useUploadCounts();
  const [controls, setControls] = useState(TOUCH);
  const open = (place: { id: string; name: string; items: number[] }) => {
    // The user does what the message says, so it is not needed any more.
    if (rule) closeRule();
    // A list with one photo would only be one more step.
    if (place.items.length === 1) navigate('Viewer', { ids: place.items, id: place.items[0] });
    else navigate('Place', place);
  };
  const leave = useCallback(() => navigate('GlobeRest'), [navigate]);
  return (
    <View style={styles.screen}>
      {/* Reading the database takes a moment, and only then it is known where the globe opens. */}
      {library.version >= 0 && (
        <Globe bottom={bottom + controls + 10} sides={marks} dots={library.dots} phonePhotos={showPhonePhotos} offline={offline} onOpen={open} onBlank={leave} />
      )}
      <Landing />
      {/* The names on the map must not mix with the title. On its side, the phone shows the globe without a shade. */}
      {!sideways && <Fade stops={look === 'color' ? [[0, 0.7], [0.6, 0.5], [1, 0]] : [[0, 0.5], [0.6, 0.3], [1, 0]]} style={[styles.shade, { height: insets.top + TOP + 64 }]} />}
      <View pointerEvents="box-none" style={[styles.top, sides, { top: insets.top + TOP }]}>
        {/* The design shows only the progress while the first photos appear. */}
        {!(rule && placing) && (
          <View pointerEvents="box-none" style={styles.header}>
            <View pointerEvents="none" style={styles.names}>
              <Txt accessibilityRole="header" kind="appName" maxFontSizeMultiplier={1.6} style={styles.overMap}>{text.appName}</Txt>
              <Txt kind="footnote" color={sideways || look === 'color' ? 'textPrimary' : 'textSecondary'} maxFontSizeMultiplier={1.8} style={styles.overMap}>{keptText}</Txt>
            </View>
            {unplaced > 0 && <RoundButton glass icon="unplaced" label={words.unplaced(unplaced)} count={unplaced} onPress={() => navigate('Unplaced', trip && { trip: trip.id })} />}
          </View>
        )}
        {active && !rule && <Pill icon="trip" title={active.name} accessibilityLabel={words.activeTrip(active.name)} onPress={() => navigate('Trip', { id: active.id })} style={styles.active} />}
        <View pointerEvents="box-none" style={styles.notices}>
          {offline && <Notice icon="noInternet" title={text.noInternet.title} body={sending ? text.noInternet.waiting(quiet ? null : sending, uploadOnMobile) : text.noInternet.body} />}
          {failed && <Notice kind="error" {...words.mapFailed} />}
          {account && accountRead !== account.id && <Notice icon="waiting" title={text.memories.looking.title} body={offline ? words.lookingOffline : words.looking} />}
          {placing && reading && <ProgressNotice title={words.placing} {...reading} quiet={library.areas.length > 0} />}
          <AddedNotice />
          <LandingNotice />
          <ChangedNotice />
          {trip && library.dots.length > 0 && <EmptyTrip trip={trip} />}
        </View>
      </View>
      <View pointerEvents="box-none" onLayout={event => setControls(event.nativeEvent.layout.height)} style={[styles.controls, rule ? { left: Math.max(EDGE, phone.left), right: Math.max(EDGE, phone.right) } : sides, { bottom, maxHeight: height - insets.top - TOP - bottom }]}>
        {rule ? <RuleSheet /> : <Message library={library} otherwise={<Controls library={library} />} />}
      </View>
    </View>
  );
}

const keptIn = (items: Item[]) => {
  const kept = items.filter(({ cover }) => cover);
  return text.keptIn(kept.length, new Set(kept.map(({ townId }) => townId)).size);
};

/** Says why a chosen trip shows nothing on the globe, and what helps. */
function EmptyTrip({ trip: { id, name, until, items, kept } }: { trip: TripWithItems }) {
  const { navigate } = useNavigation();
  const { showPhonePhotos } = useSettings();
  const say = text.trips.onGlobe;
  if (!items.length) return <Notice icon="trip" {...(until == null ? say.nothing(name) : say.nothingEnded(name))} />;
  if (!items.some(({ lat }) => lat != null)) return <Notice icon="unplaced" {...say.noPlaces(name, items.length)} action={{ title: say.place, onPress: () => navigate('Unplaced', { trip: id }) }} />;
  if (kept || showPhonePhotos) return null;
  return <Notice icon="eyeOff" {...say.hidden(name)} action={{ title: say.show, onPress: () => {
    saveSettings({ showPhonePhotos: true });
    globeView.set({ goTo: { trip: id } });
  } }} />;
}

/** What the user can do when there is little or nothing to see. */
function Message({ library, otherwise }: { library: Library; otherwise: React.ReactElement }) {
  const { navigate } = useNavigation();
  const { access, placing, checked, version } = photoStatus.use();
  const { examplePhotos, testDots, testMemories, selectedPhotosSeen, firstPhotos } = useSettings();
  const { offer } = useFirstPhotos();
  const { dots, unplaced: { length: unplaced }, periods, areas } = library;
  // The library follows photoStatus a moment later. Before that, it is too early to say that nothing was found.
  if (examplePhotos || testDots || testMemories || !checked || placing || library.version !== version) return otherwise;

  const limited = access === 'limited';
  const more = limited ? { title: text.someAccess.button, onPress: () => { chooseMorePhotos().catch(warn); } } : { title: text.addOlder, onPress: () => navigate('OlderPhotos') };
  if (access === 'none') {
    return (
      <FloatingSheet icon="imageOff" title={text.noAccess.title} body={text.noAccess.body}>
        <Button title={text.noAccess.button} onPress={() => { changeAccess().catch(warn); }} />
      </FloatingSheet>
    );
  }
  if (!dots.length) {
    // The first period is the last 2 weeks and everything after it. With hidden areas, "You took no photos" could be wrong.
    return (
      <FloatingSheet icon="unplaced" title={text.noPlaces.title} body={text.noPlaces.body(unplaced, periods.length < 2 && !areas.length, limited)}>
        {offer && <Button title={text.firstPhotos.addOffered[offer.period]} onPress={() => { addOffered(offer); }} />}
        <Button {...more} kind={offer ? 'quiet' : undefined} />
        {unplaced > 0 && <Button kind="quiet" title={text.noPlaces.place(unplaced)} onPress={() => navigate('Unplaced')} />}
      </FloatingSheet>
    );
  }
  if (offer && firstPhotos === 'offer') return <OfferSheet offer={offer} />;
  const active = library.trips.find(({ until }) => until == null);
  if (active && Date.now() - active.askedAt > ASK_AFTER) {
    const { still, end } = text.trips;
    return (
      <FloatingSheet icon="trip" title={still.title} body={still.body(active.name, formatDay(active.from))}>
        <Button title={still.yes} onPress={() => { stillGoing(active.id).catch(warn); }} />
        <Button kind="quiet" title={end.button} onPress={() => navigate('EndTrip', { id: active.id })} />
      </FloatingSheet>
    );
  }
  if (limited && !selectedPhotosSeen) {
    return (
      <FloatingSheet icon="images" title={text.someAccess.title(dots.length)} body={text.someAccess.body} onClose={() => saveSettings({ selectedPhotosSeen: true })}>
        <Button {...more} />
      </FloatingSheet>
    );
  }
  return otherwise;
}

function Controls({ library: { newGroups: [newest], trips } }: { library: Library }) {
  const { navigate } = useNavigation();
  const { showPhonePhotos } = useSettings();
  const { year, trip: chosen } = globeView.use();
  const trip = trips.find(({ id }) => id === chosen);
  const { sideways } = useRoom();
  const limited = photoStatus.use().access === 'limited';
  return (
    <View pointerEvents="box-none" style={[styles.all, sideways && styles.allSideways]}>
      <View pointerEvents="box-none" style={styles.pills}>
        <Pill
          icon={showPhonePhotos ? 'eye' : 'eyeOff'}
          title={words.phonePhotos}
          accessibilityRole="switch"
          accessibilityState={{ checked: showPhonePhotos }}
          onPress={() => saveSettings({ showPhonePhotos: !showPhonePhotos })}
        />
        <Pill
          icon={trip || year == null ? 'filter' : 'calendar'}
          title={trip?.name ?? (year == null ? words.filter : String(year))}
          accessibilityLabel={trip ? words.onlyTrip(trip.name) : year == null ? words.filterLabel : words.onlyYear(year)}
          onPress={() => navigate('Filter')}
          style={trip && styles.chosenTrip}
        />
        {limited ? (
          <Pill icon="plus" title={text.someAccess.short} accessibilityLabel={text.someAccess.button} onPress={() => { chooseMorePhotos().catch(warn); }} />
        ) : (
          <Pill icon="plus" title={words.older} accessibilityLabel={text.addOlder} onPress={() => navigate('OlderPhotos')} />
        )}
      </View>
      {newest && (
        <View style={[styles.newCard, sideways && styles.newCardSideways]}>
          <PhotoImage photo={pictureOf(newest.items[0])} style={styles.newPhoto} />
          <View style={styles.newText}>
            <Txt kind="headline">{words.newIn(newest.place)}</Txt>
            <Txt kind="footnote" color="textSecondary">{newest.when}</Txt>
          </View>
          <Button small title={text.choose} accessibilityLabel={text.new.chooseIn(newest.place)} onPress={() => navigate('Place', chooseFrom(newest))} />
        </View>
      )}
    </View>
  );
}

/** Covers the globe for a moment. Coming back repairs a blank globe. See looksBlank. */
export function GlobeRestScreen() {
  const { goBack } = useNavigation();
  useEffect(() => {
    const timer = setTimeout(goBack, 400);
    return () => clearTimeout(timer);
  }, [goBack]);
  return <View style={styles.screen} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  shade: { top: 0 },
  top: { position: 'absolute', gap: 12 },
  notices: { maxWidth: WIDEST, gap: 12 },
  header: { minHeight: TOUCH, paddingLeft: 4, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  names: { flex: 1, marginTop: -2 },
  // Only around the letters, like the names on the map itself.
  overMap: { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
  controls: { position: 'absolute' },
  all: { gap: 12 },
  // Next to each other. On a small phone the card goes below the buttons.
  allSideways: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  // With large text the last button moves to a second line.
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  active: { alignSelf: 'flex-start', maxWidth: '80%' },
  // A long name must not push the other buttons to a second line.
  chosenTrip: { flexBasis: 96, flexGrow: 1, maxWidth: 180 },
  newCard: {
    minHeight: 80,
    padding: 13,
    gap: 12,
    borderRadius: radius.newCard,
    borderWidth: 1,
    borderColor: colors.glassEdge,
    backgroundColor: colors.surfaceOverGlobe,
    flexDirection: 'row',
    alignItems: 'center',
  },
  newCardSideways: { flexGrow: 1, flexBasis: 280, maxWidth: 380, minHeight: 64, paddingVertical: 6 },
  newPhoto: { width: 52, height: 52, borderRadius: 14 },
  newText: { flex: 1 },
});
