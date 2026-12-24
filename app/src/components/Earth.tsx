import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { colors } from '../theme/theme';
import { Txt } from './Txt';
import { usePictureRoom } from './usePictureRoom';

const DESIGN = { width: 393, height: 852 };

/**
 * The Earth picture on first-launch screens, with things on top of it. Positions are the ones in the
 * design. On other screen sizes everything keeps its distance to the bottom, where the text is.
 * On a phone on its side the text is next to it, and `middle` is what stands in the middle of the picture.
 */
export function Earth({ top = -70, middle = 390, children }: { top?: number; middle?: number; children?: ReactNode }) {
  const { width, height, sideways } = usePictureRoom();
  const scale = width / DESIGN.width;
  // It grows from its middle.
  const above = sideways ? height / 2 - DESIGN.height / 2 - (middle - DESIGN.height / 2) * scale : height - DESIGN.height + (DESIGN.height * (1 - scale)) / 2;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.box, { left: (width - DESIGN.width) / 2, top: above, transform: [{ scale }] }]}>
      <Image source={require('../../assets/photos/globe-phone.jpg')} style={[styles.picture, { top }]} />
      {children}
    </View>
  );
}

type At = { left: number; top: number };

/** A photo on the Earth. White on the welcome screen, amber with a count when it is kept. */
export function EarthPhoto({ photo, size, kept, left, top }: At & { photo: ImageSourcePropType; size: number; kept?: number }) {
  const radius = size === 56 ? 12 : 14;
  return (
    <View style={[styles.at, { left, top }]}>
      <Image source={photo} style={{ width: size, height: size, borderRadius: radius }} />
      <View style={[styles.edge, { borderRadius: radius + 2.5, borderColor: kept ? colors.kept : colors.white }]} />
      {kept && (
        <View style={styles.kept}>
          <Txt kind="small" color="onKept" allowFontScaling={false}>{kept}</Txt>
        </View>
      )}
    </View>
  );
}

/** A group of photos that are only on the phone. */
export function EarthDot({ count, size, left, top }: At & { count: number; size: number }) {
  return (
    <View style={[styles.dot, { left, top, width: size, height: size, borderRadius: size / 2 }]}>
      <Txt kind="small" allowFontScaling={false}>{count}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', width: DESIGN.width, height: DESIGN.height },
  picture: { position: 'absolute', width: DESIGN.width, height: DESIGN.height },
  at: { position: 'absolute' },
  edge: { position: 'absolute', top: -2.5, left: -2.5, right: -2.5, bottom: -2.5, borderWidth: 2.5 },
  kept: { position: 'absolute', top: -8, right: -5, minWidth: 17, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.kept },
  dot: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.phoneDotEdge, backgroundColor: colors.phoneDot },
});
