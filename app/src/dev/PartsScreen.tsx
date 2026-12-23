import { useNavigation } from '@react-navigation/native';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AnswerPhoto, AnswerRow } from '../components/Answer';
import { Button } from '../components/Button';
import { Card, Group, LimitBar, Row, SwitchRow } from '../components/Group';
import { EmptyState, Notice } from '../components/Messages';
import { PhotoTile } from '../components/PhotoTile';
import { Pill } from '../components/Pill';
import { RoundButton } from '../components/RoundButton';
import { PushedScreen } from '../components/Screen';
import { Segments } from '../components/Segments';
import { FloatingSheet, SideBySide } from '../components/Sheet';
import { Txt } from '../components/Txt';
import { text } from '../text';
import { PHOTOS } from './example';

const nothing = () => {};

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View style={styles.part}>
      <Txt kind="footnoteStrong" color="textSecondary">{name}</Txt>
      {children}
    </View>
  );
}

/** Development only. Every shared part in every state, to compare with the designs. */
export function PartsScreen() {
  const { goBack } = useNavigation();
  const [on, setOn] = useState(true);
  const [by, setBy] = useState<'a' | 'b' | 'c'>('a');
  return (
    <PushedScreen title="All shared parts" onBack={goBack}>
      <Part name="Buttons">
        <Button title="White" onPress={nothing} />
        <Button kind="quiet" title="Quiet" onPress={nothing} />
        <Button kind="kept" title="Keep this one" onPress={nothing} />
        <Button kind="text" title="Text only" onPress={nothing} />
        <Button kind="quiet" danger title="Danger" onPress={nothing} />
        <Button disabled title="Turned off" onPress={nothing} />
        <View style={styles.row}>
          <Button small title="Choose" onPress={nothing} />
          <RoundButton icon="back" label="Back" onPress={nothing} />
          <RoundButton glass icon="back" label="Back" onPress={nothing} />
          <RoundButton glass icon="unplaced" label="Unplaced, 6" count={6} onPress={nothing} />
          <RoundButton glass icon="unplaced" label="Unplaced, 1200" count={1200} onPress={nothing} />
        </View>
      </Part>
      <Part name="Pills and segments">
        <View style={styles.row}>
          <Pill icon="eye" title="Phone photos" onPress={nothing} />
          <Pill icon="plus" title="Older" onPress={nothing} />
        </View>
        <Segments options={[{ id: 'a', title: 'Year' }, { id: 'b', title: 'Month' }, { id: 'c', title: 'Dates' }]} selected={by} onSelect={setBy} />
      </Part>
      <Part name="Answers">
        <AnswerRow title="My family" selected onPress={nothing} />
        <AnswerRow title="My partner" selected={false} onPress={nothing} />
        <View style={[styles.row, styles.answers]}>
          <AnswerPhoto title="A big view" photo={PHOTOS.rome} selected onPress={nothing} />
          <AnswerPhoto title="An old street" photo={PHOTOS.street} selected={false} onPress={nothing} />
        </View>
      </Part>
      <Part name="Photos: normal, selected, kept, video, preview only, more">
        <View style={styles.row}>
          <PhotoTile photo={PHOTOS.tower} label="Photo" onPress={nothing} style={styles.grow} />
          <PhotoTile photo={PHOTOS.colosseum} label="Photo" state="selected" onPress={nothing} style={styles.grow} />
          <PhotoTile photo={PHOTOS.sunset} label="Photo" state="kept" onPress={nothing} style={styles.grow} />
        </View>
        <View style={styles.row}>
          <PhotoTile photo={PHOTOS.bridge} label="Bridge" seconds={24} state="kept" onPress={nothing} style={styles.grow} />
          <PhotoTile photo={PHOTOS.tram} label="Photo" state="kept" previewOnly onPress={nothing} style={styles.grow} />
          <PhotoTile photo={PHOTOS.street} label="Photo" more={11} onPress={nothing} style={styles.grow} />
        </View>
      </Part>
      <Part name="Sheet over the globe">
        <FloatingSheet icon="unplaced" title="No places yet" body="Your 6 recent photos have no location, so we can’t put them on the globe. Add older photos, or place these 6 yourself.">
          <Button title="Add older photos" onPress={nothing} />
          <Button kind="quiet" title="Place 6 photos" onPress={nothing} />
        </FloatingSheet>
        <FloatingSheet title="Add your photos from last year?" body="They stay on your phone.">
          <SideBySide>
            <Button kind="quiet" title={text.notNow} onPress={nothing} style={styles.grow} />
            <Button title="Add photos" onPress={nothing} style={styles.grow} />
          </SideBySide>
        </FloatingSheet>
      </Part>
      <Part name="Messages">
        <Notice icon="noInternet" {...text.noInternet} />
        <Notice kind="error" title="This photo could not be kept" body="Your phone has no free space." action={{ title: 'Try again', onPress: nothing }} />
        <EmptyState icon="images" title={text.memories.empty.title} body={text.memories.empty.body} />
      </Part>
      <Part name="Settings">
        <Card style={styles.card}>
          <LimitBar title="Photos" value="22 of 500" used={22} limit={500} />
        </Card>
        <Group heading="Globe" note="A note below the group, which can be longer than one line of text.">
          <SwitchRow title="Show phone photos" on={on} onChange={setOn} />
          <Row title="Photo access" value="All photos" onPress={nothing} />
          <Row title="Version" value="1.0" />
          <Row title="Remove" danger onPress={nothing} />
        </Group>
      </Part>
    </PushedScreen>
  );
}

const styles = StyleSheet.create({
  part: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  answers: { height: 212, alignItems: 'stretch' },
  grow: { flex: 1 },
  card: { padding: 16 },
});
