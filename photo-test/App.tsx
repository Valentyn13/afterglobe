import { useEffect, useState, type ReactNode } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, Share, StatusBar, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { getPermissionsAsync, presentPermissionsPicker, requestPermissionsAsync, type PermissionResponse } from 'expo-media-library';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import PhotoIndex, { type Changes, type CloudCheck, type LibraryItem, type ReduceResult, type VideoFacts } from './modules/photo-index';
import GlobeScreen from './GlobeScreen';
import { keyProblem, type Place } from './globe';
import { MAPBOX_KEY } from './mapbox-key';
import { formatDate, formatMs, formatPlace, formatShare, formatSize } from './format';
import { RECENT_DAYS, findChanges, load, scanLibrary, type Access, type Period, type Scan, type Source } from './library';
import { space, type, useColors } from './theme';

type Task = 'scan' | 'changes' | 'cloud' | 'video';
type ChangeResult = { changes: Changes; since: number };

const CLOUD_SAMPLE = 100;

const globeProblem = keyProblem(MAPBOX_KEY);
const NO_PLACES: Place[] = [];

/** Opens on the globe, because that is when Mapbox's blank globe problem can happen. */
export default function App() {
  const [globeOpen, setGlobeOpen] = useState(globeProblem == null);
  const [places, setPlaces] = useState(NO_PLACES);
  return (
    <SafeAreaProvider>
      <TestScreen hidden={globeOpen} onPlaces={setPlaces} onOpenGlobe={() => setGlobeOpen(true)} />
      {globeOpen ? (
        <View style={StyleSheet.absoluteFill}>
          <GlobeScreen places={places} onClose={() => setGlobeOpen(false)} />
        </View>
      ) : null}
    </SafeAreaProvider>
  );
}

