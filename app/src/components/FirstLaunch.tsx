import { useNavigation } from '@react-navigation/native';
import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { text } from '../text';
import { colors, margin, TOUCH } from '../theme/theme';
import { Button, type ButtonProps } from './Button';
import { Fade } from './Fade';
import { Press } from './Press';
import { RoundButton } from './RoundButton';
import { TOP } from './Screen';
import { Txt } from './Txt';
import { usePictureRoom } from './usePictureRoom';
import { useRoom } from './useRoom';

/** Behind everything, or at the left on a phone on its side. */
function Picture({ children }: { children: ReactNode }) {
  const { width, sideways } = usePictureRoom();
  return (
    <View pointerEvents="none" style={[styles.pictureRoom, { width }]}>
      {children}
      {sideways && <Fade across stops={[[0, 0], [1, 1]]} style={styles.pictureEnd} />}
    </View>
  );
}

type PictureProps = { picture: ReactNode; header?: ReactNode; /** Just above the title, or on the picture on a phone on its side. */ above?: ReactNode; title: string; body: string; button: string; onPress: () => void; /** A quieter button below the first one. */ second?: { title: string; onPress: () => void }; /** Between the text and the button. */ gap?: number; /** The picture brings its own shade behind the text. */ shaded?: boolean };

/** A picture over the whole screen, with a title, a text and a button at the bottom. On a phone on its side they are next to each other. */
export function PicturePage({ picture, header, above, title, body, button, onPress, second, gap = 44, shaded }: PictureProps) {
  const { insets, height, padding } = useRoom(margin.firstLaunch);
  const { width, sideways } = usePictureRoom();
  const top = insets.top + TOP + TOUCH;
  const words = (
    <>
      <Txt accessibilityRole="header" kind="largeTitle">{title}</Txt>
      <Txt color="textSecondary" style={styles.body}>{body}</Txt>
    </>
  );
  return (
    <View style={styles.screen}>
      <Picture>{picture}</Picture>
      {/* It is about the picture, and the words need the room. */}
      {sideways && above && <View pointerEvents="none" style={[styles.onPicture, { left: insets.left + margin.screen, maxWidth: width - insets.left - 2 * margin.screen, bottom: insets.bottom + 8 }]}>{above}</View>}
      {sideways ? (
        // Long words scroll, and the button is always visible.
        <View style={[styles.beside, { marginTop: top, marginLeft: width, paddingRight: padding.paddingRight, paddingBottom: insets.bottom + 20 }]}>
          <ScrollView alwaysBounceVertical={false} style={styles.shrink}>{words}</ScrollView>
          <Button title={button} onPress={onPress} style={{ marginTop: Math.min(gap, height < 380 ? 16 : 28) }} />
          {second && <Button kind="quiet" {...second} style={styles.second} />}
        </View>
      ) : (
        <ScrollView alwaysBounceVertical={false} style={{ marginTop: top }} contentContainerStyle={[styles.picture, padding, { paddingBottom: insets.bottom + 20 }]}>
          <View>
            {!shaded && <Fade stops={[[0, 0], [0.22, 0.94], [0.5, 1], [1, 1]]} style={styles.fade} />}
            {above}
            {words}
            <Button title={button} onPress={onPress} style={{ marginTop: gap }} />
            {second && <Button kind="quiet" {...second} style={styles.second} />}
          </View>
        </ScrollView>
      )}
      {header}
    </View>
  );
}

type QuestionProps = {
  picture?: ReactNode;
  /** Moves the title down, below a picture. The design leaves 546 for the rest of the screen. */
  belowPicture?: boolean;
  header: ReactNode;
  title: string;
  body: string;
  button: Omit<ButtonProps, 'style'>;
  children: ReactNode;
};

