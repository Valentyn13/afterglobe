import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Group, LimitBar, Row, SwitchRow } from '../components/Group';
import { EmptyState } from '../components/Messages';
import { PushedScreen, TabScreen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { refreshLibrary, useLibrary } from '../data/library';
import { LIMITS } from '../data/limits';
import { changeAccess, forgetPhotos } from '../data/photos';
import { saveSettings, useSettings } from '../data/settings';
import type { ProfileParams } from '../navigation/routes';
import { text } from '../text';
import { version } from '../../package.json';

type Props<Name extends keyof ProfileParams> = NativeStackScreenProps<ProfileParams, Name>;

/** Tapping the version this often in About shows the test options, also in the real app. */
const SECRET_TAPS = 7;

const hiddenCount = (count: number) => (count ? String(count) : undefined);

export function ProfileScreen({ navigation }: Props<'Profile'>) {
  const { keptPhotos, keptVideos, hiddenAreas } = useLibrary();
  const { testOptions } = useSettings();
  const words = text.profile;
  return (
    <TabScreen title={words.title}>
      <View style={styles.groups}>
        <Card style={styles.kept}>
          <Txt accessibilityRole="header" kind="headline" style={styles.keptTitle}>{words.kept}</Txt>
          <LimitBar title={words.photos} value={words.used(keptPhotos, LIMITS.photos)} used={keptPhotos} limit={LIMITS.photos} />
          <LimitBar title={words.videos} value={words.used(keptVideos, LIMITS.videos)} used={keptVideos} limit={LIMITS.videos} />
        </Card>
        <Group>
          <Row title={words.settings} onPress={() => navigation.navigate('Settings')} />
          <Row title={words.hiddenAreas} value={hiddenCount(hiddenAreas)} onPress={() => navigation.navigate('HiddenAreas')} />
        </Group>
        <Group>
          <Row title={words.help} onPress={() => navigation.navigate('Help')} />
        </Group>
        {(__DEV__ || testOptions) && <TestRows />}
        {__DEV__ && <DevelopmentRows />}
      </View>
    </TabScreen>
  );
}

/** As on a new phone, except that kept memories stay and the phone does not ask for photo access twice. */
async function firstLaunchAgain() {
  await forgetPhotos();
  await refreshLibrary();
  saveSettings({ firstLaunchDone: false, firstLaunch: [], firstPhotos: 'done', answers: {}, selectedPhotosSeen: false, testDots: false, testMemories: false });
}

/** Made-up photos, to see how the globe feels when it is full. */
function TestRows() {
  const { navigate } = useNavigation();
  const { testDots, testMemories } = useSettings();
  return (
    <Group heading="Test options" note="The test photos are made up. While they are on, the globe hides your own photos. Nothing changes on your phone. The first launch starts with the last 2 weeks again, and your kept memories stay.">
      <SwitchRow title="20,000 test photos" on={testDots} onChange={on => saveSettings({ testDots: on })} />
      <SwitchRow title="500 test memories" on={testMemories} onChange={on => saveSettings({ testMemories: on })} />
      <Row title="Show first launch again" onPress={() => { firstLaunchAgain().catch(console.warn); }} />
      <Row title="Globe log" onPress={() => navigate('GlobeLog')} />
      <Row title="Hide test options" onPress={() => saveSettings({ testOptions: false, testDots: false, testMemories: false })} />
    </Group>
  );
}

function DevelopmentRows() {
  const { navigate } = useNavigation();
  const { examplePhotos } = useSettings();
  return (
    <Group heading="Development">
      <SwitchRow title="Example photos" on={examplePhotos} onChange={on => saveSettings({ examplePhotos: on })} />
      <Row title="Photos in the database" onPress={() => navigate('PhotoCheck')} />
      <Row title="All shared parts" onPress={() => navigate('Parts')} />
    </Group>
  );
}

export function SettingsScreen({ navigation }: Props<'Settings'>) {
  const root = useNavigation();
  const { showPhonePhotos } = useSettings();
  const { hiddenAreas } = useLibrary();
  const words = text.settings;
  return (
    <PushedScreen overTabBar title={words.title} onBack={navigation.goBack}>
      <Group heading={words.globe}>
        <SwitchRow title={words.showPhonePhotos} on={showPhonePhotos} onChange={on => saveSettings({ showPhonePhotos: on })} />
        <Row title={text.hiddenAreas.title} value={hiddenCount(hiddenAreas)} onPress={() => navigation.navigate('HiddenAreas')} />
        <Row title={words.access} onPress={changeAccess} />
        <Row title={text.addOlder} onPress={() => root.navigate('OlderPhotos')} />
      </Group>
      <Group heading={words.about}>
        <Row title={text.help.title} onPress={() => navigation.navigate('Help')} />
        <Row title={words.privacy} onPress={() => navigation.navigate('Privacy')} />
        <Row title={words.aboutApp} onPress={() => navigation.navigate('About')} />
      </Group>
    </PushedScreen>
  );
}

export function HiddenAreasScreen({ navigation }: Props<'HiddenAreas'>) {
  return (
    <PushedScreen overTabBar title={text.hiddenAreas.title} onBack={navigation.goBack}>
      <EmptyState icon="eyeOff" {...text.hiddenAreas.empty} />
    </PushedScreen>
  );
}

export function HelpScreen({ navigation }: Props<'Help'>) {
  return (
    <PushedScreen overTabBar title={text.help.title} onBack={navigation.goBack}>
      <EmptyState icon="alert" {...text.later} />
    </PushedScreen>
  );
}

export function PrivacyScreen({ navigation }: Props<'Privacy'>) {
  return <Reading title={text.privacy.title} parts={text.privacy.parts} onBack={navigation.goBack} />;
}

export function AboutScreen({ navigation }: Props<'About'>) {
  const taps = useRef(0);
  const count = () => {
    taps.current += 1;
    if (taps.current === SECRET_TAPS) saveSettings({ testOptions: true });
  };
  const { testOptions } = useSettings();
  return (
    <Reading title={text.about.title} parts={text.about.parts} onBack={navigation.goBack}>
      <Txt accessibilityRole="text" kind="footnote" color="textSecondary" suppressHighlighting onPress={count}>{`${text.about.version(version)}${testOptions ? ', test options are in Profile' : ''}`}</Txt>
    </Reading>
  );
}

/** Short headings, each with a text. */
function Reading({ title, parts, onBack, children }: { title: string; parts: { title: string; body: string }[]; onBack: () => void; children?: ReactNode }) {
  return (
    <PushedScreen overTabBar title={title} onBack={onBack}>
      {parts.map(part => (
        <View key={part.title} style={styles.part}>
          <Txt accessibilityRole="header" kind="headline">{part.title}</Txt>
          <Txt color="textSecondary">{part.body}</Txt>
        </View>
      ))}
      {children}
    </PushedScreen>
  );
}

const styles = StyleSheet.create({
  groups: { marginTop: 20, gap: 22 },
  kept: { padding: 16, paddingTop: 14, gap: 14 },
  keptTitle: { marginBottom: -4 },
  part: { gap: 4 },
});
