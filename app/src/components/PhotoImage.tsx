import { useEffect, useState } from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import PhotoIndex from '../../modules/photo-index';
import type { Picture } from '../data/library';

/** Enough for a tile on a sharp screen. */
const SIZE = 400;
const LARGE = 1000;

/** A picture from a file, or a small copy of a photo on the phone. It stays empty while the copy is made, or if the photo can't be opened. */
export function PhotoImage({ photo, large, style }: { photo: Picture; large?: boolean; style: StyleProp<ImageStyle> }) {
  const phoneId = typeof photo === 'object' && 'phoneId' in photo ? photo.phoneId : null;
  const [copy, setCopy] = useState<{ phoneId: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (!phoneId) return;
    let wanted = true;
    PhotoIndex.picture(phoneId, large ? LARGE : SIZE)
      .catch(() => null)
      .then(uri => wanted && setCopy({ phoneId, uri }));
    return () => {
      wanted = false;
    };
  }, [phoneId, large]);
  // A tile can get another photo while the copy for the old one is still there.
  const uri = copy?.phoneId === phoneId ? copy?.uri : null;
  const source = typeof photo === 'object' && 'phoneId' in photo ? (uri ? { uri } : undefined) : photo;
  return <Image source={source} resizeMode="cover" style={style} />;
}
