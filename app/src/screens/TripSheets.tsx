import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { AnswerRow } from '../components/Answer';
import { Button } from '../components/Button';
import { Calendar } from '../components/Calendar';
import { Field } from '../components/Field';
import { Group, Row } from '../components/Group';
import { Notice } from '../components/Messages';
import { BottomSheet } from '../components/Sheet';
import { tripChosen } from '../components/tripChosen';
import { formatDay, nextDay } from '../data/dates';
import { useItems, useLibrary } from '../data/library';
import { deleteTrip, endTrip, formatTrip, saveTrip, setTrip, type Trip } from '../data/trips';
import { globeView } from '../globe/view';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';

const words = text.trips;
const capital = (day: string) => day[0].toUpperCase() + day.slice(1);
/** "24 December 2026", also today, because the name stays. */
const fullDay = (time: number) => {
  const date = new Date(time);
  return `${date.getDate()} ${text.dates.months[date.getMonth()]} ${date.getFullYear()}`;
};
type Props<Name extends keyof RootParams> = NativeStackScreenProps<RootParams, Name>;

/** Starts a trip, or changes one. With a last day it is a trip from the past. */
export function EditTripSheet({ navigation, route }: Props<'EditTrip'>) {
  const { id, pick } = route.params;
  const { trips } = useLibrary();
  const [before] = useState(() => trips.find(trip => trip.id === id));
  const say = words.change;
  const [name, setName] = useState(before?.name ?? '');
  /** Null means from the moment that the user starts it. */
  const [from, setFrom] = useState<number | null>(before?.from ?? null);
  const [until, setUntil] = useState<number | null>(before?.until ?? null);
  const [picking, setPicking] = useState<'from' | 'until' | null>(pick ?? null);
  const [problem, setProblem] = useState<{ title: string; body?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const other = !before && until == null ? trips.find(trip => trip.until == null) : undefined;

  const save = async () => {
    const start = from ?? Date.now();
    setSaving(true);
    setProblem(null);
    try {
      const { id: saved, clash } = await saveTrip({ id: before?.id, name: name.trim() || before?.name || words.unnamed(fullDay(start)), from: start, until });
      if (!clash) {
        // A trip that starts now shows its name on the globe. One with earlier days has photos to look at.
        return saved && !before && from != null ? navigation.replace('Trip', { id: saved }) : navigation.goBack();
      }
      setProblem(say.clash(clash.name, formatTrip(clash)));
    } catch (error) {
      console.warn('A trip could not be saved', error);
      setProblem({ title: say.failed, body: text.olderPhotos.result.failedBody });
    }
    setSaving(false);
  };
  const open = (which: 'from' | 'until') => {
    // The days need the room that the keyboard takes.
    Keyboard.dismiss();
    setPicking(picking === which ? null : which);
  };
  const day = (time: number) => capital(formatDay(time));
  const choose = ({ from: first, until: last }: { from: number; until: number }) => {
    setProblem(null);
    if (picking === 'from') {
      setFrom(first);
      if (until != null && until <= first) setUntil(Math.min(last, Date.now()));
    } else {
      // Today is not over yet, and photos from tonight are not from a trip that has ended.
      setUntil(Math.min(last, Date.now()));
      if (from == null || from >= last) setFrom(first);
    }
    setPicking(null);
  };
  const shown = from != null || until != null ? { from: from ?? Date.now(), until: until ?? nextDay(from ?? Date.now()) } : null;
  return (
    <BottomSheet
      title={before ? say.edit : say.new}
      body={before ? undefined : say.body}
      onClose={navigation.goBack}
      footer={<Button title={before ? say.save : other ? say.endAndStart : until == null ? say.start : say.add} disabled={saving} onPress={save} />}>
      <Field label={say.name} placeholder={before?.name ?? say.example} value={name} onChangeText={setName} maxLength={60} returnKeyType="done" />
      <Group>
        <Row title={say.first} value={from == null ? say.now : day(from)} onPress={() => open('from')} />
        <Row title={say.last} value={until == null ? say.notYet : day(until - 1)} onPress={() => open('until')} />
      </Group>
      {picking && (
        <View style={styles.days}>
          <Calendar key={picking} chosen={shown} start={(picking === 'from' ? from : until ?? from) ?? undefined} onTap={choose} />
          {picking === 'from' && !before && from != null && <Button small kind="text" title={say.startsNow} onPress={() => { setFrom(null); setUntil(null); setPicking(null); }} />}
          {picking === 'until' && until != null && <Button small kind="text" title={say.goesOn} onPress={() => { setUntil(null); setPicking(null); }} />}
        </View>
      )}
      {problem ? <Notice kind="error" {...problem} /> : other && <Notice icon="trip" {...say.ends(other.name)} />}
      {before && <Button danger kind="quiet" title={say.remove} onPress={() => navigation.replace('DeleteTrip', { id: before.id })} />}
    </BottomSheet>
  );
}

export function EndTripSheet({ navigation, route }: Props<'EndTrip'>) {
  const { id } = route.params;
  const trip = useTrip(id);
  const say = words.end;
  const run = useRun(navigation.goBack);
  return (
    <BottomSheet
      title={say.title(trip?.name ?? '')}
      body={say.body}
      onClose={navigation.goBack}
      footer={
        <View style={styles.buttons}>
          <Button title={say.now} disabled={run.busy} onPress={() => run.go(() => endTrip(id))} />
          <Button kind="quiet" title={say.earlier} disabled={run.busy} onPress={() => navigation.replace('EditTrip', { id, pick: 'until' })} />
          <Button kind="quiet" title={say.cancel} onPress={navigation.goBack} />
        </View>
      }>
      {run.failed && <Notice kind="error" title={words.change.failed} body={text.olderPhotos.result.failedBody} />}
    </BottomSheet>
  );
}

export function DeleteTripSheet({ navigation, route }: Props<'DeleteTrip'>) {
  const { id } = route.params;
  const trip = useTrip(id);
  const say = words.remove;
  const run = useRun(() => navigation.popTo('Tabs'));
  return (
    <BottomSheet
      title={say.title(trip?.name ?? '')}
      body={say.body}
      onClose={navigation.goBack}
      footer={
        <View style={styles.buttons}>
          <Button danger kind="quiet" title={say.button} disabled={run.busy} onPress={() => run.go(async () => {
            await deleteTrip(id);
            if (globeView.get().trip === id) globeView.set({ trip: null });
          })} />
          <Button title={say.keep} onPress={navigation.goBack} />
        </View>
      }>
      {run.failed && <Notice kind="error" title={words.change.failed} body={text.olderPhotos.result.failedBody} />}
    </BottomSheet>
  );
}

/** The user puts photos in a trip, or in none. It wins over their date. */
export function ChooseTripSheet({ navigation, route }: Props<'ChooseTrip'>) {
  const { items: ids } = route.params;
  const { trips } = useLibrary();
  const items = useItems(ids);
  const say = words.pick;
  const run = useRun(navigation.goBack);
  const same = (id?: number) => items.length > 0 && items.every(({ trip }) => trip === id);
  const choose = (trip?: Trip) => () =>
    run.go(async () => {
      if (same(trip?.id)) return;
      await setTrip(ids, trip?.id ?? null);
      tripChosen.set({ title: say.done(ids.length, trip?.name) });
      tripChosen.set({ title: null });
    });
  return (
    <BottomSheet title={say.title(ids.length)} onClose={navigation.goBack}>
      <View accessibilityRole="radiogroup" style={styles.rows}>
        {trips.map(trip => <AnswerRow key={trip.id} title={trip.name} note={formatTrip(trip)} selected={same(trip.id)} onPress={choose(trip)} />)}
        <AnswerRow title={say.none} selected={same(undefined)} onPress={choose()} />
      </View>
      {run.failed && <Notice kind="error" title={say.failed} body={text.olderPhotos.result.failedBody} />}
    </BottomSheet>
  );
}

/** The name stays on the sheet while it closes, also when the trip is gone. */
function useTrip(id: number) {
  const { trips } = useLibrary();
  return useState(() => trips.find(trip => trip.id === id))[0];
}

/** Saves something once, and then goes on. */
function useRun(then: () => void) {
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  return {
    busy: state === 'busy',
    failed: state === 'failed',
    go: async (job: () => Promise<unknown>) => {
      if (state === 'busy') return;
      setState('busy');
      try {
        await job();
      } catch (error) {
        console.warn('A trip could not be changed', error);
        return setState('failed');
      }
      then();
    },
  };
}

const styles = StyleSheet.create({
  rows: { gap: 8, paddingTop: 8 },
  days: { gap: 4, alignItems: 'stretch' },
  buttons: { gap: 10 },
});
