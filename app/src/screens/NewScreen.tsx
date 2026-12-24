import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState } from '../components/Messages';
import { describe } from '../components/PhotoGrid';
import { PhotoTile } from '../components/PhotoTile';
import { Press } from '../components/Press';
import { TabScreen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { useRoom } from '../components/useRoom';
import { pictureOf, useLibrary, type NewGroup } from '../data/library';
import { seenNew } from '../data/photos';
import { chooseFrom } from '../navigation/routes';
import { text } from '../text';
import { colors, radius } from '../theme/theme';

/** After a large import there can be hundreds of groups, too many pictures for one screen. */
const GROUPS = 20;

export function NewScreen() {
  const { sideways } = useRoom();
  const { navigate } = useNavigation();
  const { newCount, newGroups, unplaced: { length: unplaced }, version } = useLibrary();
  const focused = useIsFocused();
  const [shown, setShown] = useState(GROUPS);
  useEffect(() => {
    // It must not nag: what the user has seen here is gone at the next visit.
    if (focused && version > 0) seenNew().catch(error => console.warn(error));
  }, [focused, version]);
  return (
    <TabScreen title={text.new.title} subtitle={newCount ? text.new.subtitle(newCount) : undefined}>
      {newGroups.slice(0, shown).map((group, i) => (
        <View key={group.id} style={styles.group}>
          <View style={styles.heading}>
            <View style={styles.grow}>
              <Txt accessibilityRole="header" kind="title">{group.place}</Txt>
              <Txt kind="footnote" color="textSecondary">{group.when}</Txt>
            </View>
            <Button small title={text.choose} accessibilityLabel={text.new.chooseIn(group.place)} onPress={() => navigate('Place', chooseFrom(group))} />
          </View>
          <GroupPhotos group={group} big={i === 0 && !sideways} shown={sideways ? 5 : 3} />
        </View>
      ))}
      {newGroups.length > shown && <Button kind="quiet" title={text.new.showMore} onPress={() => setShown(shown + GROUPS)} style={styles.group} />}
      {!newCount && <EmptyState icon="new" {...text.new.empty} />}
      {unplaced > 0 && (
        <Press onPress={() => navigate('Unplaced')} style={styles.unplaced}>
          <Icon name="unplaced" size={22} color="textSecondary" />
          <View style={styles.grow}>
            <Txt kind="subheadStrong">{text.new.noLocation(unplaced)}</Txt>
            <Txt kind="footnote" color="textSecondary">{text.new.placeThem}</Txt>
          </View>
          <Icon name="forward" size={18} color="quietIcon" />
        </Press>
      )}
    </TabScreen>
  );
}

/** One large photo and two small ones, or a row of small ones. The last one also says how many more are behind it. */
function GroupPhotos({ group, big, shown }: { group: NewGroup; big: boolean; shown: number }) {
  const { navigate } = useNavigation();
  const more = group.items.length - shown;
  const [first, ...rest] = group.items.slice(0, shown).map((item, i) => (
    <PhotoTile
      key={item.id}
      photo={pictureOf(item)}
      seconds={item.video ? item.seconds : undefined}
      large={big && i === 0}
      label={describe(item)}
      more={i === shown - 1 && more > 0 ? more : undefined}
      onPress={() => (i === shown - 1 && more > 0 ? navigate('Place', chooseFrom(group)) : navigate('Viewer', { ids: group.items.map(({ id }) => id), id: item.id }))}
      style={big && i === 0 ? styles.big : big ? styles.fill : styles.grow}
    />
  ));
  return <View style={styles.photos}>{first}{big ? <View style={styles.column}>{rest}</View> : rest}{!big && rest.length < shown - 1 && <View style={{ flex: shown - 1 - rest.length }} />}</View>;
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  group: { marginTop: 25 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  photos: { flexDirection: 'row', gap: 4 },
  big: { flex: 240 },
  column: { flex: 118, gap: 4 },
  fill: { width: '100%' },
  unplaced: { minHeight: 64, marginTop: 24, paddingLeft: 16, paddingRight: 14, paddingVertical: 10, gap: 12, borderRadius: radius.card, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center' },
});
