import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Stop = [at: number, opacity: number];

/** A shade in the background color that hides the edge of a picture. Stops go from top to bottom. */
export function Fade({ stops, style }: { stops: Stop[]; style?: StyleProp<ViewStyle> }) {
  const list = stops.map(([at, opacity]) => `rgba(5, 8, 15, ${opacity}) ${at * 100}%`).join(', ');
  return <View pointerEvents="none" style={[styles.fade, style, { backgroundImage: `linear-gradient(to bottom, ${list})` }]} />;
}

const styles = StyleSheet.create({ fade: { position: 'absolute', left: 0, right: 0 } });
