import { useNavigation } from '@react-navigation/native';
import { useRef } from 'react';
import { Earth, EarthPhoto } from '../components/Earth';
import { PicturePage } from '../components/FirstLaunch';
import { askForPhotos } from '../data/photos';
import { saveSettings } from '../data/settings';
import { text } from '../text';

export function WelcomeScreen() {
  const { navigate } = useNavigation();
  const picture = (
    <Earth>
      <EarthPhoto photo={require('../../assets/photos/lisbon-tram-yellow.jpg')} size={68} left={63} top={431} />
      <EarthPhoto photo={require('../../assets/photos/rome-colosseum-dusk.jpg')} size={68} left={182} top={420} />
      <EarthPhoto photo={require('../../assets/photos/lviv-tower.jpg')} size={68} left={248} top={328} />
    </Earth>
  );
  return <PicturePage picture={picture} {...text.welcome} button={text.welcome.start} gap={36} onPress={() => navigate('Onboarding', { step: 1 })} />;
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
