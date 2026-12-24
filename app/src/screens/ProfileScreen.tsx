import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { Card, Group, LimitBar, Row, SwitchRow } from '../components/Group';
import { GroupingPicker, LookPicker } from '../components/LookPicker';
import { TabScreen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { refreshLibrary, useLibrary } from '../data/library';
import { LIMITS } from '../data/limits';
import { forgetPhotos } from '../data/photos';
import { saveSettings, useSettings } from '../data/settings';
import type { ProfileParams } from '../navigation/routes';
import { text } from '../text';

/** How many hidden areas there are, not how many photos are in them. */
export const hiddenCount = (count: number) => (count ? String(count) : undefined);

export function ProfileScreen({ navigation }: NativeStackScreenProps<ProfileParams, 'Profile'>) {
  const { keptPhotos, keptVideos, areas } = useLibrary();
  const { testOptions } = useSettings();
  const words = text.profile;
  return (
    <TabScreen title={words.title}>
      <View style={styles.groups}>
        <Card style={styles.kept}>
          <Txt accessibilityRole="header" kind="headline" style={styles.keptTitle}>{words.kept}</Txt>
          <LimitBar title={words.photos} value={words.used(keptPhotos, LIMITS.photos)} used={keptPhotos} limit={LIMITS.photos} />
          <LimitBar title={words.videos} value={words.used(keptVideos, LIMITS.videos)} used={keptVideos} limit={LIMITS.videos} />
          {areas.length > 0 && <Txt kind="footnote" color="textSecondary">{words.hiddenCount}</Txt>}
        </Card>
        <LookPicker />
        <GroupingPicker />
        <Group>
          <Row title={words.settings} onPress={() => navigation.navigate('Settings')} />
          <Row title={words.hiddenAreas} value={hiddenCount(areas.length)} onPress={() => navigation.navigate('HiddenAreas')} />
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

/** As on a new phone, except that kept memories and chosen places stay, and the phone does not ask for photo access twice. */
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
    <Group heading="Test options" note="The test photos are made up. While they are on, the globe hides your own photos. Nothing changes on your phone. The first launch starts with the last 2 weeks again. Your kept memories and the places you chose stay.">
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

const styles = StyleSheet.create({
  groups: { marginTop: 20, gap: 22 },
  kept: { padding: 16, paddingTop: 14, gap: 14 },
  keptTitle: { marginBottom: -4 },
});
