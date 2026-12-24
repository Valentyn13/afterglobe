import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { text } from '../text';
import { colors, radius } from '../theme/theme';
import { Icon, type IconName } from './Icon';
import { RoundButton } from './RoundButton';
import { Txt } from './Txt';

type FloatingProps = { icon?: IconName; title: string; body: string; children?: ReactNode; /** Only for a message that the user does not need again. */ onClose?: () => void; /** Fills the end of the screen, in place of the tab bar. The user can pull it down. */ atEdge?: boolean };

/** A message over the globe, above the tab bar. The buttons are its children. */
export function FloatingSheet({ icon, title, body, children, onClose, atEdge }: FloatingProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.floating, atEdge && [styles.atEdge, { paddingBottom: insets.bottom + 16 }]]}>
      {atEdge && <View style={styles.handle} />}
      <View style={styles.floatingTitle}>
        {icon && <Icon name={icon} size={22} color="textSecondary" />}
        <Txt accessibilityRole="header" kind="title" style={styles.grow}>{title}</Txt>
        {onClose && <RoundButton icon="close" label={text.close} onPress={onClose} style={styles.floatingClose} />}
      </View>
      <Txt color="textSecondary">{body}</Txt>
      {children && <View style={styles.floatingButtons}>{children}</View>}
    </View>
  );
}

/** Two buttons next to each other in a sheet. Give each one `style={{ flex: 1 }}`. */
export function SideBySide({ children }: { children: ReactNode }) {
  return <View style={styles.sideBySide}>{children}</View>;
}

type BottomProps = { title: string; body?: string; onClose: () => void; children?: ReactNode; /** Stays visible when the rest scrolls. */ footer?: ReactNode };

/** Fills its own see-through screen: a dimmed background, and a sheet that slides up from the bottom. */
export function BottomSheet({ title, body, onClose, children, footer }: BottomProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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
    <View style={styles.screen}>
      <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={styles.dim} />
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.bottom,
          { maxHeight: height - insets.top - 16, paddingBottom: Math.max(insets.bottom - 8, 18) },
          { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] },
        ]}>
        <View style={styles.bottomHeader}>
          <Txt accessibilityRole="header" kind="title" style={styles.grow}>{title}</Txt>
          <RoundButton icon="close" label={text.close} onPress={onClose} />
        </View>
        <ScrollView alwaysBounceVertical={false} style={styles.scroll} contentContainerStyle={styles.bottomContent}>
          {body && <Txt color="textSecondary">{body}</Txt>}
          {children}
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  floating: { paddingHorizontal: 19, paddingTop: 15, paddingBottom: 19, borderRadius: radius.sheet, borderWidth: 1, borderColor: colors.glassEdge, backgroundColor: colors.surfaceOverGlobe },
  atEdge: { paddingTop: 7, borderRadius: radius.bottomSheet },
  handle: { alignSelf: 'center', width: 36, height: 5, marginBottom: 14, borderRadius: 3, backgroundColor: colors.track },
  floatingTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  // It must not make the title taller.
  floatingClose: { marginVertical: -9, marginRight: -7 },
  floatingButtons: { marginTop: 18, gap: 10 },
  sideBySide: { flexDirection: 'row', gap: 10 },
  screen: { flex: 1, justifyContent: 'flex-end' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.dim },
  bottom: { margin: 8, paddingTop: 16, borderRadius: radius.bottomSheet, backgroundColor: colors.surface },
  bottomHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 24, paddingRight: 16 },
  scroll: { flexGrow: 0 },
  bottomContent: { paddingHorizontal: 24, paddingTop: 7, gap: 14 },
  footer: { paddingHorizontal: 24, paddingTop: 16 },
});
