import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { text } from '../text';
import { colors, margin, TOUCH } from '../theme/theme';
import { RoundButton } from './RoundButton';
import { useTabBarSpace } from './TabBar';
import { Txt } from './Txt';

/** The space between the top of the content and the status bar. */
export const TOP = 7;

/** A tab with a large title. */
export function TabScreen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const bottom = useTabBarSpace();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.tab, { paddingTop: insets.top + TOP, paddingBottom: bottom }]}>
      <TabTitle title={title} subtitle={subtitle} />
      {children}
    </ScrollView>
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

type HeaderProps = { title: string; onBack: () => void; /** The button leaves a mode, not the screen. "close" when there is nothing left to cancel. */ cancel?: boolean | 'close'; end?: ReactNode };

/** A back button, a small title in the middle, and room for one more button. */
export function Header({ title, onBack, cancel, end }: HeaderProps) {
  const insets = useSafeAreaInsets();
  // With large text, a button that fits matters more than a title that is exactly in the middle.
  const side = [styles.headerSide, useWindowDimensions().fontScale > 1.2 && styles.headerFits];
  return (
    <View style={[styles.header, { marginTop: insets.top + TOP }]}>
      <View style={side}>
        <RoundButton icon={cancel ? 'close' : 'back'} label={cancel === 'close' ? text.close : cancel ? text.cancel : text.back} onPress={onBack} />
      </View>
      <Txt accessibilityRole="header" kind="headline" maxFontSizeMultiplier={1.6} numberOfLines={1} style={styles.headerTitle}>{title}</Txt>
      <View style={[side, styles.headerEnd]}>{end}</View>
    </View>
  );
}

/** A screen with a back button and a small title in the middle. */
export function PushedScreen({ title, onBack, children, overTabBar, footer }: PushedProps) {
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const end = { paddingBottom: overTabBar ? tabBar : insets.bottom + 20 };
  return (
    <View style={styles.screen}>
      <Header title={title} onBack={onBack} />
      <ScrollView contentContainerStyle={[styles.pushed, !footer && end]}>{children}</ScrollView>
      {footer && <View style={[styles.footer, end]}>{footer}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  tab: { flexGrow: 1, paddingHorizontal: margin.screen },
  subtitle: { marginTop: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: margin.screen, minHeight: TOUCH },
  headerTitle: { flexShrink: 1, textAlign: 'center' },
  // The same on both sides, so the title is in the middle.
  headerSide: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: TOUCH, alignItems: 'flex-start' },
  headerFits: { flexBasis: 'auto', flexShrink: 0 },
  headerEnd: { alignItems: 'flex-end' },
  pushed: { flexGrow: 1, paddingHorizontal: margin.screen, paddingVertical: 20, gap: 22 },
  footer: { paddingHorizontal: margin.screen, paddingTop: 12, gap: 10 },
});
