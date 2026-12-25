import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import { Group, Row, SwitchRow } from '../components/Group';
import { PushedScreen } from '../components/Screen';
import { useLibrary } from '../data/library';
import { changeAccess, chooseMorePhotos, photoStatus } from '../data/photos';
import { clearTemporary, NOTICEABLE, temporarySize } from '../data/pictures';
import { saveSettings, useSettings } from '../data/settings';
import type { ProfileParams } from '../navigation/routes';
import { text } from '../text';
import { version } from '../../package.json';
import { hiddenCount } from './ProfileScreen';

const words = text.settings;
const warn = (error: unknown) => console.warn(error);

export function SettingsScreen({ navigation }: NativeStackScreenProps<ProfileParams, 'Settings'>) {
  const root = useNavigation();
  const { account, autoUpload, uploadOnMobile, showPhonePhotos, testOptions } = useSettings();
  const { areas } = useLibrary();
  // It is checked again each time the user comes back to the app. See usePhotoChecks.
  const { access } = photoStatus.use();
  return (
    <PushedScreen overTabBar title={words.title} onBack={navigation.goBack}>
      <Group>
        <Row title={words.account} value={account?.email} />
        <Row danger title={text.account.logOut.button} onPress={() => root.navigate('LogOut')} />
      </Group>
      <Group heading={words.globe} note={access === 'none' ? words.accessOff : undefined}>
        <SwitchRow title={words.showPhonePhotos} on={showPhonePhotos} onChange={on => saveSettings({ showPhonePhotos: on })} />
        <Row title={text.hiddenAreas.title} value={hiddenCount(areas.length)} onPress={() => navigation.navigate('HiddenAreas')} />
        <Row title={words.access} value={access ? words.accessIs[access] : undefined} onPress={() => { changeAccess().catch(warn); }} />
        {access === 'limited' && <Row title={words.selectMore} onPress={() => { chooseMorePhotos().catch(warn); }} />}
        <Row title={text.addOlder} onPress={() => root.navigate('OlderPhotos')} />
      </Group>
      <Group heading={words.uploads} note={words.uploadsNote(autoUpload, uploadOnMobile)}>
        <SwitchRow title={words.autoUpload} on={autoUpload} onChange={on => saveSettings({ autoUpload: on, uploadKeptUntil: 0 })} />
        <SwitchRow title={words.mobileData} on={uploadOnMobile} onChange={on => saveSettings({ uploadOnMobile: on })} />
        <Row title={words.videoQuality} value="1080p" />
      </Group>
      <Storage />
      <Group heading={words.about} note={testOptions ? words.testOptions : undefined}>
        <Row title={text.help.title} onPress={() => navigation.navigate('Help')} />
        <Row title={words.privacy} onPress={() => navigation.navigate('Privacy')} />
        <Row title={words.credits} onPress={() => navigation.navigate('Credits')} />
        <Version />
      </Group>
      <Group>
        <Row danger title={text.account.delete.button} onPress={() => root.navigate('DeleteAccount')} />
      </Group>
    </PushedScreen>
  );
}

/** Only when it is worth it. */
function Storage() {
  const [size, setSize] = useState(0);
  const [cleared, setCleared] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setCleared(false);
      temporarySize().then(setSize, warn);
    }, []),
  );
  if (!cleared && size < NOTICEABLE) return null;
  return (
    <Group heading={words.storage} note={words.temporaryNote}>
      {cleared ? (
        <Row title={words.temporary} value={words.cleared} />
      ) : (
        <Row title={words.clear} value={words.megabytes(size)} onPress={() => { clearTemporary().then(() => setCleared(true), warn); }} />
      )}
    </Group>
  );
}

/** Tapping the version this often shows the test options, also in the real app. */
const SECRET_TAPS = 7;

function Version() {
  const taps = useRef(0);
  const count = () => {
    taps.current += 1;
    if (taps.current === SECRET_TAPS) saveSettings({ testOptions: true });
  };
  return (
    <Pressable accessible={false} onPress={count}>
      <Row title={words.version} value={version} />
    </Pressable>
  );
}
