import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import Mapbox, { Atmosphere, Camera, CircleLayer, Images, MapView, ShapeSource, SymbolLayer } from '@rnmapbox/maps';
import { MAPBOX_KEY } from '../../mapbox-key';
import type { Dot } from '../data/library';
import { useRoom } from '../components/useRoom';
import { useSettings } from '../data/settings';
import { log } from '../dev/log';
import { text } from '../text';
import { colors } from '../theme/theme';
import { around, COVER_NAME, COVER_TOWN, coverName, GROUP_PROPERTIES, isWide, looksBlank, nearest, newest, PICTURE, toShape, townOf, viewsOf, type Tapped } from './groups';
import { LOOKS } from './looks';
import { useCovers } from './useCovers';
import { globeView } from './view';

Mapbox.setAccessToken(MAPBOX_KEY);
Mapbox.setTelemetryEnabled(false);

type Place = { center: [lng: number, lat: number]; zoom: number };
const WHOLE_GLOBE: Place = { center: [15, 50], zoom: 1 };
/** Close enough to see the countries around a photo. */
const near = ({ lng, lat }: { lng: number; lat: number }, zoom = 2): Place => ({ center: [lng, lat], zoom });
/** Close enough to see where a new memory is. */
const MEMORY_ZOOM = 5;

/** The controls cover the lower part of the map, so the middle is a little higher. On a phone on its side, the tab bar covers the left part. */
function useCovered() {
  const { sideways, insets: { left } } = useRoom();
  return useMemo(() => (sideways ? { paddingTop: 40, paddingBottom: 70, paddingLeft: left, paddingRight: 0 } : { paddingTop: 60, paddingBottom: 200, paddingLeft: 0, paddingRight: 0 }), [sideways, left]);
}
/** Where on the screen the globe puts a place that it flies to. */
export function useMiddle() {
  const { width, height } = useRoom();
  const { paddingTop, paddingBottom, paddingLeft } = useCovered();
  return { x: (width + paddingLeft) / 2, y: (height + paddingTop - paddingBottom) / 2 };
}

export const FLIGHT = 1400;
/** The blank globe appears up to two seconds after a normal start, so look after that. */
const LOOK_AFTER = 3000;

type Props = {
  dots: Dot[];
  phonePhotos: boolean;
  offline: boolean;
  /** Mapbox requires its logo and the info button to be visible. This keeps them above the controls and next to the tab bar. */
  bottom: number;
  sides: { left: number; right: number };
  onOpen: (place: { id: string; name: string; items: number[] }) => void;
  /** The globe did not appear. Leaving the screen and coming back helps. */
  onBlank: () => void;
};

