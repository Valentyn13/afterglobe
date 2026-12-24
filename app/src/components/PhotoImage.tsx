import { useEffect, useState } from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import type { Picture } from '../data/library';
import { askForPicture } from '../data/pictures';

/** Enough for a tile on a sharp screen. */
const SIZE = 400;
const LARGE = 1000;
const MOST_TRIES = 3;

/** A picture from a file, or a small copy of a photo on the phone. It stays empty while the copy is made, or if the photo can't be opened. */
export function PhotoImage({ photo, large, contain, style }: { photo: Picture; large?: boolean; /** Shows all of it, with empty space around it. */ contain?: boolean; style: StyleProp<ImageStyle> }) {
  const phoneId = typeof photo === 'object' && 'phoneId' in photo ? photo.phoneId : null;
  const [copy, setCopy] = useState<{ phoneId: string; uri: string | null } | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!phoneId) return;
    return askForPicture(phoneId, large ? LARGE : SIZE, uri => setCopy({ phoneId, uri }));
  }, [phoneId, large, tries]);
  // A tile can get another photo while the copy for the old one is still there.
  const uri = copy?.phoneId === phoneId ? copy?.uri : null;
  const source = typeof photo === 'object' && 'phoneId' in photo ? (uri ? { uri } : undefined) : photo;
  // The phone, or the user in Settings, can clear the copies while this picture is on a screen.
  const again = () => {
    if (!uri || tries === MOST_TRIES) return;
    setCopy(null);
    setTries(tries + 1);
  };
  return <Image source={source} onError={again} resizeMode={contain ? 'contain' : 'cover'} style={style} />;
}
