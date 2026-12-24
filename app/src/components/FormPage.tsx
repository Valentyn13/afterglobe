import { useNavigation, useNavigationState, useRoute } from '@react-navigation/native';
import { useEffect, useRef, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { text } from '../text';
import { colors, margin, TOUCH } from '../theme/theme';
import { Fade } from './Fade';
import { RoundButton } from './RoundButton';
import { TOP } from './Screen';
import { Txt } from './Txt';
import { useKeyboard } from './useKeyboard';
import { useRoom, WIDEST } from './useRoom';

/** The top of the Earth in the design, on a screen of 393 x 852. */
const EARTH = { top: -60, ratio: 852 / 393 };

/** A screen to type in, with the top of the Earth behind its title. Everything stays above the keyboard. */
export function FormPage({ title, body, children, end }: { title: string; body: string; children: ReactNode; /** At the end of the screen. It makes room for the keyboard. */ end?: ReactNode }) {
  const { insets, width, height, padding, sideways } = useRoom(margin.firstLaunch);
  const { goBack } = useNavigation();
  const { key } = useRoute();
  // After logging out this becomes the first screen. canGoBack would still see the globe behind it.
  const isFirst = useNavigationState(state => state.routes[0].key === key);
  const keyboard = useKeyboard();
  const scroll = useRef<ScrollViewInstance>(null);
  // On its side, the phone has room for the keyboard and one line to type in, and for nothing else.
  const typing = sideways && keyboard > 0;
  const room = { paddingTop: sideways ? 0 : Math.max(16, Math.min(68, height * 0.08)), paddingBottom: keyboard ? 16 : insets.bottom + 20 };
  // On a small phone the button can be behind the keyboard.
  useEffect(() => {
    if (keyboard) scroll.current?.scrollToEnd();
  }, [keyboard]);
  return (
    <View style={[styles.screen, { paddingBottom: keyboard }]}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={StyleSheet.absoluteFill}>
        <Image source={require('../../assets/photos/globe-phone.jpg')} style={[styles.earth, { width, height: width * EARTH.ratio, top: (EARTH.top * width) / 393 }]} />
        <Fade stops={sideways ? [[0, 0.5], [0.6, 1], [1, 1]] : [[0, 0], [0.19, 0.95], [0.24, 1], [1, 1]]} style={styles.shade} />
      </View>
      <ScrollView
        ref={scroll}
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
        // On its side, the back button stands at the left of the title.
        style={{ marginTop: sideways ? insets.top + TOP : insets.top + TOP + TOUCH }}
        contentContainerStyle={[styles.content, padding, room]}>
        <View style={styles.form}>
          {!typing && (
            <View>
              {/* Larger than this, "account" does not fit on a line of a small phone. */}
              <Txt accessibilityRole="header" kind="largeTitle" maxFontSizeMultiplier={1.8}>{title}</Txt>
              <Txt color="textSecondary" style={styles.body}>{body}</Txt>
            </View>
          )}
          {children}
        </View>
        {!keyboard && end}
      </ScrollView>
      {!isFirst && !typing && (
        <View style={[styles.back, { top: insets.top + TOP, left: padding.paddingLeft - margin.firstLaunch + margin.screen }]}>
          <RoundButton glass icon="back" label={text.back} onPress={goBack} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  earth: { position: 'absolute', left: 0 },
  shade: { top: 0, bottom: 0 },
  content: { flexGrow: 1, justifyContent: 'space-between', gap: 20 },
  form: { width: '100%', maxWidth: WIDEST, alignSelf: 'center' },
  body: { marginTop: 8 },
  back: { position: 'absolute' },
});
