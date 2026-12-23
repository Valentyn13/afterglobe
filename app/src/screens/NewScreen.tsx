import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState } from '../components/Messages';
import { PhotoTile } from '../components/PhotoTile';
import { Press } from '../components/Press';
import { TabScreen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { useLibrary, type NewGroup } from '../data/library';
import { text } from '../text';
import { colors, radius } from '../theme/theme';

export function NewScreen() {
  const { navigate } = useNavigation();
  const { newCount, newGroups, unplaced } = useLibrary();
  return (
    <TabScreen title={text.new.title} subtitle={newCount ? text.new.subtitle(newCount) : undefined}>
      {newGroups.map((group, i) => (
        <View key={group.id} style={styles.group}>
          <View style={styles.heading}>
            <View style={styles.grow}>
              <Txt accessibilityRole="header" kind="title">{group.place}</Txt>
              <Txt kind="footnote" color="textSecondary">{group.when}</Txt>
            </View>
            <Button small title={text.choose} accessibilityLabel={text.new.chooseIn(group.place)} onPress={() => navigate('ChoosePhotos', { group: group.id })} />
          </View>
          <GroupPhotos group={group} big={i === 0} />
        </View>
      ))}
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

/** One large photo and two small ones, or three small ones. The last one says how many more there are. */
function GroupPhotos({ group, big }: { group: NewGroup; big: boolean }) {
  const { navigate } = useNavigation();
  const [first, ...rest] = group.photos.slice(0, 3).map((photo, i) => (
    <PhotoTile
      key={i}
      photo={photo}
      large={big && i === 0}
      label={`${text.photo}, ${group.place}`}
      more={i === 2 && group.count > 3 ? group.count - 3 : undefined}
      onPress={() => navigate('ChoosePhotos', { group: group.id })}
      style={big && i === 0 ? styles.big : big ? styles.fill : styles.grow}
    />
  ));
  return <View style={styles.photos}>{first}{big ? <View style={styles.column}>{rest}</View> : rest}{!big && rest.length < 2 && <View style={{ flex: 2 - rest.length }} />}</View>;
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
