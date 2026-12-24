import { Camera, MapView, type MapState } from '@rnmapbox/maps';
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, FlatList, Keyboard, Platform, ScrollView, StyleSheet, View } from 'react-native';
import type { Place } from '../data/areas';
import { findTowns, type FoundTown } from '../data/towns';
import { useOffline } from '../data/useOffline';
import { useSettings } from '../data/settings';
import { FLIGHT, Nudge } from '../globe/Globe';
import { LOOKS } from '../globe/looks';
import { text } from '../text';
import { colors, margin, radius, TOUCH } from '../theme/theme';
import { Field, type TypeIn } from './Field';
import { Notice } from './Messages';
import { Press } from './Press';
import { RoundButton } from './RoundButton';
import { TOP } from './Screen';
import { Txt } from './Txt';
import { useBack } from './useBack';
import { useRoom } from './useRoom';

const words = text.placeOnMap;
/** Close enough to find a street. */
export const STREETS = 12;
const TOWN = 11;
/** The map stands still when it has not moved for this long. */
const STOPPED = 200;

/** A phone on its side has the map at the left, and what belongs to it at the right: `share` of the width, but not more than `most`. */
export function useBesideMap(share = 0.45, most = 340) {
  const { width, insets, sideways } = useRoom();
  return { sideways, layout: sideways ? styles.halves : styles.stack, panel: insets.right + Math.min(most, Math.max(240, (width - insets.left - insets.right) * share)) };
}

export type Picker = { goTo: (place: Place, zoom: number) => void };
type Props = {
  ref: Ref<Picker>;
  start: Place & { zoom: number };
  /** The user moved the map or found a town: null while the map moves, and then the place in its middle. */
  onPlace: (place: Place | null) => void;
  /** Runs while the map moves. */
  onView?: (view: { zoom: number; lat: number }) => void;
  /** While the user looks for a town, the screen needs all its space for that. */
  searching: boolean;
  onSearching: (searching: boolean) => void;
  /** The place is chosen, so the map stays as it is. */
  still?: boolean;
  /** The header stands over this much of the map. */
  top?: number;
  /** On a phone on its side, the search stands in the row of the back button, so it does not cover what is in the middle. */
  searchInHeader?: boolean;
  /** Stands in the middle of the map. */
  children: ReactNode;
};

/** The user moves the map under something that stays in the middle, or looks for a town by its name. */
export function PlacePicker({ ref, start, onPlace, onView, searching, onSearching, still, top = 0, searchInHeader, children }: Props) {
  const offline = useOffline();
  const { look } = useSettings();
  const camera = useRef<Camera>(null);
  const { insets, sideways, sides } = useRoom();
  // Next to the map is something else, not the side of the phone.
  const over = { left: sides.left, right: sideways && !searching ? margin.screen : sides.right };
  const inHeader = !!searchInHeader && sideways && !searching;
  // An iPhone adds this by itself.
  const logo = Platform.OS === 'ios' ? margin.screen : margin.screen + insets.left;
  const moved = useRef(false);
  /** When the flight to a town ends. Before that, a short stop is not the place that the user wants. */
  const lands = useRef(0);
  const stops = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => () => clearTimeout(stops.current), []);
  // The map itself says that it has stopped only when all of its pictures are there. Without the internet, that is never.
  const follow = ({ properties: { zoom, center: [lng, lat] } }: MapState) => {
    onView?.({ zoom, lat });
    // While the map opens, it moves by itself.
    if (!moved.current) return;
    onPlace(null);
    clearTimeout(stops.current);
    // A map that was turned around the Earth more than once goes past 180.
    stops.current = setTimeout(() => onPlace({ lat, lng: ((((lng + 180) % 360) + 360) % 360) - 180 }), Math.max(STOPPED, lands.current - Date.now()));
  };
  const goTo = async ({ lat, lng }: Place, zoom: number) => {
    moved.current = true;
    lands.current = Date.now() + FLIGHT;
    const reduced = await AccessibilityInfo.isReduceMotionEnabled();
    camera.current?.setCamera({ centerCoordinate: [lng, lat], zoomLevel: zoom, animationMode: reduced ? 'moveTo' : 'flyTo', animationDuration: reduced ? 0 : FLIGHT });
  };
  useImperativeHandle(ref, () => ({ goTo }));

  return (
    <View style={[styles.frame, sideways && styles.frameSideways, sideways && searching && styles.frameAlone]}>
      <View pointerEvents={still ? 'none' : 'auto'} style={styles.map} onTouchStart={() => { moved.current = true; lands.current = 0; }}>
        <MapView
          style={styles.map}
          styleURL={LOOKS[look]}
          projection="globe"
          scaleBarEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          logoPosition={{ bottom: 12, left: logo }}
          attributionPosition={{ bottom: 12, right: margin.screen }}
          onDidFinishLoadingStyle={() => setLoaded(true)}
          onCameraChanged={follow}>
          <Camera ref={camera} defaultSettings={{ centerCoordinate: [start.lng, start.lat], zoomLevel: start.zoom }} />
        </MapView>
      </View>
      {Platform.OS === 'ios' && !loaded && <Nudge />}
      <View pointerEvents="none" style={styles.middle}>{children}</View>
      {!still && <TownSearch top={inHeader ? insets.top + TOP : top + 10} short={inHeader} sides={inHeader ? { ...over, left: over.left + TOUCH + 12 } : over} open={searching} onOpen={onSearching} onFound={town => { goTo(town, TOWN); }} />}
      {offline && !searching && !still && <View style={[styles.notice, over, { top: top + (inHeader ? 10 : 68) }]}><Notice icon="noInternet" {...text.noInternet} /></View>}
    </View>
  );
}