export function Globe({ dots, phonePhotos, offline, bottom, sides, onOpen, onBlank }: Props) {
  const { year, trip, goTo } = globeView.use();
  const map = useRef<MapView>(null);
  const camera = useRef<Camera>(null);
  const sources = useRef<Record<string, ShapeSource | null>>({});
  const touched = useRef(false);

  const shown = useMemo(() => dots.filter(dot => (phonePhotos || dot.cover) && (year == null || dot.year === year) && (trip == null || dot.trip === trip)), [dots, phonePhotos, year, trip]);
  const { shape, towns, covers } = useMemo(() => toShape(shown), [shown]);
  const { batches, load } = useCovers(covers);

  // Where the globe opens, or was last sent.
  const [target, setTarget] = useState(() => {
    const first = newest(dots);
    return { ...(first ? near(first) : WHOLE_GLOBE), first: !!first };
  });
  const start = useRef(target).current;
  const covered = useCovered();
  const padding = useRef(covered);
  const opening = useRef(covered).current;
  const fly = useCallback(async (place: Place) => {
    const reduced = await AccessibilityInfo.isReduceMotionEnabled();
    camera.current?.setCamera({ centerCoordinate: place.center, zoomLevel: place.zoom, padding: padding.current, animationMode: reduced ? 'moveTo' : 'flyTo', animationDuration: reduced ? 0 : FLIGHT });
  }, []);

  // The user turned the phone. What was in the middle goes to the new middle.
  useEffect(() => {
    if (padding.current === covered) return;
    padding.current = covered;
    camera.current?.setCamera({ padding: covered, animationMode: 'moveTo', animationDuration: 0 });
  }, [covered]);

  useEffect(() => {
    if (goTo && 'trip' in goTo) {
      globeView.set({ goTo: null });
      if (!shown.length) return;
      const { zoom, ...middle } = around(shown);
      const to = near(middle, zoom);
      setTarget({ ...to, first: true });
      fly(to);
      return;
    }
    const memory = goTo && 'id' in goTo && dots.find(({ id, cover }) => cover && id === goTo.id);
    const place = goTo && 'lat' in goTo ? goTo : null;
    const wanted = memory || place || (goTo && 'from' in goTo && newest(dots.filter(({ takenAt }) => takenAt != null && takenAt >= goTo.from && takenAt < goTo.until)));
    // The first photos can also arrive while the whole globe is on the screen.
    const first = !target.first && !touched.current ? newest(dots) : null;
    const next = wanted || first;
    if (!next) return;
    if (wanted) globeView.set({ goTo: null });
    const to = near(next, memory || place ? MEMORY_ZOOM : undefined);
    setTarget({ ...to, first: true });
    fly(to);
  }, [dots, shown, goTo, target.first, fly]);

  const { look, grouping, splitting } = useSettings();
  const views = viewsOf(grouping, splitting);
  const styleURL = LOOKS[look];
  const { ready, plain, noFont, events } = useMapStart(offline, styleURL);

  // A check for an open bug in Mapbox. See looksBlank.
  const [checks, setChecks] = useState(0);
  useEffect(() => {
    if (!ready || checks > 1) return;
    const timer = setTimeout(async () => {
      const center = await map.current?.getCenter().catch(() => null);
      if (!center || touched.current) return;
      const blank = looksBlank(center, target.center);
      log(blank ? `Globe is blank${checks ? ' again' : ', so the app leaves the screen and comes back'}` : `Globe is fine${checks ? ' after coming back' : ''}`);
      if (!blank || checks) return;
      setChecks(1);
      onBlank();
    }, LOOK_AFTER);
    return () => clearTimeout(timer);
  }, [ready, checks, target, onBlank]);

  const open = async ({ features, coordinates }: Parameters<NonNullable<ComponentProps<typeof ShapeSource>['onPress']>>[0], view: string) => {
    const source = sources.current[view];
    const tapped = nearest(features as Tapped[], coordinates);
    if (!tapped) return;
    const zoom = (await map.current?.getZoom()) ?? 0;
    if (isWide(tapped, zoom)) {
      const splits = await source?.getClusterExpansionZoom(tapped).catch(() => null);
      return fly({ center: tapped.geometry.coordinates as Place['center'], zoom: Math.max(splits ?? 0, zoom + 1) + 0.2 });
    }
    const { point_count: count, id } = tapped.properties;
    const items: number[] = count ? await idsOf(source, tapped, count) : [id!];
    onOpen({ ...townOf(tapped), items });
  };

  /** Makes the pictures for the groups on the screen. */
  const showCovers = async () => {
    if (!covers.size) return;
    const visible = await map.current?.queryRenderedFeaturesInRect([], KEPT, views.map(({ id }) => `kept-${id}`)).catch(() => null);
    await load((visible?.features ?? []).map(({ properties }) => coverName(properties!.cover)));
  };

  const names = useMemo(() => layerNames(towns), [towns]);
  const writing = noFont ? HIDDEN : undefined;
  return (
    <View style={styles.map} onTouchStart={() => { touched.current = true; }}>
      <MapView
        ref={map}
        style={styles.map}
        {...(plain ? { styleJSON: PLAIN_STYLE } : { styleURL })}
        projection="globe"
        scaleBarEnabled={false}
        // North stays up, so the user can't lose their way.
        rotateEnabled={false}
        pitchEnabled={false}
        logoPosition={{ bottom, left: sides.left }}
        attributionPosition={{ bottom, right: sides.right }}
        onMapIdle={showCovers}
        {...events}>
        <Camera ref={camera} defaultSettings={{ centerCoordinate: start.center, zoomLevel: start.zoom, padding: opening }} />
        <Atmosphere style={SKY} />
        <Images images={COUNTS} />
        {batches.map((batch, i) => <Images key={i} images={batch} />)}
        {/* The map can't change the distance later, so each one has its own source and layers. */}
        {views.map(({ id, distance, zooms }) => (
          <ShapeSource key={id} ref={source => { sources.current[id] = source; }} id={`photos-${id}`} shape={shape} cluster clusterRadius={distance} clusterProperties={GROUP_PROPERTIES} hitbox={HITBOX} onPress={event => open(event, id)}>
            <CircleLayer id={`phone-${id}`} {...zooms} filter={PHONE} style={PHONE_STYLE} />
            <CircleLayer id={`kept-${id}`} {...zooms} filter={KEPT} style={WAITING_STYLE} />
            <SymbolLayer id={`phoneCounts-${id}`} {...zooms} filter={PHONE_GROUP} style={{ ...PHONE_COUNT_STYLE, ...writing }} />
            <SymbolLayer id={`covers-${id}`} {...zooms} filter={KEPT} style={COVER_STYLE} />
            <SymbolLayer id={`names-${id}`} {...zooms} filter={covers.size ? KEPT : PHONE_GROUP} style={{ ...(covers.size ? names.kept : names.phone), ...writing }} />
            <SymbolLayer id={`keptCounts-${id}`} {...zooms} filter={KEPT} style={{ ...KEPT_COUNT_STYLE, ...writing }} />
          </ShapeSource>
        ))}
      </MapView>
      {Platform.OS === 'ios' && !ready && <Nudge />}
    </View>
  );
}

