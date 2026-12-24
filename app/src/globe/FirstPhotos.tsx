import { useRef } from 'react';
import { Animated, PanResponder, StyleSheet } from 'react-native';
import { Button } from '../components/Button';
import { FloatingSheet, SideBySide } from '../components/Sheet';
import { formatMonths, lastSummer, lastYear } from '../data/dates';
import { useLibrary } from '../data/library';
import { photoStatus, withoutParts, type Range } from '../data/photos';
import { saveSettings, useSettings } from '../data/settings';
import { text } from '../text';
import { addOlder } from './addOlder';
import { globeView } from './view';

const words = text.firstPhotos;
/** How far down, or how fast, the user pulls the sheet to close it. */
const PULL = { far: 60, fast: 0.6 };

const styles = StyleSheet.create({ half: { flex: 1 } });

export type Offer = { range: Range; period: 'summer' | 'year' };

/** What the globe says after the first launch: first the rule, then the offer from the last onboarding step. */
export function useFirstPhotos(): { rule: boolean; offer: Offer | null } {
  const { firstPhotos, answers: { older }, examplePhotos, testDots, testMemories } = useSettings();
  const { access, checked, placing, version } = photoStatus.use();
  const { dots, periods, version: shown } = useLibrary();
  if (firstPhotos === 'done' || examplePhotos || testDots || testMemories || !access || access === 'none') return { rule: false, offer: null };

  // The first scan has not ended, or the library does not show it yet.
  const starting = placing || (!periods.length && (!checked || shown !== version));
  const range = older === 'summer' ? lastSummer() : older === 'year' ? lastYear() : null;
  const offered = range && access === 'all' && checked && !placing && withoutParts(range, periods).length > 0;
  return {
    // Without any place on the globe, another message explains that.
    rule: firstPhotos === 'rule' && (dots.length > 0 || starting),
    offer: offered ? { range, period: older as Offer['period'] } : null,
  };
}

/** The rule is read. The offer comes next, if there is one. */
export const closeRule = () => saveSettings({ firstPhotos: 'offer' });

export async function addOffered({ range }: Offer) {
  if (await addOlder(range)) globeView.set({ goTo: range });
}

export function RuleSheet() {
  const down = useRef(new Animated.Value(0)).current;
  const pull = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > 6 && dy > Math.abs(dx),
      onPanResponderMove: (_, { dy }) => down.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > PULL.far || vy > PULL.fast) closeRule();
        else Animated.spring(down, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => down.setValue(0),
    }),
  ).current;
  return (
    <Animated.View {...pull.panHandlers} style={{ transform: [{ translateY: down }] }}>
      <FloatingSheet atEdge icon="lock" title={words.rule.title} body={words.rule.body} onClose={closeRule} />
    </Animated.View>
  );
}

export function OfferSheet({ offer }: { offer: Offer }) {
  const done = () => saveSettings({ firstPhotos: 'done' });
  const { range, period } = offer;
  // "This summer" can be last year's, so say which months it means.
  const months = period === 'summer' ? `${formatMonths(range.from, range.until - 1)}. ` : '';
  return (
    <FloatingSheet title={words.offer.title[period]} body={months + words.offer.body}>
      <SideBySide>
        <Button kind="quiet" title={text.notNow} onPress={done} style={styles.half} />
        <Button title={words.offer.add} onPress={() => { done(); addOffered(offer); }} style={styles.half} />
      </SideBySide>
    </FloatingSheet>
  );
}