/** Stays in place under the globe, so its results are not lost. */
function TestScreen({ hidden, onPlaces, onOpenGlobe }: { hidden: boolean; onPlaces: (places: Place[]) => void; onOpenGlobe: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [permission, setPermission] = useState<PermissionResponse | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [failure, setFailure] = useState<{ task: Task; message: string } | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [scan, setScan] = useState<Scan | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [changes, setChanges] = useState<ChangeResult | null>(null);
  const [cloud, setCloud] = useState<CloudCheck | null>(null);
  const [video, setVideo] = useState<ReduceResult | 'none' | null>(null);

  // Only reads the current state. The system question appears after a tap.
  useEffect(() => {
    getPermissionsAsync(false, ['photo', 'video']).then(setPermission).catch(() => {});
    load().then(saved => setSavedAt(saved?.savedAt ?? null)).catch(() => {});
  }, []);

  async function run(name: Task, work: () => Promise<void>) {
    setTask(name);
    setFailure(null);
    try {
      await work();
    } catch (error) {
      setFailure({ task: name, message: error instanceof Error ? error.message : String(error) });
    } finally {
      setTask(null);
    }
  }

  // Selected photos are few and chosen by hand, so their date does not matter.
  const startScan = (period: Period) =>
    run('scan', async () => {
      // Asking again with selected-photos access would reopen Android's photo picker on every scan.
      let answer = await getPermissionsAsync(false, ['photo', 'video']);
      if (!isAllowed(answer)) answer = await requestPermissionsAsync(false, ['photo', 'video']);
      setPermission(answer);
      if (!isAllowed(answer)) return;
      setScan(null);
      setProgress({ done: 0, total: 0 });
      const result = await scanLibrary(accessOf(answer), accessOf(answer) === 'limited' ? 'all' : period, (done, total) => setProgress({ done, total }));
      setScan(result);
      onPlaces(result.places);
      setSavedAt(Date.now());
      setChanges(null);
    });

  const checkChanges = () =>
    run('changes', async () => {
      const answer = await getPermissionsAsync(false, ['photo', 'video']);
      setPermission(answer);
      const result = await findChanges(accessOf(answer));
      setChanges(result);
      if (result && !result.changes.rescan) setSavedAt(Date.now());
    });

  const checkCloud = () => run('cloud', async () => setCloud(await PhotoIndex.checkCloud(CLOUD_SAMPLE)));

  const reduceVideo = () =>
    run('video', async () => {
      const item = await PhotoIndex.findLargeVideo();
      setVideo(item ? await PhotoIndex.reduceVideo(item.id) : 'none');
    });

  const allowed = isAllowed(permission);
  const refused = permission != null && !allowed && !permission.canAskAgain;
  const errorFor = (name: Task) => (failure?.task === name ? <Note tone="error">{failure.message}</Note> : null);
  const shareResults = () => {
    if (scan) Share.share({ message: report({ permission, scan, changes, cloud, video }) }).catch(() => {});
  };

  return (
    <View
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[styles.fill, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={useColorScheme() === 'dark' ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.m,
          paddingBottom: insets.bottom + space.xl,
          paddingHorizontal: space.m,
        }}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>Photo library test</Text>
        <Note>Reads where and when your photos and videos were taken. Your photos and their places stay on your phone.</Note>

        <Section title="Library">
          <Row label="Photo access" value={accessLabel(permission)} />
          {allowed && Platform.OS === 'android' ? (
            <Row label="Location access" value={PhotoIndex.hasLocationAccess() ? 'Allowed' : 'Not allowed'} />
          ) : null}
          {task === 'scan' && progress.total > 0 ? <Row label="Read so far" value={`${progress.done} of ${progress.total}`} /> : null}
          {scan ? <ScanRows scan={scan} /> : null}
          {errorFor('scan')}
          {refused ? (
            <>
              <Note>Photo access is turned off for this app. You can turn it on in your phone settings.</Note>
              <Button title="Open settings" onPress={() => Linking.openSettings()} />
            </>
          ) : (
            <Button primary title={`Scan the last ${RECENT_DAYS} days`} busy={task === 'scan'} busyTitle="Scanning" disabled={task != null} onPress={() => startScan('recent')} />
          )}
          {allowed && permission?.accessPrivileges !== 'limited' ? (
            <Button title="Scan older photos too" disabled={task != null} onPress={() => startScan('all')} />
          ) : null}
          {permission?.accessPrivileges === 'limited' ? (
            <Button title="Change selected photos" disabled={task != null} onPress={() => presentPermissionsPicker().catch(() => {})} />
          ) : null}
        </Section>

        <Section title="Globe">
          <Note>{globeProblem ?? 'Shows the places from your last scan on a Mapbox globe.'}</Note>
          {globeProblem ? null : <Button title="Open the globe" disabled={task != null} onPress={onOpenGlobe} />}
        </Section>

        {scan && scan.recent.length > 0 ? (
          <Section title="Latest items with a place">
            <Note>Compare a few of these with the map in your gallery app.</Note>
            {scan.recent.map(item => <Item key={item.id} item={item} />)}
          </Section>
        ) : null}

        <Section title="New photos">
          <Note>
            {savedAt
              ? `Last checked ${formatDate(savedAt)}. Take or delete a photo, then check again. It also works after you close the app.`
              : 'Scan your library first. Then take a photo and check here.'}
          </Note>
          {changes ? <ChangeRows result={changes} /> : null}
          {errorFor('changes')}
          <Button title="Check for changes" busy={task === 'changes'} busyTitle="Checking" disabled={task != null || !savedAt || !allowed} onPress={checkChanges} />
        </Section>

        {Platform.OS === 'ios' ? (
          <Section title="iCloud">
            <Note>{`Checks up to ${CLOUD_SAMPLE} photos from across your library. Nothing is downloaded.`}</Note>
            {cloud ? (
              <>
                <Row label="Only in iCloud" value={formatShare(cloud.inCloud, cloud.checked)} />
                <Row label="Of those, with a place" value={formatShare(cloud.inCloudWithLocation, cloud.inCloud)} />
              </>
            ) : null}
            {errorFor('cloud')}
            <Button title="Check iCloud photos" busy={task === 'cloud'} busyTitle="Checking" disabled={task != null || !allowed} onPress={checkCloud} />
          </Section>
        ) : null}

        <Section title="Video size">
          <Note>
            {`Makes a 1080p copy of your latest video that is larger than 1080p and up to one minute long, then deletes the copy.${
              Platform.OS === 'ios' ? ' A video stored in iCloud is downloaded first.' : ''
            }`}
          </Note>
          {video === 'none' ? <Note>No matching video found.</Note> : null}
          {video && video !== 'none' ? <VideoRows result={video} /> : null}
          {errorFor('video')}
          <Button title="Reduce a video" busy={task === 'video'} busyTitle="Reducing" disabled={task != null || !allowed} onPress={reduceVideo} />
        </Section>

        {scan ? (
          <Section title="Results">
            <Note>Shares the numbers above as text. Photos and places are not included.</Note>
            <Button title="Share results" disabled={task != null} onPress={shareResults} />
          </Section>
        ) : null}
      </ScrollView>
    </View>
  );
}

const isAllowed = (permission: PermissionResponse | null) => permission != null && (permission.granted || permission.accessPrivileges === 'limited');

const accessOf = (permission: PermissionResponse): Access => (permission.accessPrivileges === 'limited' ? 'limited' : 'all');

function accessLabel(permission: PermissionResponse | null) {
  if (permission?.accessPrivileges === 'limited') return 'Selected photos only';
  if (permission?.granted) return 'All photos';
  return permission?.status === 'denied' ? 'Not allowed' : 'Not asked yet';
}

const SOURCES: [Source, string][] = [
  ['camera', 'Camera'],
  ['chat', 'Chat app'],
  ['other', 'Other'],
];

const sourceRows = ({ counts }: Scan): [string, string][] =>
  SOURCES.flatMap(([source, name]) => {
    const found = counts.sources[source];
    if (!found) return [];
    const row = (kind: string, { total, withPlace }: { total: number; withPlace: number }): [string, string][] =>
      total > 0 ? [[`${name} ${kind} with a place`, formatShare(withPlace, total)]] : [];
    return [...row('photos', found.photos), ...row('videos', found.videos)];
  });

const scanRows = ({ period, counts, timing, appMs }: Scan): [string, string][] => [
  ['Period', period === 'recent' ? `Last ${RECENT_DAYS} days` : 'All dates'],
  ['Items', String(timing.total)],
  ['Photos with a place', formatShare(counts.photosWithPlace, counts.photos)],
  ['Videos with a place', formatShare(counts.videosWithPlace, counts.videos)],
  ['Screenshots and recordings', String(counts.screenshots)],
  ['Items without a date', String(counts.noDate)],
  ...(Platform.OS === 'android' ? ([['Files that could not be read', String(counts.unreadable)]] as [string, string][]) : []),
  ['First 200 ready', formatMs(timing.firstBatchMs)],
  ['Everything read', formatMs(timing.totalMs)],
  ['Everything in the app', formatMs(appMs)],
];

const changeRows = ({ changes }: ChangeResult): [string, string][] =>
  changes.rescan
    ? [['Result', 'Scan again to see changes']]
    : [
        ['Added', String(changes.added.length)],
        ['Edited', String(changes.updated)],
        ['Deleted', String(changes.deletedIds.length)],
      ];

const describeVideo = (facts: VideoFacts) => `${facts.width} × ${facts.height}, ${formatSize(facts.bytes)}`;
const kept = (before: boolean, after: boolean) => (!before ? 'None found in the original' : after ? 'Kept' : 'Lost');

const keptDate = (before?: number | null, after?: number | null) =>
  before != null && after != null && Math.abs(before - after) > 1000
    ? `Changed to ${formatDate(after)}`
    : kept(before != null, after != null);

const videoRows = ({ before, after, loadMs, reduceMs, seconds }: ReduceResult): [string, string][] => [
  ['Original', describeVideo(before)],
  ['Copy', describeVideo(after)],
  ['Length', `${seconds.toFixed(1)} s`],
  ['Time to open', formatMs(loadMs)],
  ['Time to reduce', formatMs(reduceMs)],
  ['Sound', kept(before.sound, after.sound)],
  ['Place', kept(before.location, after.location)],
  ['Date', keptDate(before.takenAt, after.takenAt)],
  ['HDR color', kept(before.hdr, after.hdr)],
];

function report({ permission, scan, changes, cloud, video }: {
  permission: PermissionResponse | null;
  scan: Scan;
  changes: ChangeResult | null;
  cloud: CloudCheck | null;
  video: ReduceResult | 'none' | null;
}) {
  const rows: [string, string][] = [
    ['System', `${Platform.OS} ${Platform.Version}`],
    ['Photo access', accessLabel(permission)],
    ['Location access', PhotoIndex.hasLocationAccess() ? 'Allowed' : 'Not allowed'],
    ...scanRows(scan),
    ...sourceRows(scan),
    ...(changes ? changeRows(changes) : []),
    ...(cloud ? ([['Only in iCloud', formatShare(cloud.inCloud, cloud.checked)], ['iCloud photos with a place', formatShare(cloud.inCloudWithLocation, cloud.inCloud)]] as [string, string][]) : []),
    ...(video && video !== 'none' ? videoRows(video) : []),
  ];
  return ['Photo library test', ...rows.map(([label, value]) => `${label}: ${value}`)].join('\n');
}

const Rows = ({ rows }: { rows: [string, string][] }) => <>{rows.map(([label, value]) => <Row key={label} label={label} value={value} />)}</>;
const ScanRows = ({ scan }: { scan: Scan }) => <Rows rows={[...scanRows(scan), ...sourceRows(scan)]} />;
const VideoRows = ({ result }: { result: ReduceResult }) => <Rows rows={videoRows(result)} />;
const ChangeRows = ({ result }: { result: ChangeResult }) => (
  <>
    <Rows rows={changeRows(result)} />
    {result.changes.rescan ? null : result.changes.added.slice(0, 5).map(item => <Item key={item.id} item={item} />)}
  </>
);

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.section, { borderTopColor: colors.line }]}>
      <Text accessibilityRole="header" style={[type.heading, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

function Note({ children, tone }: { children: ReactNode; tone?: 'error' }) {
  const colors = useColors();
  return <Text style={[type.body, styles.note, { color: tone === 'error' ? colors.error : colors.muted }]}>{children}</Text>;
}

function Row({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.row}>
      <Text style={[type.body, styles.rowLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[type.body, styles.rowValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function Item({ item }: { item: LibraryItem }) {
  const colors = useColors();
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    PhotoIndex.thumbnail(item.id).then(result => active && setUri(result)).catch(() => {});
    return () => {
      active = false;
    };
  }, [item.id]);
  return (
    <View style={styles.item}>
      <View style={[styles.thumbnail, { backgroundColor: colors.placeholder }]}>
        {uri ? <Image source={{ uri }} style={styles.fill} accessibilityIgnoresInvertColors /> : null}
      </View>
      <View style={styles.fill}>
        <Text style={[type.body, { color: colors.text }]}>{formatPlace(item)}</Text>
        <Text style={[type.caption, { color: colors.muted }]}>{`${item.video ? 'Video' : 'Photo'}, ${formatDate(item.takenAt)}`}</Text>
      </View>
    </View>
  );
}

function Button({ title, busyTitle, busy, disabled, primary, onPress }: {
  title: string;
  busyTitle?: string;
  busy?: boolean;
  disabled?: boolean;
  primary?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: colors.accent, backgroundColor: primary ? colors.accent : colors.background },
        disabled && !busy && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <Text maxFontSizeMultiplier={1.5} style={[type.heading, { color: primary ? colors.onAccent : colors.accent }]}>
        {busy ? busyTitle : title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  section: { marginTop: space.l, paddingTop: space.m, borderTopWidth: StyleSheet.hairlineWidth },
  note: { marginTop: space.xs },
  row: { flexDirection: 'row', gap: space.m, paddingTop: space.s },
  rowLabel: { flex: 1 },
  rowValue: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingTop: space.m },
  thumbnail: { width: 56, height: 56, borderRadius: 8, overflow: 'hidden' },
  button: { minHeight: 48, marginTop: space.m, paddingHorizontal: space.m, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
