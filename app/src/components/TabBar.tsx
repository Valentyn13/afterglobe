import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
export const useTabBarSpace = () => useBottom() + HEIGHT + 20;

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const bottom = useBottom();
  const library = useLibrary();
  // The first message on the globe takes the place of the bar.
  if (useFirstPhotos().rule && state.index === 0) return null;
  return (
    <>
      <BottomShade over={HEIGHT / 2} />
      <View accessibilityRole="tablist" style={[styles.bar, { bottom }]}>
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
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: margin.screen,
    right: margin.screen,
    height: HEIGHT,
    padding: 3,
    gap: 1.67,
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: colors.glassEdge,
    backgroundColor: colors.tabBar,
    flexDirection: 'row',
  },
  tab: { flex: 1, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', gap: 3 },
  selected: { backgroundColor: colors.selectedTab },
  count: { left: 16.5, top: -4, alignItems: 'flex-start' },
});
