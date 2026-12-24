import { StyleSheet, View } from 'react-native';
import { saveSettings, useSettings } from '../data/settings';
import { GROUPING, type Grouping } from '../globe/groups';
import { LOOKS, type Look } from '../globe/looks';
import { text } from '../text';
import { colors, radius } from '../theme/theme';
import { Card } from './Group';
import { Press } from './Press';
import { Segments } from './Segments';
import { Tick } from './Tick';
import { Txt } from './Txt';

const words = text.profile.look;
const SIZE = 64;

/** Three small globes. The user taps the one that the big globe should look like. */
export function LookPicker() {
  const { look: chosen } = useSettings();
  return (
    <Card style={styles.card}>
      <Txt accessibilityRole="header" kind="headline">{words.title}</Txt>
      <View accessibilityRole="radiogroup" style={styles.row}>
        {(Object.keys(LOOKS) as Look[]).map(look => {
          const selected = look === chosen;
          return (
            <Press key={look} accessibilityRole="radio" accessibilityLabel={words.names[look]} accessibilityState={{ checked: selected }} onPress={() => saveSettings({ look })} style={styles.option}>
              <View style={[styles.ring, selected && styles.selected]}>
                <SmallGlobe look={look} />
                {selected && <Tick state="selected" style={styles.tick} />}
              </View>
              <Txt kind={selected ? 'footnoteStrong' : 'footnote'} color={selected ? 'textPrimary' : 'textSecondary'} style={styles.name}>{words.names[look]}</Txt>
            </Press>
          );
        })}
      </View>
    </Card>
  );
}

/** How soon photos become one group when the user zooms out. */
export function GroupingPicker() {
  const { grouping } = useSettings();
  const { title, body, names } = text.profile.grouping;
  const options = (Object.keys(GROUPING) as Grouping[]).map(id => ({ id, title: names[id] }));
  return (
    <Card style={styles.card}>
      <View style={styles.words}>
        <Txt accessibilityRole="header" kind="headline">{title}</Txt>
        <Txt kind="footnote" color="textSecondary">{body}</Txt>
      </View>
      <Segments options={options} selected={grouping} onSelect={id => saveSettings({ grouping: id })} />
    </Card>
  );
}

/** Drawn here, because pictures of the real map may not be copied into the app. */
function SmallGlobe({ look }: { look: Look }) {
  const { sea, land, ice } = PAINT[look];
  return (
    <View style={[styles.globe, { backgroundColor: sea }]}>
      <View style={[styles.land, styles.europe, { backgroundColor: land }]} />
      <View style={[styles.land, styles.africa, { backgroundColor: land }]} />
      <View style={[styles.land, styles.america, { backgroundColor: land }]} />
      <View style={[styles.land, styles.north, { backgroundColor: ice }]} />
      <View style={styles.light} />
    </View>
  );
}

const PAINT: Record<Look, { sea: string; land: string; ice: string }> = {
  dark: { sea: '#11161F', land: '#333B49', ice: '#3E4757' },
  night: { sea: '#5B7583', land: '#2F3B4C', ice: '#3D4A5E' },
  color: { sea: '#62AEE8', land: '#C5DE8F', ice: '#F5F8F7' },
};

const styles = StyleSheet.create({
  card: { padding: 16, paddingTop: 14, gap: 12 },
  words: { gap: 4 },
  row: { flexDirection: 'row' },
  option: { flex: 1, alignItems: 'center', gap: 6 },
  ring: { padding: 4, borderRadius: radius.round, borderWidth: 2, borderColor: 'transparent' },
  selected: { borderColor: colors.white },
  tick: { position: 'absolute', right: -2, bottom: -2 },
  name: { textAlign: 'center' },
  globe: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: 'hidden' },
  land: { position: 'absolute' },
  europe: { left: 30, top: 12, width: 26, height: 16, borderRadius: 7, transform: [{ rotate: '-14deg' }] },
  africa: { left: 29, top: 30, width: 20, height: 25, borderTopLeftRadius: 9, borderTopRightRadius: 8, borderBottomLeftRadius: 12, borderBottomRightRadius: 9 },
  america: { left: -7, top: 20, width: 19, height: 30, borderRadius: 9, transform: [{ rotate: '-18deg' }] },
  north: { left: 14, top: -5, width: 34, height: 11, borderRadius: 6 },
  // Light from one side makes it round.
  light: { ...StyleSheet.absoluteFill, backgroundImage: 'radial-gradient(circle at 34% 28%, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0) 45%, rgba(0, 0, 0, 0.42) 100%)' },
});
