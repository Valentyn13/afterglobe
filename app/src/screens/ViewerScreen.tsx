import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { VideoPlayer } from 'expo-video';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, StyleSheet, View, type ImageURISource } from 'react-native';
import PhotoIndex from '../../modules/photo-index';
import { Button } from '../components/Button';
import { Fade } from '../components/Fade';
import { Notice } from '../components/Messages';
import { describe } from '../components/PhotoGrid';
import { PhotoImage } from '../components/PhotoImage';
import { formatLength } from '../components/PhotoTile';
import { Pill } from '../components/Pill';
import { RoundButton } from '../components/RoundButton';
import { BottomShade, TOP } from '../components/Screen';
import { BottomSheet, SideBySide } from '../components/Sheet';
import { Tick } from '../components/Tick';
import { Txt } from '../components/Txt';
import { isMadeUp, useKeep } from '../components/useKeep';
import { UploadStateNotice } from '../components/UploadNotice';
import { useRoom, WIDEST } from '../components/useRoom';
import { PlayButton, Position, VideoClip } from '../components/VideoClip';
import { Zoomable } from '../components/Zoomable';
import { formatDayAndTime } from '../data/dates';
import { removeKept } from '../data/keeping';
import { pictureFromAccount, videoFromAccount } from '../data/comingBack';
import { pictureOf, useItems, useLibrary, type Item, type Picture } from '../data/library';
import { LIMITS, roomLeft, tooLong } from '../data/limits';
import { photoStatus } from '../data/photos';
import { getSettings } from '../data/settings';
import { isOffline, mayUseNow, uploadStateOf, uploadStatus } from '../data/uploads';
import { globeView, widerFor } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';
import { colors, margin } from '../theme/theme';

const words = text.viewer;
/** Sharp enough to look closer, and small enough for the memory of a simple phone. */
const SIZE = 2048;

