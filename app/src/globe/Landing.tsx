import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Notice } from '../components/Messages';
import { PhotoImage } from '../components/PhotoImage';
import { pictureOf } from '../data/library';
import { text } from '../text';
import { colors, radius } from '../theme/theme';
import { FLIGHT, middleOf } from './Globe';
import { PICTURE } from './groups';
import { globeView } from './view';

/** Larger than on the globe at first, because they come from nearby. */
const SIZE = 116;
const MOST = 3;
const LATER = 130;
const SHOWN = 6000;

/** The photos that were just kept fly to their place, while the globe turns there. */
export function Landing() {
  const { landing } = globeView.use();
  const { width, height } = useWindowDimensions();
  const [flying, setFlying] = useState(false);
  const way = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!landing) return;
    let active = true;
    way.setValue(0);
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active || reduced) return;
      setFlying(true);
      Animated.timing(way, { toValue: 1, duration: FLIGHT + MOST * LATER, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => setFlying(false));
    });
    return () => {
      active = false;
      way.stopAnimation();
    };
  }, [landing, way]);
  if (!landing || !flying) return null;
  const from = { x: width / 2, y: height - SIZE };
  const to = middleOf(width, height);
  const photos = landing.items.slice(0, MOST);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {photos.map((item, i) => {
        const start = (i * LATER) / (FLIGHT + MOST * LATER);
        const range = [start, start + 1 - (MOST * LATER) / (FLIGHT + MOST * LATER)];
        const side = (i - (photos.length - 1) / 2) * (SIZE * 0.7);
        const go = (outputRange: number[]) => way.interpolate({ inputRange: range, outputRange, extrapolate: 'clamp' });
        return (
          <Animated.View
            key={item.id}
            style={[
              styles.photo,
              { left: from.x - SIZE / 2, top: from.y - SIZE / 2 },
              { transform: [{ translateX: go([side, to.x - from.x]) }, { translateY: go([0, to.y - from.y]) }, { scale: go([1, PICTURE / SIZE]) }] },
            ]}>
            <PhotoImage photo={pictureOf(item)} style={styles.fill} />
          </Animated.View>
        );
      })}
    </View>
  );
}

/** "5 kept in Lviv". It goes away by itself. */
export function LandingNotice() {
  const { landing } = globeView.use();
  useEffect(() => {
    if (!landing) return;
    const timer = setTimeout(() => globeView.set({ landing: null }), SHOWN);
    return () => clearTimeout(timer);
  }, [landing]);
  return landing && <Notice kind="kept" icon="tick" title={text.keep.done(landing.items.length, landing.place)} />;
}

/** "Removed from Lviv", after the user changed something and came back to the globe. It goes away by itself. */
export function ChangedNotice() {
  const { changed } = globeView.use();
  useEffect(() => {
    if (!changed) return;
    const timer = setTimeout(() => globeView.set({ changed: null }), SHOWN);
    return () => clearTimeout(timer);
  }, [changed]);
  return changed && <Notice icon="tick" title={changed} />;
}

const styles = StyleSheet.create({
  photo: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: radius.photo * 2, borderWidth: 4, borderColor: colors.kept, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
  fill: { width: '100%', height: '100%' },
});
