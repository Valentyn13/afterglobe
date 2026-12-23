import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Globe } from '../globe/Globe';
import { text } from '../text';
import { colors } from '../theme/theme';

export function GlobeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <Globe />
      <Text accessibilityRole="header" style={[styles.name, { top: insets.top + 12 }]}>
        {text.appName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  name: { position: 'absolute', left: 16, right: 16, color: colors.textPrimary, fontSize: 26, fontWeight: '700', letterSpacing: -0.39 },
});
