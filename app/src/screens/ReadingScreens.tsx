import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, type ReactNode } from 'react';
import { FlatList, Linking, Platform, StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Group, Row } from '../components/Group';
import { Header, PushedScreen, useHeaderSpace } from '../components/Screen';
import { useTabBarSpace } from '../components/TabBar';
import { Txt } from '../components/Txt';
import { useRoom } from '../components/useRoom';
import type { ProfileParams } from '../navigation/routes';
import { text, type Part } from '../text';
import { colors, radius } from '../theme/theme';

type Props<Name extends keyof ProfileParams> = NativeStackScreenProps<ProfileParams, Name>;

/** `text` is the place of its license in `texts`. Without one, `url` leads to it. Mapbox on Android has both. `on` is for a part that only one system has. */
type Package = { name: string; license: string; text?: number; url?: string; on?: 'ios' | 'android' };
/** Read only when somebody opens it, because it is large. Made by scripts/make-licenses.mjs. */
const readLicenses = () => {
  const { packages, texts } = require('../data/licenses.json') as { packages: Package[]; texts: string[] };
  return { packages: packages.filter(({ on }) => !on || on === Platform.OS), texts };
};

export function HelpScreen({ navigation }: Props<'Help'>) {
  return <Reading {...text.help} onBack={navigation.goBack} />;
}

export function PrivacyScreen({ navigation }: Props<'Privacy'>) {
  return <Reading {...text.privacy} onBack={navigation.goBack} />;
}

export function CreditsScreen({ navigation }: Props<'Credits'>) {
  return (
    <Reading title={text.credits.title} parts={text.credits.parts} onBack={navigation.goBack}>
      <Group>
        <Row title={text.credits.software} onPress={() => navigation.navigate('Licenses')} />
      </Group>
    </Reading>
  );
}

/** Short headings, each with a text. */
function Reading({ title, parts, onBack, children }: { title: string; parts: Part[]; onBack: () => void; children?: ReactNode }) {
  return (
    <PushedScreen overTabBar title={title} onBack={onBack}>
      {parts.map(part => (
        <View key={part.title} style={styles.part}>
          <Txt accessibilityRole="header" kind="headline">{part.title}</Txt>
          {(Array.isArray(part.body) ? part.body : part.body[Platform.OS === 'ios' ? 'ios' : 'android']).map(paragraph => <Txt key={paragraph} color="textSecondary">{paragraph}</Txt>)}
        </View>
      ))}
      {children}
    </PushedScreen>
  );
}

export function LicensesScreen({ navigation }: Props<'Licenses'>) {
  const bottom = useTabBarSpace();
  const top = useHeaderSpace();
  const { padding } = useRoom();
  const { packages } = readLicenses();
  return (
    <View style={styles.screen}>
      <FlatList
        data={packages}
        keyExtractor={({ name, on }) => name + on}
        renderItem={({ item, index }) => (
          <View style={[styles.line, index === 0 && styles.first, index === packages.length - 1 && styles.last]}>
            <Row title={item.name} value={item.license.replace(/ License$/, '')} onPress={() => navigation.navigate('License', { index })} />
          </View>
        )}
        ListHeaderComponent={<Txt color="textSecondary" style={styles.note}>{text.credits.softwareNote}</Txt>}
        contentContainerStyle={[padding, { paddingTop: top, paddingBottom: bottom }]}
      />
      <Header over title={text.credits.licenses} onBack={navigation.goBack} />
    </View>
  );
}

export function LicenseScreen({ navigation, route }: Props<'License'>) {
  const bottom = useTabBarSpace();
  const top = useHeaderSpace();
  const { padding } = useRoom();
  const { packages, texts } = readLicenses();
  const { name, license, text: id, url } = packages[route.params.index];
  // One text has 115,000 letters, so it is a list. The files end each line where a computer screen would, and have signs that only a computer needs.
  const paragraphs = useMemo(() => (id == null ? [] : texts[id].replace(/^#+ |^```.*$|^[-=]{3,}$/gm, '').split(/\n\s*\n/).map(paragraph => paragraph.trim().replace(/\s*\n\s*/g, ' ')).filter(Boolean)), [texts, id]);
  return (
    <View style={styles.screen}>
      <FlatList
        data={paragraphs}
        keyExtractor={(_, index) => String(index)}
        renderItem={({ item }) => <Txt kind="footnote" color="textSecondary" style={styles.paragraph}>{item}</Txt>}
        ListHeaderComponent={
          <View style={styles.note}>
            <Txt accessibilityRole="header" kind="title">{name}</Txt>
            <Txt color="textSecondary">{license}</Txt>
            {url && <Button kind="quiet" title={text.credits.readOnline} onPress={() => { Linking.openURL(url).catch(console.warn); }} style={styles.online} />}
          </View>
        }
        contentContainerStyle={[padding, { paddingTop: top, paddingBottom: bottom }]}
      />
      <Header over title={text.credits.license} onBack={navigation.goBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  part: { gap: 6 },
  note: { marginTop: 20, marginBottom: 14 },
  line: { backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.separator, overflow: 'hidden' },
  first: { borderTopWidth: 0, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  last: { borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card },
  paragraph: { marginBottom: 12 },
  online: { marginTop: 12 },
});