/** A title and answers from the top, and a button that is always visible at the bottom. On a phone on its side the answers are at the right. */
export function QuestionPage({ picture, belowPicture, header, title, body, button, children }: QuestionProps) {
  const { insets, height, padding } = useRoom(margin.firstLaunch);
  const { width, sideways } = usePictureRoom();
  // Below the back button, so large text that scrolls does not go under it.
  const top = insets.top + TOP + TOUCH;
  const scroll = useRef<ScrollViewInstance>(null);
  const long = useRef(0);
  // An answer can add a reply at the end. On a small phone it would be out of sight.
  const showReply = (_: number, size: number) => {
    if (long.current && size > long.current) scroll.current?.scrollToEnd();
    long.current = size;
  };
  // Turning the phone also changes how long the answers are, but that is not a reply.
  useEffect(() => { long.current = 0; }, [sideways]);
  const words = (
    <>
      <Txt accessibilityRole="header" kind="largeTitle">{title}</Txt>
      <Txt color="textSecondary" style={styles.body}>{body}</Txt>
    </>
  );
  const footer = (
    <View style={[styles.footer, !sideways && padding, { paddingBottom: insets.bottom + 20 }]}>
      <Button {...button} />
    </View>
  );
  return (
    <View style={styles.screen}>
      {picture && <Picture>{picture}</Picture>}
      {sideways ? (
        <View style={[styles.halves, { marginTop: top, paddingLeft: padding.paddingLeft }]}>
          <View style={{ width: width - padding.paddingLeft }}>
            <ScrollView alwaysBounceVertical={false} style={styles.grow} contentContainerStyle={[styles.question, belowPicture && styles.low]}>{words}</ScrollView>
            {footer}
          </View>
          <ScrollView ref={scroll} alwaysBounceVertical={false} onContentSizeChange={showReply} style={styles.grow} contentContainerStyle={[styles.question, styles.answers, { paddingRight: padding.paddingRight, paddingBottom: insets.bottom + 20 }]}>{children}</ScrollView>
        </View>
      ) : (
        <>
          <ScrollView
            ref={scroll}
            alwaysBounceVertical={false}
            onContentSizeChange={showReply}
            style={[styles.grow, { marginTop: top }]}
            contentContainerStyle={[styles.question, padding, belowPicture && { paddingTop: Math.max(20, height - 546 - top) }]}>
            {words}
            {children}
          </ScrollView>
          {footer}
        </>
      )}
      {header}
    </View>
  );
}

/** Back, how far along, and Skip. */
export function OnboardingHeader({ step, of, onSkip }: { step: number; of: number; onSkip: () => void }) {
  const { insets, sides } = useRoom();
  const { goBack } = useNavigation();
  return (
    <View style={[styles.header, sides, { top: insets.top + TOP }]}>
      <RoundButton glass icon="back" label={text.back} onPress={goBack} />
      <View accessible accessibilityRole="progressbar" accessibilityLabel={text.onboarding.progress(step, of)} style={styles.track}>
        <View style={[styles.done, { width: `${(step / of) * 100}%` }]} />
      </View>
      <Press onPress={onSkip} style={styles.skip}>
        <Txt kind="subheadStrong" maxFontSizeMultiplier={1.4}>{text.skip}</Txt>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  grow: { flex: 1 },
  pictureRoom: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' },
  pictureEnd: { top: 0, bottom: 0, left: '55%' },
  picture: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: 20 },
  // The words stand next to the picture, so the side of the phone is not at their left.
  beside: { flex: 1, justifyContent: 'center', paddingLeft: margin.firstLaunch },
  onPicture: { position: 'absolute' },
  shrink: { flexGrow: 0, flexShrink: 1 },
  halves: { flex: 1, flexDirection: 'row' },
  low: { justifyContent: 'flex-end' },
  answers: { justifyContent: 'center', paddingLeft: margin.firstLaunch, paddingTop: 0 },
  // Starts above the title and goes past the end of the screen.
  fade: { top: -52, bottom: -120, left: -margin.firstLaunch, right: -margin.firstLaunch },
  body: { marginTop: 8 },
  second: { marginTop: 12 },
  question: { flexGrow: 1, paddingTop: 20, paddingBottom: 16 },
  footer: { paddingTop: 8 },
  header: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 16 },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.track },
  done: { height: 4, borderRadius: 2, backgroundColor: colors.white },
  skip: { minWidth: 53, minHeight: TOUCH, alignItems: 'flex-end', justifyContent: 'center' },
});