/**
 * The map waits until React Native reports its size. On an iPhone that report sometimes stays in a queue until
 * something else happens on the screen, and then the globe was missing until the first touch (about 1 in 3 starts
 * on a simulator, React Native 0.88.2). A view that nobody sees changes a few times, and that empties the queue.
 */
export function Nudge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count > 20) return;
    const timer = setTimeout(() => setCount(count + 1), 150);
    return () => clearTimeout(timer);
  }, [count]);
  return <View pointerEvents="none" style={[styles.nudge, count % 2 === 1 && styles.nudged]} />;
}

/** Follows how the map loads, and picks a map that works without internet. */
function useMapStart(offline: boolean, styleURL: string) {
  const openedAt = useRef(Date.now()).current;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fontFailed, setFontFailed] = useState(false);
  const [look, setLook] = useState(styleURL);
  if (look !== styleURL) {
    // Another style loads like the first one, and it can fail in the same way.
    setLook(styleURL);
    setReady(false);
    setFailed(false);
    setFontFailed(false);
  }
  const plain = offline && failed && !ready;
  useEffect(() => {
    // An error during the start can fix itself, so wait before telling the user.
    const timer = setTimeout(() => globeView.set({ failed: failed && !ready && !offline }), failed ? 4000 : 0);
    return () => clearTimeout(timer);
  }, [failed, ready, offline]);
  return {
    ready,
    plain,
    // The font for the numbers and names comes from the internet. While the map waits for it, it does not show the dots either.
    noFont: offline && (plain || fontFailed),
    events: {
      onDidFinishLoadingStyle: () => {
        if (plain || ready) return;
        setReady(true);
        log(`Map loaded in ${Date.now() - openedAt} ms`);
      },
      onMapLoadingError: (error?: { type?: string }) => (error?.type === 'glyphs' ? setFontFailed(true) : setFailed(true)),
    },
  };
}

async function idsOf(source: ShapeSource | null, group: Tapped, count: number): Promise<number[]> {
  const leaves = await source?.getClusterLeaves(group, count, 0).catch(() => null);
  const { features = [] }: { features?: Tapped[] } = (typeof leaves === 'string' ? JSON.parse(leaves) : leaves) ?? {};
  return features.flatMap(({ properties }) => properties.id ?? []);
}

// ---------------------------------------------------------------- Looks

const HITBOX = { width: 44, height: 44 };
const SKY = { color: colors.skyLow, highColor: colors.skyHigh, spaceColor: colors.background, horizonBlend: 0.03, starIntensity: 0.3 };