/** Photos and videos in full screen. The user swipes from one to the next. */
export function ViewerScreen({ navigation, route }: NativeStackScreenProps<RootParams, 'Viewer'>) {
  const { width, height, insets, sideways, sides, padding } = useRoom();
  const items = useItems(route.params.ids);
  const [first] = useState(() => Math.max(0, items.findIndex(({ id }) => id === route.params.id)));
  const [index, setIndex] = useState(first);
  const [zoomed, setZoomed] = useState(false);
  const [controls, setControls] = useState(true);
  const [player, setPlayer] = useState<VideoPlayer | null>(null);
  const at = Math.min(index, items.length - 1);
  const item: Item | undefined = items[at];

  const empty = !items.length;
  // The last one can also disappear while another screen is open, for example when it moves into a hidden area.
  const focused = useIsFocused();
  useEffect(() => {
    if (empty && focused) navigation.goBack();
  }, [empty, focused, navigation]);

  // The user turned the phone. Every page has another width now, so this one is somewhere else in the list.
  const list = useRef<FlatList<Item>>(null);
  const shownWidth = useRef(width);
  useEffect(() => {
    if (shownWidth.current === width) return;
    shownWidth.current = width;
    list.current?.scrollToOffset({ offset: at * width, animated: false });
  }, [width, at]);

  const toggle = useCallback(() => setControls(shown => !shown), []);
  const renderItem = useCallback(
    ({ item: shown, index: i }: { item: Item; index: number }) => (
      <Page item={shown} active={i === at} width={width} height={height} controls={controls} onPlayer={setPlayer} onZoom={setZoomed} onTap={toggle} onControls={setControls} />
    ),
    [at, width, height, controls, toggle],
  );
  const position = player && item?.video && <Position player={player} />;
  return (
    <View style={styles.screen}>
      <FlatList
        ref={list}
        data={items}
        renderItem={renderItem}
        keyExtractor={({ id }) => String(id)}
        horizontal
        pagingEnabled
        scrollEnabled={!zoomed}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={first}
        getItemLayout={(_, i) => ({ index: i, offset: i * width, length: width })}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        onMomentumScrollEnd={({ nativeEvent }) => setIndex(Math.max(0, Math.round(nativeEvent.contentOffset.x / width)))}
      />
      {item && controls && (
        <>
          <Fade stops={[[0, 0.85], [0.6, 0.6], [1, 0]]} style={[styles.topShade, { height: insets.top + TOP + (sideways ? 60 : 84) }]} />
          <View pointerEvents="box-none" style={[styles.top, sides, { top: insets.top + TOP }]}>
            <RoundButton glass icon="back" label={text.back} onPress={navigation.goBack} />
            <View style={styles.names}>
              <Txt accessibilityRole="header" kind="headline" maxFontSizeMultiplier={1.6} numberOfLines={1}>{item.town || words.noPlace}</Txt>
              <Txt kind="footnote" color="textSecondary" maxFontSizeMultiplier={1.6}>{item.takenAt == null ? words.noDate : formatDayAndTime(item.takenAt)}</Txt>
            </View>
            {item.cover && <Tick state="kept" />}
          </View>
          <BottomShade over={66} />
          <View pointerEvents="box-none" style={[styles.bottom, padding, sideways && styles.bottomSideways, { paddingBottom: insets.bottom + (sideways ? 8 : 16) }]}>
            {sideways ? <View pointerEvents="box-none" style={styles.position}>{position}</View> : position}
            <View style={[styles.actions, sideways && styles.actionsSideways]}><TripOf item={item} /><Actions key={item.id} item={item} /></View>
          </View>
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- One page

type PageProps = {
  item: Item;
  active: boolean;
  width: number;
  height: number;
  controls: boolean;
  onPlayer: (player: VideoPlayer | null) => void;
  onZoom: (zoomed: boolean) => void;
  onTap: () => void;
  onControls: (shown: boolean) => void;
};

const Page = memo(({ item, active, width, height, controls, onPlayer, onZoom, onTap, onControls }: PageProps) => {
  const { access } = photoStatus.use();
  const onPhone = !!item.phoneId && access !== 'none';
  const picture = usePicture(item, active);
  const clip = useClip(item, onPhone, active);
  const [shape, setShape] = useState(1);
  const failed = clip.failed || picture.failed;
  const loading = clip.loading || clip.waiting || picture.loading;
  return (
    <View style={{ width, height }}>
      <Zoomable width={width} height={height} shape={shape} active={active} onZoom={onZoom} onTap={onTap}>
        {picture.source ? (
          <Image
            accessible
            accessibilityRole="image"
            accessibilityLabel={describe(item)}
            source={picture.source}
            resizeMode="contain"
            onLoad={({ nativeEvent: { source } }) => source?.height && setShape(source.width / source.height)}
            style={styles.fill}
          />
        ) : (
          !picture.failed && <PhotoImage contain photo={pictureOf(item)} style={styles.fill} />
        )}
      </Zoomable>
      {clip.uri && (
        <VideoClip
          uri={clip.uri}
          controls={controls}
          onPlayer={onPlayer}
          onEnd={() => onControls(true)}
          onFail={clip.fail}
          onWait={clip.wait}
        />
      )}
      {item.video && (onPhone || item.memory) && !clip.uri && !loading && !failed && (
        <PlayButton onPress={() => {
          clip.open();
          onControls(false);
        }} />
      )}
      {(failed || loading) && (
        <View pointerEvents="box-none" style={styles.message}>
          {failed ? (
            <View style={styles.failed}><Notice kind="error" {...(item.memory && !onPhone ? words.failedAccount : words.failed)} action={{ title: text.tryAgain, onPress: clip.failed ? clip.open : picture.again }} /></View>
          ) : (
            <Loading item={item} />
          )}
        </View>
      )}
    </View>
  );
});

/** Says nothing for a moment, because most photos open at once. */
function Loading({ item }: { item: Item }) {
  const [late, setLate] = useState(false);
  const [cloud, setCloud] = useState<number | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 600);
    const listener = PhotoIndex.addListener('onDownload', ({ id, progress }) => id === item.phoneId && setCloud(progress));
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, [item.phoneId]);
  if (!late) return null;
  return (
    <View style={styles.loading}>
      <Txt accessibilityLiveRegion="polite" kind="footnoteStrong">{cloud == null ? words.loading : words.fromCloud(Math.round(cloud * 100))}</Txt>
    </View>
  );
}

/** A picture that is ready to show. */
const ready = (picture?: Picture) => (typeof picture === 'object' && 'phoneId' in picture ? undefined : picture) as ImageURISource | undefined;

/** A large copy of the photo, from the phone or else from the account. Until it is here, or without it, a kept memory shows its preview. */
function usePicture(item: Item, active: boolean) {
  const { phoneId, cover, photo, memory, video } = item;
  const [large, setLarge] = useState<{ phoneId: string; uri: string | null } | null>(null);
  const [full, setFull] = useState<{ memory: string; uri: string | null } | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!phoneId) return;
    let wanted = true;
    PhotoIndex.picture(phoneId, SIZE)
      .catch(() => null)
      .then(uri => wanted && setLarge({ phoneId, uri }));
    return () => {
      wanted = false;
    };
  }, [phoneId, tries]);
  const mine = large?.phoneId === phoneId ? large : null;
  const small = ready(cover ?? photo);
  // Of a video, the account has no picture that is larger than the preview.
  const wanted = memory && !video && active && (!phoneId || (mine && !mine.uri)) ? memory : null;
  const hasSmall = !!small;
  useEffect(() => {
    // Without a small picture there is nothing to see, so then the user's tap is enough to use mobile data.
    if (!wanted || (hasSmall && !mayUseNow() && !isOffline())) return;
    let stillWanted = true;
    pictureFromAccount(wanted, SIZE, { offline: isOffline(), mobile: !hasSmall || getSettings().uploadOnMobile }).then(uri => stillWanted && setFull({ memory: wanted, uri }));
    return () => {
      stillWanted = false;
    };
  }, [wanted, hasSmall, tries]);
  const whole = full?.memory === memory ? full : null;
  const uri = mine?.uri ?? whole?.uri;
  const source = uri ? { uri } : !phoneId || mine ? small : undefined;
  const waits = !!wanted && !whole;
  return {
    source,
    loading: phoneId && !mine ? true : waits && !source,
    failed: !source && !video && !waits && (!phoneId || !!mine),
    again: () => {
      setLarge(null);
      setFull(null);
      setTries(tries + 1);
    },
  };
}