/** What stands under the map, or at its right. Large text scrolls, but the map keeps its place and the buttons stay on the screen. */
export function UnderMap({ children, buttons, panel, top = 0 }: { children: ReactNode; buttons?: ReactNode; /** Its width at the right. See useBesideMap. */ panel: number; /** On a phone on its side, the header stands over this much of it. */ top?: number }) {
  const { insets, height, padding, sideways } = useRoom();
  const end = { paddingBottom: insets.bottom + 16 };
  const parts = [styles.parts, padding, sideways && styles.partsSideways];
  return (
    <View style={[styles.under, sideways ? { width: panel, paddingTop: top } : { maxHeight: height * 0.5 }]}>
      <ScrollView alwaysBounceVertical={false} keyboardShouldPersistTaps="handled" style={[styles.words, sideways && styles.wordsSideways]} contentContainerStyle={[parts, !buttons && end]}>{children}</ScrollView>
      {buttons && <View style={[parts, end]}>{buttons}</View>}
    </View>
  );
}

/** It looks only in the app's own list. */
function TownSearch({ top, short, sides, open, onOpen, onFound }: { top: number; short: boolean; sides: { left: number; right: number }; open: boolean; onOpen: (open: boolean) => void; onFound: (town: FoundTown) => void }) {
  const [typed, setTyped] = useState('');
  const field = useRef<TypeIn>(null);
  const towns = useMemo(() => findTowns(typed), [typed]);
  const close = useCallback(() => {
    Keyboard.dismiss();
    field.current?.blur();
    setTyped('');
    onOpen(false);
  }, [onOpen]);
  useBack(open, close);
  return (
    <View pointerEvents="box-none" style={[styles.search, sides, { top }, short && styles.short, open && [styles.searching, { paddingTop: top, paddingLeft: sides.left, paddingRight: sides.right }]]}>
      <Field
        ref={field}
        icon="search"
        label={words.search}
        placeholder={words.search}
        value={typed}
        onChangeText={setTyped}
        onFocus={() => onOpen(true)}
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        returnKeyType="search"
        style={[styles.field, short && styles.shortField]}>
        {open && <RoundButton icon="close" label={words.closeSearch} onPress={close} />}
      </Field>
      {open && (
        <FlatList
          data={towns}
          keyExtractor={town => town.key}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.found}
          ListEmptyComponent={
            <Txt accessibilityLiveRegion="polite" kind="footnote" color="textSecondary" style={styles.nothing}>{typed.trim() ? words.noTown(typed.trim()) : words.searchHint}</Txt>
          }
          renderItem={({ item: town }) => (
            <Press
              accessibilityLabel={`${town.name}, ${town.where}`}
              onPress={() => {
                close();
                onFound(town);
              }}
              style={styles.town}>
              <Txt kind="headline">{town.name}</Txt>
              <Txt kind="footnote" color="textSecondary">{town.where}</Txt>
            </Press>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // From side to side, and round only where the words start.
  frame: { flex: 1, borderBottomLeftRadius: radius.sheet, borderBottomRightRadius: radius.sheet, overflow: 'hidden', backgroundColor: colors.surface },
  frameSideways: { borderBottomLeftRadius: 0, borderTopRightRadius: radius.sheet },
  frameAlone: { borderTopRightRadius: 0, borderBottomRightRadius: 0 },
  stack: { flex: 1 },
  halves: { flex: 1, flexDirection: 'row' },
  map: { flex: 1 },
  middle: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  search: { position: 'absolute' },
  short: { maxWidth: 260 },
  shortField: { minHeight: TOUCH },
  // Over the dark map, the field needs an edge.
  field: { borderWidth: 1, borderColor: colors.glassEdge },
  searching: { top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.surface },
  // The keyboard covers the end of the list.
  found: { paddingTop: 6, paddingBottom: 340 },
  nothing: { padding: 16 },
  town: { minHeight: 56, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' },
  notice: { position: 'absolute' },
  under: { flexGrow: 0, flexShrink: 0 },
  words: { flexGrow: 0, flexShrink: 1 },
  // The buttons stand at the end of the screen.
  wordsSideways: { flexGrow: 1 },
  parts: { paddingTop: 12, gap: 12 },
  partsSideways: { paddingLeft: margin.screen },
});
