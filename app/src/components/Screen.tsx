import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { text } from '../text';
import { colors, margin, TOUCH } from '../theme/theme';
import { Fade } from './Fade';
import { RoundButton } from './RoundButton';
import { useTabBarSpace } from './TabBar';
import { Txt } from './Txt';
import { useRoom, WIDEST } from './useRoom';

/** The space between the top of the content and the status bar. */
export const TOP = 7;

/** Where the content of a screen starts when it runs behind its header. */
export function useHeaderSpace() {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  // A small button in the header grows with the text.
  return insets.top + TOP + Math.max(TOUCH, 22 * Math.min(fontScale, 1.6) + 16);
}

/** Keeps the clock readable while photos and texts pass behind it. */
export function TopShade() {
  return <Fade stops={[[0, 0.94], [0.6, 0.8], [1, 0]]} style={[styles.topShade, { height: useSafeAreaInsets().top + 18 }]} />;
}

/** The same for the phone's own buttons at the end of the screen. */
export function BottomShade({ over = 0 }: { /** What else stands there. */ over?: number }) {
  return <Fade stops={[[0, 0], [0.45, 0.7], [1, 0.94]]} style={[styles.bottomShade, { height: useSafeAreaInsets().bottom + 24 + over }]} />;
}

/** Buttons at the end of a screen. The content runs behind them, so the screen needs to know how much room they take. */
export function Footer({ children, bottom, onHeight }: { children: ReactNode; bottom: number; onHeight: (height: number) => void }) {
  const { padding } = useRoom();
  return (
    <View pointerEvents="box-none" onLayout={({ nativeEvent }) => onHeight(nativeEvent.layout.height)} style={[styles.footer, padding, { paddingBottom: bottom }]}>
      <Fade stops={[[0, 0], [0.22, 0.86], [1, 0.97]]} style={styles.behind} />
      <View pointerEvents="box-none" style={styles.footerContent}>{children}</View>
    </View>
  );
}

/** A tab with a large title. */
export function TabScreen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { insets, padding } = useRoom();
  const bottom = useTabBarSpace();
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.tab, padding, { paddingTop: insets.top + TOP, paddingBottom: bottom }]}>
        <TabTitle title={title} subtitle={subtitle} />
        {children}
      </ScrollView>
      <TopShade />
    </View>
  );
}

export function TabTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <>
      {/* It is large already. Larger than this, "Memories" does not fit on a line of a small phone. */}
      <Txt accessibilityRole="header" kind="largeTitle" maxFontSizeMultiplier={1.8}>{title}</Txt>
      {subtitle && <Txt kind="subhead" color="textSecondary" style={styles.subtitle}>{subtitle}</Txt>}
    </>
  );
}

type PushedProps = { title: string; onBack: () => void; children?: ReactNode; /** The screen is inside a tab, so the tab bar covers its end. */ overTabBar?: boolean; footer?: ReactNode };

type HeaderProps = { title: string; onBack: () => void; /** The button leaves a mode, not the screen. "close" when there is nothing left to cancel. */ cancel?: boolean | 'close'; end?: ReactNode; /** The content runs behind it. See useHeaderSpace. */ over?: boolean; /** Next to a map on a phone on its side: the title stands over the panel at the right, which is this wide. */ panel?: number };

/** A back button, a small title in the middle, and room for one more button. */
export function Header({ title, onBack, cancel, end, over, panel = 0 }: HeaderProps) {
  const space = useHeaderSpace();
  const { insets, padding } = useRoom();
  // With large text, a button that fits matters more than a title that is exactly in the middle.
  const side = [styles.headerSide, useWindowDimensions().fontScale > 1.2 && styles.headerFits];
  const button = <RoundButton icon={cancel ? 'close' : 'back'} label={cancel === 'close' ? text.close : cancel ? text.cancel : text.back} onPress={onBack} />;
  const name = <Txt accessibilityRole="header" kind="headline" maxFontSizeMultiplier={1.6} numberOfLines={1} style={styles.headerTitle}>{title}</Txt>;
  if (panel) {
    return (
      <View pointerEvents="box-none" style={[styles.over, styles.header, styles.apart, padding, { marginTop: insets.top + TOP }]}>
        {button}
        <View style={[styles.atPanel, { width: panel - padding.paddingRight - margin.screen }]}>{name}</View>
      </View>
    );
  }
  const bar = (
    <View pointerEvents="box-none" style={[styles.header, padding, { marginTop: insets.top + TOP }]}>
      <View style={side}>{button}</View>
      {name}
      <View style={[side, styles.headerEnd]}>{end}</View>
    </View>
  );
  if (!over) return bar;
  return (
    <View pointerEvents="box-none" style={styles.over}>
      <Fade stops={[[0, 0.96], [0.72, 0.86], [1, 0]]} style={[styles.topShade, { height: space + 22 }]} />
      {bar}
    </View>
  );
}

/** A screen with a back button and a small title in the middle. */
export function PushedScreen({ title, onBack, children, overTabBar, footer }: PushedProps) {
  const { insets, padding } = useRoom();
  const tabBar = useTabBarSpace();
  const top = useHeaderSpace();
  const [footerHeight, setFooterHeight] = useState(0);
  const bottom = overTabBar ? tabBar : insets.bottom + 20;
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.pushed, padding, { paddingTop: top + 20, paddingBottom: footer ? footerHeight : bottom }]}>{children}</ScrollView>
      {footer ? <Footer bottom={bottom} onHeight={setFooterHeight}>{footer}</Footer> : !overTabBar && <BottomShade />}
      <Header over title={title} onBack={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  tab: { flexGrow: 1 },
  subtitle: { marginTop: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH },
  apart: { justifyContent: 'space-between' },
  atPanel: { alignItems: 'flex-start' },
  headerTitle: { flexShrink: 1, textAlign: 'center' },
  // The same on both sides, so the title is in the middle.
  headerSide: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: TOUCH, alignItems: 'flex-start' },
  headerFits: { flexBasis: 'auto', flexShrink: 0 },
  headerEnd: { alignItems: 'flex-end' },
  over: { position: 'absolute', top: 0, left: 0, right: 0 },
  topShade: { top: 0 },
  bottomShade: { bottom: 0 },
  behind: { top: 0, bottom: 0 },
  pushed: { flexGrow: 1, gap: 22 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 28 },
  footerContent: { width: '100%', maxWidth: WIDEST, alignSelf: 'center', gap: 12 },
});
