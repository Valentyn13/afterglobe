import { useNavigation } from '@react-navigation/native';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Earth, EarthPhoto } from '../components/Earth';
import { PicturePage } from '../components/FirstLaunch';
import { Notice } from '../components/Messages';
import { TOP } from '../components/Screen';
import { useRoom } from '../components/useRoom';
import { askForPhotos } from '../data/photos';
import { saveSettings, useSettings } from '../data/settings';
import { useOffline } from '../data/useOffline';
import { text } from '../text';

export function WelcomeScreen() {
  const { navigate } = useNavigation();
  const { account } = useSettings();
  const { insets, sides } = useRoom();
  const offline = useOffline();
  const picture = (
    <Earth>
      <EarthPhoto photo={require('../../assets/photos/lisbon-tram-yellow.jpg')} size={68} left={63} top={431} />
      <EarthPhoto photo={require('../../assets/photos/rome-colosseum-dusk.jpg')} size={68} left={182} top={420} />
      <EarthPhoto photo={require('../../assets/photos/lviv-tower.jpg')} size={68} left={248} top={328} />
    </Earth>
  );
  const { title, body, start, logIn, offline: noInternet } = text.welcome;
  return (
    <PicturePage
      picture={picture}
      header={offline && !account && <View style={[styles.notice, sides, { top: insets.top + TOP }]}><Notice icon="noInternet" {...noInternet} /></View>}
      title={title}
      body={body}
      button={start}
      gap={36}
      onPress={() => navigate('Onboarding', { step: 1 })}
      second={account ? undefined : { title: logIn, onPress: () => navigate('Email', { isNew: false }) }}
    />
  );
}

/** Explains why the app needs the photos, before the phone asks. */
export function PhotoAccessScreen() {
  const asking = useRef(false);
  const ask = async () => {
    if (asking.current) return;
    asking.current = true;
    await askForPhotos().catch(error => console.warn('Photo access failed', error));
    // The globe opens after any answer. It also works without photos.
    saveSettings({ firstLaunchDone: true, firstLaunch: [], firstPhotos: 'rule' });
  };
  return <PicturePage picture={<Earth />} {...text.access} button={text.continue} gap={54} onPress={ask} />;
}

const styles = StyleSheet.create({ notice: { position: 'absolute' } });