/** Without internet and without a saved map, Mapbox has no style, and then it shows no photos either. This one needs no download. */
const PLAIN_STYLE = JSON.stringify({
  version: 8,
  sources: {},
  glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
  layers: [{ id: 'land', type: 'background', paint: { 'background-color': colors.surfaceRaised } }],
});

const HIDDEN = { visibility: 'none' } as const;

/** Mapbox's own type for these is too narrow for TypeScript to follow. */
const rule = (expression: unknown[]) => expression as never;
const PHONE = rule(['==', ['get', 'kept'], 0]);
const PHONE_GROUP = rule(['all', ['==', ['get', 'kept'], 0], ['has', 'point_count']]);
const KEPT = rule(['>', ['get', 'kept'], 0]);

const PHONE_STYLE = {
  circleColor: colors.phoneDot,
  circleRadius: rule(['step', ['coalesce', ['get', 'point_count'], 1], 5, 2, 17, 100, 20, 1000, 23]),
  circleStrokeColor: colors.phoneDotEdge,
  circleStrokeWidth: 1,
};

// The app's own font is not on the phone in a form that the map can use. Mapbox has Inter, but not in semibold.
const FONT = { textFont: ['Inter Bold', 'Arial Unicode MS Regular'], textAllowOverlap: true, textIgnorePlacement: true };
const PHONE_COUNT_STYLE = { ...FONT, textField: rule(['get', 'point_count_abbreviated']), textSize: 11, textColor: colors.white };

/** The pictures and the count's background have three pixels for each point. */
const PIXELS = 1 / 3;
/** The pictures are made 61 points wide. */
const SMALLER = PICTURE / 61;
/** Shows until the picture is there, and is then behind it. */
const WAITING_STYLE = { circleColor: colors.surfaceRaised, circleRadius: 27 * SMALLER, circleStrokeColor: colors.kept, circleStrokeWidth: 2.5 };
const COVER_STYLE = { iconImage: rule(COVER_NAME), iconSize: PIXELS * SMALLER, iconAllowOverlap: true, iconIgnorePlacement: true };

const COUNTS = { 'count-1': require('../../assets/map/count-1.png'), 'count-2': require('../../assets/map/count-2.png'), 'count-3': require('../../assets/map/count-3.png') };
/** From the middle of the picture to the middle of the count. */
const TO_COUNT = [24 * SMALLER, -26 * SMALLER];
const KEPT_COUNT_STYLE = {
  ...FONT,
  textField: rule(['to-string', ['get', 'kept']]),
  textSize: 11,
  textColor: colors.onKept,
  textOffset: TO_COUNT.map(points => points / 11),
  iconImage: rule(['step', ['get', 'kept'], 'count-1', 10, 'count-2', 100, 'count-3']),
  iconSize: PIXELS,
  // The map makes this smaller together with the picture.
  iconOffset: TO_COUNT.map(points => points / PIXELS),
  iconAllowOverlap: true,
  iconIgnorePlacement: true,
};

function layerNames(towns: string[]) {
  const name = (number: unknown) => ['to-string', ['at', number, ['literal', towns.length ? towns : ['']]]];
  const look = { textFont: FONT.textFont, textSize: 13, textColor: colors.white, textHaloColor: colors.nameShade, textHaloWidth: 1.2, textAnchor: 'top' as const };
  const oneTown = (min: string, max: string) => ['==', ['get', min], ['get', max]];
  const newestTown = name(COVER_TOWN);
  return {
    kept: {
      ...look,
      // A single memory has no group properties, and then both are empty.
      textField: rule(['case', oneTown('keptTownMin', 'keptTownMax'), newestTown, ['concat', newestTown, ` ${text.globe.andMore}`]]),
      textOffset: [0, (32 * SMALLER) / 13],
    },
    phone: { ...look, textField: rule(['case', oneTown('townMin', 'townMax'), name(['get', 'townMin']), '']), textOffset: [0, 22 / 13] },
  };
}

const styles = StyleSheet.create({ map: { flex: 1 }, nudge: { position: 'absolute', width: 1, height: 1, opacity: 0 }, nudged: { opacity: 0.01 } });
