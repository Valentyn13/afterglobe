import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLibrary } from '../data/library';
import { useFirstPhotos } from '../globe/FirstPhotos';
import type { TabParams } from '../navigation/routes';
import { text } from '../text';
import { colors, margin, radius } from '../theme/theme';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Count } from './RoundButton';
import { BottomShade } from './Screen';
import { Txt } from './Txt';
import { useRoom } from './useRoom';

const HEIGHT = 62;
const ICONS: Record<keyof TabParams, IconName> = { Globe: 'globe', New: 'new', Memories: 'images', ProfileTab: 'user' };

/** Taller than this, there are buttons at the end of the screen and not only a line. */
const LINE = 36;
/** The design puts the bar partly over the iPhone's home line. It must not cover the three buttons of an Android phone. */
function useBottom() {
  const { bottom } = useSafeAreaInsets();
  return bottom > LINE ? bottom + 6 : Math.max(bottom - 8, 16);
}

/** How much room to leave at the end of a tab, so the bar does not cover anything. */
export function useTabBarSpace() {
  const bottom = useBottom();
  const { insets, sideways } = useRoom();
  return sideways ? Math.max(insets.bottom, 12) + 10 : bottom + HEIGHT + 20;
}

/** On a phone on its side the bar stands at the left. At the bottom it would take a quarter of the screen. */
const WIDTH = 68;
const TAB = 58;
/** Next to the camera of the phone, or a little away from the edge. */
const leftOf = (inset: number) => Math.max(inset, 12);

/** The sides of the phone without the tab bar, for a screen inside a tab. */
export const PhoneInsets = createContext({ top: 0, left: 0, right: 0, bottom: 0 });

/** For the screen inside a tab. The bar counts as a part of the left side of the phone, so everything there stays next to it. */
export function BesideTabBar({ children }: { children: ReactNode }) {
  const { insets, sideways } = useRoom();
  const beside = useMemo(() => (sideways ? { ...insets, left: leftOf(insets.left) + WIDTH } : insets), [insets, sideways]);
  return (
    <PhoneInsets.Provider value={insets}>
      <SafeAreaInsetsContext.Provider value={beside}>{children}</SafeAreaInsetsContext.Provider>
    </PhoneInsets.Provider>
  );
}

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const bottom = useBottom();
  const { insets, sideways } = useRoom();
  const library = useLibrary();
  // The first message on the globe takes the place of the bar.
  if (useFirstPhotos().rule && state.index === 0) return null;
  return (
    <>
      {!sideways && <BottomShade over={HEIGHT / 2} />}
      <View pointerEvents="box-none" style={sideways ? [styles.side, { left: leftOf(insets.left), top: insets.top, bottom: insets.bottom }] : [styles.end, { bottom }]}>
        <View accessibilityRole="tablist" style={[styles.bar, sideways ? styles.standing : styles.lying]}>
          {state.routes.map((route, i) => {
            const id = route.name as keyof TabParams;
            const selected = i === state.index;
            const color = selected ? 'textPrimary' : 'textSecondary';
            const count = id === 'New' ? library.newCount : 0;
            const press = () => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!selected && !event.defaultPrevented) navigation.navigate(route.name, route.params);
            };
            return (
              <Press
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={count ? `${text.tabs[id]}, ${text.newItems(count)}` : text.tabs[id]}
                onPress={press}
                style={[styles.tab, selected && styles.selected]}>
                <View>
                  <Icon name={ICONS[id]} size={22} color={color} />
                  {count > 0 && <Count value={count} style={styles.count} />}
                </View>
                <Txt kind="small" color={color} maxFontSizeMultiplier={1.3} numberOfLines={1}>{text.tabs[id]}</Txt>
              </Press>
            );
          })}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  end: { position: 'absolute', left: margin.screen, right: margin.screen },
  side: { position: 'absolute', justifyContent: 'center' },
  bar: {
    padding: 3,
    gap: 1.67,
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: colors.glassEdge,
    backgroundColor: colors.tabBar,
  },
  lying: { height: HEIGHT, flexDirection: 'row' },
  standing: { width: WIDTH, height: 4 * TAB, flexShrink: 1 },
  tab: { flex: 1, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', gap: 3 },
  selected: { backgroundColor: colors.selectedTab },
  count: { left: 16.5, top: -4, alignItems: 'flex-start' },
});
