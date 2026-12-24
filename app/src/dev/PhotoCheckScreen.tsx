import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button } from '../components/Button';
import { Group, Row } from '../components/Group';
import { PhotoTile } from '../components/PhotoTile';
import { PushedScreen } from '../components/Screen';
import { database } from '../data/database';
import { keepAll, removeKept } from '../data/keeping';
import { addPeriod, checkPhotos, photoStatus, stopPeriod } from '../data/photos';

const COUNTS = `SELECT
  (SELECT count(*) FROM items) AS items,
  (SELECT count(*) FROM items WHERE video) AS videos,
  (SELECT count(*) FROM items WHERE lat IS NOT NULL) AS "with a place",
  (SELECT count(*) FROM items WHERE is_new) AS new,
  (SELECT count(*) FROM kept) AS kept,
  (SELECT count(*) FROM kept JOIN items ON id = item_id WHERE phone_id IS NULL) AS "kept, original gone",
  (SELECT count(*) FROM periods WHERE done) AS "older periods",
  (SELECT datetime(checked_at / 1000, 'unixepoch', 'localtime') FROM library) AS "last check"`;

const monthsAgo = (months: number) => new Date(new Date().getFullYear(), new Date().getMonth() - months, 1).getTime();

/** Development only: what the database holds, to check it against the phone. */
export function PhotoCheckScreen() {
  const { goBack } = useNavigation();
  const { access, reading, version } = photoStatus.use();
  const [counts, setCounts] = useState<Record<string, number | string | null>>({});
  const [newest, setNewest] = useState<{ id: number; phone_id: string; kept: number } | null>(null);
  const [took, setTook] = useState('');

  const load = useCallback(async () => {
    const db = await database();
    setCounts((await db.getFirstAsync<Record<string, number>>(COUNTS)) ?? {});
    setNewest(await db.getFirstAsync('SELECT id, phone_id, id IN (SELECT item_id FROM kept) AS kept FROM items WHERE phone_id IS NOT NULL ORDER BY taken_at DESC'));
  }, []);
  useEffect(() => {
    load().catch(console.warn);
  }, [load, version]);

  const run = (job: () => Promise<unknown>) => async () => {
    const start = Date.now();
    try {
      await job();
      setTook(`${Date.now() - start} ms`);
    } catch (error) {
      setTook(String(error));
    }
  };
  return (
    <PushedScreen title="Photos in the database" onBack={goBack}>
      <Group note={reading ? `Reading ${reading.done} of ${reading.total}` : took}>
        <Row title="Access" value={access ?? 'not known'} />
        {Object.entries(counts).map(([title, value]) => <Row key={title} title={title} value={String(value)} />)}
      </Group>
      {newest && <PhotoTile photo={{ phoneId: newest.phone_id }} label="Newest photo" state={newest.kept ? 'kept' : 'normal'} style={styles.newest} />}
      <Button title="Check now" onPress={run(checkPhotos)} />
      <Button kind="quiet" title="Add last month" onPress={run(() => addPeriod(monthsAgo(1), monthsAgo(0)))} />
      <Button kind="quiet" title="Add last 5 years" onPress={run(() => addPeriod(monthsAgo(60), monthsAgo(0)))} />
      <Button kind="quiet" title="Stop" onPress={stopPeriod} />
      {newest && <Button kind="quiet" title={newest.kept ? 'Remove newest' : 'Keep newest'} onPress={run(() => (newest.kept ? removeKept(newest.id) : keepAll([newest.id])))} />}
    </PushedScreen>
  );
}

const styles = StyleSheet.create({ newest: { width: 120 } });
