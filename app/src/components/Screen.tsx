import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
      <Txt accessibilityRole="header" kind="largeTitle">{title}</Txt>
      {subtitle && <Txt kind="subhead" color="textSecondary" style={styles.subtitle}>{subtitle}</Txt>}
      {children}
    </ScrollView>
  );
}

type PushedProps = { title: string; onBack: () => void; children?: ReactNode; /** The screen is inside a tab, so the tab bar covers its end. */ overTabBar?: boolean; footer?: ReactNode };

/** A screen with a back button and a small title in the middle. */
export function PushedScreen({ title, onBack, children, overTabBar, footer }: PushedProps) {
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const end = { paddingBottom: overTabBar ? tabBar : insets.bottom + 20 };
  return (
    <View style={styles.screen}>
      <View style={[styles.header, { marginTop: insets.top + TOP }]}>
        <RoundButton icon="back" label={text.back} onPress={onBack} />
        <Txt accessibilityRole="header" kind="headline" maxFontSizeMultiplier={1.6} numberOfLines={1} style={styles.headerTitle}>{title}</Txt>
        <View style={styles.headerEnd} />
      </View>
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
  headerTitle: { flex: 1, textAlign: 'center' },
  headerEnd: { width: TOUCH },
  pushed: { flexGrow: 1, paddingHorizontal: margin.screen, paddingVertical: 20, gap: 22 },
  footer: { paddingHorizontal: margin.screen, paddingTop: 12, gap: 10 },
});
