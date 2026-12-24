import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { text } from '../text';
import { colors, radius } from '../theme/theme';
import { Icon, type IconName } from './Icon';
import { RoundButton } from './RoundButton';
import { Txt } from './Txt';
import { useRoom } from './useRoom';

type FloatingProps = { icon?: IconName; title: string; body: string; children?: ReactNode; /** Only for a message that the user does not need again. */ onClose?: () => void; /** Fills the end of the screen, in place of the tab bar. The user can pull it down. */ atEdge?: boolean };

/** A message over the globe, above the tab bar. The buttons are its children. It scrolls when the screen has no room for all of it. */
export function FloatingSheet({ icon, title, body, children, onClose, atEdge }: FloatingProps) {
  const { insets, sideways } = useRoom();
  const words = (
    <>
      <View style={styles.floatingTitle}>
        {icon && <Icon name={icon} size={22} color="textSecondary" />}
        <Txt accessibilityRole="header" kind="title" style={styles.grow}>{title}</Txt>
        {onClose && <RoundButton icon="close" label={text.close} onPress={onClose} style={styles.floatingClose} />}
      </View>
      <Txt color="textSecondary">{body}</Txt>
    </>
  );
  // The user pulls this one down, so it must not scroll.
  if (atEdge) {
    return (
      <View style={[styles.floating, styles.inside, styles.atEdge, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.handle} />
        {words}
      </View>
    );
  }
  return (
    <View style={styles.floating}>
      <ScrollView alwaysBounceVertical={false} style={styles.scroll} contentContainerStyle={[styles.inside, sideways && styles.floatingSideways]}>
        <View style={sideways && styles.grow}>{words}</View>
        {children && <View style={[styles.floatingButtons, sideways && styles.floatingButtonsSideways]}>{children}</View>}
      </ScrollView>
    </View>
  );
}

/** Two buttons next to each other in a sheet. Give each one `style={{ flex: 1 }}`. */
export function SideBySide({ children }: { children: ReactNode }) {
  return <View style={styles.sideBySide}>{children}</View>;
}

/** The widest a sheet gets, on a phone on its side. */
const SHEET = 560;

type BottomProps = { title: string; body?: string; onClose: () => void; children?: ReactNode; /** Stays visible when the rest scrolls. */ footer?: ReactNode };

/** How much of the screen the keyboard covers. The app goes behind it on both systems. */
function useKeyboard() {
  const { height } = useRoom();
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    // An iPhone says it before the keyboard moves, and Android only after that.
    const [show, hide] = Platform.OS === 'ios' ? (['keyboardWillShow', 'keyboardWillHide'] as const) : (['keyboardDidShow', 'keyboardDidHide'] as const);
    const listeners = [Keyboard.addListener(show, ({ endCoordinates }) => setTop(endCoordinates.screenY)), Keyboard.addListener(hide, () => setTop(null))];
    return () => listeners.forEach(listener => listener.remove());
  }, []);
  return top == null ? 0 : Math.max(0, height - top);
}

/** Fills its own see-through screen: a dimmed background, and a sheet that slides up from the bottom. */
export function BottomSheet({ title, body, onClose, children, footer }: BottomProps) {
  const { height, width, insets, sideways } = useRoom();
  const keyboard = useKeyboard();
  // On its side, the phone has room for the keyboard and one line to type in, and for nothing else.
  const typing = sideways && keyboard > 0;
  const end = typing ? 8 : keyboard ? 18 : Math.max(insets.bottom - 8, 18);
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active) return;
      if (reduced) slide.setValue(1);
      else Animated.spring(slide, { toValue: 1, useNativeDriver: true, damping: 26, stiffness: 260, mass: 0.9 }).start();
    });
    return () => { active = false; };
  }, [slide]);

  return (
    <View style={[styles.screen, { paddingBottom: keyboard }]}>
      <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={styles.dim} />
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.bottom,
          { width: Math.min(SHEET, width - insets.left - insets.right - 16), maxHeight: height - insets.top - 16 - keyboard, paddingBottom: end },
          { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] },
        ]}>
        <View style={styles.bottomHeader}>
          <Txt accessibilityRole="header" kind="title" style={styles.grow}>{title}</Txt>
          <RoundButton icon="close" label={text.close} onPress={onClose} />
        </View>
        <ScrollView alwaysBounceVertical={false} keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.bottomContent}>
          {body && !typing && <Txt color="textSecondary">{body}</Txt>}
          {children}
        </ScrollView>
        {footer && !typing && <View style={styles.footer}>{footer}</View>}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  floating: { flexShrink: 1, overflow: 'hidden', borderRadius: radius.sheet, borderWidth: 1, borderColor: colors.glassEdge, backgroundColor: colors.surfaceOverGlobe },
  inside: { paddingHorizontal: 19, paddingTop: 15, paddingBottom: 19 },
  // The words at the left and the buttons at the right, because the screen is low.
  floatingSideways: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingBottom: 15 },
  atEdge: { paddingTop: 7, borderRadius: radius.bottomSheet },
  handle: { alignSelf: 'center', width: 36, height: 5, marginBottom: 14, borderRadius: 3, backgroundColor: colors.track },
  floatingTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  // It must not make the title taller.
  floatingClose: { marginVertical: -9, marginRight: -7 },
  floatingButtons: { marginTop: 18, gap: 10 },
  floatingButtonsSideways: { marginTop: 0, width: '42%' },
  sideBySide: { flexDirection: 'row', gap: 10 },
  screen: { flex: 1, justifyContent: 'flex-end' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.dim },
  bottom: { alignSelf: 'center', marginVertical: 8, paddingTop: 16, borderRadius: radius.bottomSheet, backgroundColor: colors.surface },
  bottomHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 24, paddingRight: 16 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  bottomContent: { paddingHorizontal: 24, paddingTop: 7, gap: 14 },
  footer: { paddingHorizontal: 24, paddingTop: 16 },
});