/** The file of a video, from when the user taps Play until they go to another page. */
function useClip({ phoneId, memory }: Item, onPhone: boolean, active: boolean) {
  const [state, setState] = useState<{ uri?: string; loading?: boolean; /** It is open, but the internet is slow. */ waiting?: boolean; failed?: boolean }>({});
  useEffect(() => {
    if (!active) setState({});
  }, [active]);
  return {
    ...state,
    fail: () => setState({ failed: true }),
    wait: useCallback((waiting: boolean) => setState(now => (now.uri && !!now.waiting !== waiting ? { ...now, waiting } : now)), []),
    open: async () => {
      setState({ loading: true });
      const inAccount = () => (memory && !isOffline() ? videoFromAccount(memory) : Promise.reject(new Error('The account cannot be asked')));
      const file = onPhone ? PhotoIndex.videoFile(phoneId!).catch(inAccount) : inAccount();
      const next = await file.then(uri => ({ uri }), () => ({ failed: true }));
      // The user can be on another page by now.
      setState(now => (now.loading ? next : now));
    },
  };
}

// ---------------------------------------------------------------- What the user can do

/** Which trip it is in, for someone who has trips. A tap changes it. */
function TripOf({ item }: { item: Item }) {
  const { navigate } = useNavigation();
  const { trips } = useLibrary();
  if (!trips.length || isMadeUp(item)) return null;
  const { noTrip, viewer } = text.trips.pick;
  const name = trips.find(({ id }) => id === item.trip)?.name;
  return <Pill icon="trip" title={name ?? noTrip} accessibilityLabel={viewer(name)} onPress={() => navigate('ChooseTrip', { items: [item.id] })} style={styles.trip} />;
}

function Actions({ item }: { item: Item }) {
  const { navigate } = useNavigation();
  const { used, areas } = useLibrary();
  const limited = photoStatus.use().access === 'limited';
  const { keep, progress, failed } = useKeep();
  if (isMadeUp(item)) return <Notice {...text.keep.madeUp} />;
  const move = () => navigate('PlaceOnMap', { items: [item.id] });
  if (item.lat == null) return <Button title={words.place} onPress={move} />;
  if (item.cover) {
    return (
      <>
        {!item.phoneId && !item.memory && <Notice icon="imageOff" {...words.onlyCopy(item.video, limited)} />}
        <UploadStateNotice item={item} />
        <SideBySide>
          <Button kind="quiet" title={words.move} onPress={move} style={styles.move} />
          <Button kind="quiet" title={words.remove} onPress={() => navigate('RemoveKept', { id: item.id })} style={styles.remove} />
        </SideBySide>
      </>
    );
  }
  if (tooLong(item)) {
    return (
      <>
        <Notice {...text.keep.long(formatLength(item.seconds))} />
        <Button kind="quiet" title={words.move} onPress={move} />
      </>
    );
  }
  const kind = item.video ? 'videos' : 'photos';
  const full = !roomLeft(used)[kind];
  return (
    <>
      {full && <Notice {...text.keep[areas.length ? 'fullHidden' : 'full'](item.video, LIMITS[kind])} />}
      {failed.length > 0 && <Notice kind="error" {...text.keep.failed(1)} />}
      <SideBySide>
        <Button kind="quiet" title={words.move} disabled={!!progress} onPress={move} style={styles.move} />
        <Button kind="kept" title={progress ? text.keep.keeping : failed.length ? text.tryAgain : text.keep.button(0)} disabled={!!progress || full} onPress={() => { keep([item]); }} style={styles.remove} />
      </SideBySide>
    </>
  );
}

/** Asks before a memory is taken off the globe. */
export function RemoveKeptSheet({ navigation, route }: NativeStackScreenProps<RootParams, 'RemoveKept'>) {
  const { id, stay } = route.params;
  const ids = useMemo(() => [id], [id]);
  const [item] = useItems(ids);
  const limited = photoStatus.use().access === 'limited';
  const lost = !!item && !item.phoneId;
  const say = text.remove;
  const saved = !uploadStateOf(id, uploadStatus.use());
  const remove = async () => {
    if (stay || !item || item.lat == null) navigation.goBack();
    else {
      // There is nothing more to do with this photo, so the user sees the place that it left.
      globeView.set({ trip: widerFor([item]).trip, goTo: { lat: item.lat, lng: item.lng! }, landing: null, changed: null });
      navigation.popTo('Tabs', { screen: 'Globe' });
    }
    await removeKept(id);
    if (!stay && item) globeView.set({ changed: say.done(item.town) });
  };
  return (
    <BottomSheet
      title={say.title}
      body={!lost ? say.stays(saved) : limited ? say.lostLimited(saved) : say.lost(saved)}
      onClose={navigation.goBack}
      footer={
        <View style={styles.sheetButtons}>
          <Button danger kind="quiet" title={lost ? say.buttonLost : say.button} onPress={() => {
            remove().catch(error => console.warn('A memory could not be removed', error));
          }} />
          <Button title={say.keep} onPress={navigation.goBack} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fill: { width: '100%', height: '100%' },
  topShade: { top: 0 },
  top: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 12 },
  names: { flex: 1 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, gap: 12 },
  // The buttons are in a corner, so they cover less of the photo.
  bottomSideways: { flexDirection: 'row', alignItems: 'flex-end', gap: 20 },
  position: { flex: 1 },
  actions: { gap: 12 },
  actionsSideways: { width: 340 },
  trip: { alignSelf: 'flex-start', maxWidth: '100%' },
  message: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', padding: margin.screen },
  failed: { width: '100%', maxWidth: WIDEST },
  loading: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.glass },
  move: { flex: 1 },
  remove: { flex: 2 },
  sheetButtons: { gap: 10 },
});
