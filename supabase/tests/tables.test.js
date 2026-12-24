// Tests the rules of the tables in a small Postgres on this computer. Nothing is sent to Supabase.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const [ANNA, BEN, CARL] = [1, 2, 3].map(n => `00000000-0000-4000-8000-00000000000${n}`);
const migrations = new URL('../migrations/', import.meta.url);
let db;
let last = 0;
const id = () => `10000000-0000-4000-8000-${String(++last).padStart(12, '0')}`;

before(async () => {
  db = new PGlite({ extensions: { btree_gist } });
  // The parts of Supabase that the tables use, open by default as there.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema extensions; create schema auth;
    grant usage on schema public, auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user', true), '')::uuid $$;
    insert into auth.users values ('${ANNA}'), ('${BEN}'), ('${CARL}');
  `);
  for (const name of readdirSync(migrations).sort()) await db.exec(readFileSync(new URL(name, migrations), 'utf8'));
});

/** Runs it as this user, or as `anon` or `service_role`. */
const as = (who, sql, values) =>
  db.transaction(async txn => {
    const isUser = who.includes('-');
    await txn.query(`select set_config('test.user', $1, true)`, [isUser ? who : '']);
    await txn.exec(`set local role ${isUser ? 'authenticated' : who}`);
    const { rows, affectedRows } = await txn.query(sql, values);
    return rows.length ? rows : affectedRows;
  });
const add = (user, more = {}) => {
  const row = { id: id(), user_id: user, fingerprint: String(++last).padStart(64, '0'), video: false, kept_at: '2026-12-24', width: 4, height: 3, seconds: 0, lat: 53.3, lng: -6.2, ...more };
  const names = Object.keys(row);
  return as('service_role', `insert into public.memories (${names}) values (${names.map((_, i) => `$${i + 1}`)}) returning id, file`, Object.values(row)).then(([added]) => added);
};
const trip = (user, from, until, tripId = id()) => as(user, 'insert into public.trips (id, name, starts_at, ends_at) values ($1, $2, $3, $4)', [tripId, 'Lisbon', from, until]).then(() => tripId);
const one = async sql => (await db.query(sql)).rows[0];
const DENIED = /permission denied/;

test('someone who is not logged in reaches nothing', async () => {
  for (const table of ['memories', 'trips', 'hidden_areas']) {
    for (const sql of [`select * from public.${table}`, `delete from public.${table}`, `insert into public.${table} default values`]) await assert.rejects(as('anon', sql), DENIED);
  }
  for (const who of ['anon', ANNA]) await assert.rejects(as(who, 'select * from private.files_to_delete'), DENIED);
});

test('a user sees and changes only their own', async () => {
  const memory = await add(ANNA);
  const mine = await trip(ANNA, '2020-01-01', '2020-01-05');
  await as(ANNA, `insert into public.hidden_areas (id, name, lat, lng, meters) values ('${id()}', 'Home', 53, -6, 500)`);
  for (const table of ['memories', 'trips', 'hidden_areas']) {
    assert.equal((await as(ANNA, `select * from public.${table}`)).length, 1);
    assert.equal(await as(BEN, `select * from public.${table}`), 0);
    assert.equal(await as(BEN, `delete from public.${table}`), 0);
  }
  assert.equal(await as(BEN, `update public.trips set name = 'Mine'`), 0);
  assert.equal(await as(BEN, `update public.memories set my_lat = 1, my_lng = 1`), 0);
  // Not even by saying that it belongs to someone else.
  await assert.rejects(as(BEN, `insert into public.trips (id, user_id, name, starts_at) values ('${id()}', '${ANNA}', 'x', now())`), DENIED);
  await assert.rejects(as(ANNA, `update public.trips set user_id = '${BEN}'`), DENIED);
  // A trip of someone else cannot be chosen.
  const theirs = await add(BEN);
  await assert.rejects(as(BEN, 'update public.memories set my_trip = $1 where id = $2', [mine, theirs.id]), /foreign key/);
  assert.equal(await as(ANNA, 'update public.memories set my_trip = $1 where id = $2', [mine, memory.id]), 1);
});

test('only our functions add a memory or say that it was uploaded', async () => {
  const { id: memory } = await add(CARL);
  await assert.rejects(as(CARL, `insert into public.memories (id) values ('${id()}')`), DENIED);
  for (const change of ['uploaded_at = now()', `reserved_at = now()`, 'file = gen_random_uuid()', 'video = true', 'seconds = 1', `fingerprint = '${'a'.repeat(64)}'`]) await assert.rejects(as(CARL, `update public.memories set ${change}`), DENIED);
  assert.equal(await as(CARL, `update public.memories set my_lat = 1, my_lng = 2, my_town = 'Here', no_trip = true where id = '${memory}'`), 1);
  assert.equal(await as(CARL, `delete from public.memories where id = '${memory}'`), 1);
});

test('a memory needs a place, and a video is a minute at most', async () => {
  await assert.rejects(add(BEN, { lat: null, lng: null }), /memories_place/);
  await assert.rejects(add(BEN, { video: true, seconds: 61 }), /memories_long/);
  const { id: placed } = await add(BEN, { lat: null, lng: null, my_lat: 1, my_lng: 2, video: true, seconds: 60.4 });
  await assert.rejects(as(BEN, `update public.memories set my_lat = null, my_lng = null where id = '${placed}'`), /memories_place/);
  await assert.rejects(as(BEN, `update public.memories set my_lat = null where id = '${placed}'`), /check constraint/);
});

test('the same file is saved once for each user', async () => {
  const fingerprint = 'f'.repeat(64);
  await add(ANNA, { fingerprint });
  await assert.rejects(add(ANNA, { fingerprint }), /memories_same/);
  await add(BEN, { fingerprint });
});

test('trips do not overlap, but one can start when another ends', async () => {
  await trip(BEN, '2021-05-01', '2021-05-10');
  await trip(BEN, '2021-05-10', '2021-05-12');
  await assert.rejects(trip(BEN, '2021-05-09', '2021-05-20'), /trips_overlap/);
  await assert.rejects(trip(BEN, '2021-06-02', '2021-06-01'), /check constraint/);
  await trip(BEN, '2026-01-01', null);
  await assert.rejects(trip(BEN, '2026-03-01', null), /trips_overlap/);
  // Another user can travel at the same time.
  await trip(CARL, '2026-01-01', null);
});

test('deleting a trip keeps its memories, and the date decides again', async () => {
  const chosen = await trip(CARL, '2019-01-01', '2019-01-02');
  const { id: memory } = await add(CARL);
  await as(CARL, 'update public.memories set my_trip = $1 where id = $2', [chosen, memory]);
  await as(CARL, 'delete from public.trips where id = $1', [chosen]);
  const [left] = await as(CARL, 'select user_id, my_trip, no_trip from public.memories where id = $1', [memory]);
  assert.deepEqual(left, { user_id: CARL, my_trip: null, no_trip: false });
});

test('a change has the time of the server', async () => {
  const { id: memory } = await add(CARL);
  const at = async () => (await as(CARL, 'select changed_at from public.memories where id = $1', [memory]))[0].changed_at;
  const first = await at();
  await new Promise(resolve => setTimeout(resolve, 5));
  await as(CARL, 'update public.memories set my_lat = 1, my_lng = 1 where id = $1', [memory]);
  assert.ok((await at()) > first);
});

test('500 photos and 50 videos, waiting ones too, and removing one frees its place', async () => {
  const [user] = (await db.query('insert into auth.users values (gen_random_uuid()) returning id')).rows;
  const many = (n, video) => as('service_role', `insert into public.memories (id, user_id, fingerprint, video, kept_at, width, height, seconds, lat, lng) select gen_random_uuid(), '${user.id}', encode(sha256(gen_random_uuid()::text::bytea), 'hex'), ${video}, now(), 1, 1, 1, 1, 1 from generate_series(1, ${n})`);
  // Also when many come at once.
  await assert.rejects(many(501, false), /memories_full/);
  await many(500, false);
  await assert.rejects(many(1, false), /memories_full/);
  await many(50, true);
  await assert.rejects(many(1, true), /memories_full/);
  await as(user.id, 'delete from public.memories where id = (select id from public.memories where not video limit 1)');
  await many(1, false);
  await assert.rejects(many(1, false), /memories_full/);
  // Unfinished uploads lose their place after 7 days. Finished ones never do.
  await db.exec(`update public.memories set reserved_at = now() - interval '8 days', uploaded_at = case when video then now() end where user_id = '${user.id}'`);
  await many(1, false);
  assert.deepEqual(await one(`select count(*) filter (where video)::int videos, count(*) filter (where not video)::int photos from public.memories where user_id = '${user.id}'`), { videos: 50, photos: 1 });
});

test('the files of everything that goes are on the list to delete, also with the whole account', async () => {
  await db.exec('delete from private.files_to_delete');
  const [first, second] = [await add(ANNA), await add(ANNA)];
  await as(ANNA, 'delete from public.memories where id = $1', [first.id]);
  assert.deepEqual((await db.query('select file from private.files_to_delete')).rows, [{ file: first.file }]);
  const { count } = await one(`select count(*)::int from public.memories where user_id = '${ANNA}'`);
  await db.exec(`delete from auth.users where id = '${ANNA}'`);
  for (const table of ['memories', 'trips', 'hidden_areas']) assert.equal((await one(`select count(*)::int from public.${table} where user_id = '${ANNA}'`)).count, 0);
  const files = (await db.query('select file from private.files_to_delete')).rows.map(({ file }) => file);
  assert.equal(files.length, count + 1);
  assert.ok(files.includes(second.file));
});

test('nobody can fill the database with trips or areas', async () => {
  await assert.rejects(as(BEN, `insert into public.hidden_areas (id, name, lat, lng, meters) select gen_random_uuid(), 'x', 1, 1, 500 from generate_series(1, 101)`), /too_many/);
});

test('a table that is added later is closed too', async () => {
  await db.exec('create table public.later (id int)');
  await assert.rejects(as('anon', 'select * from public.later'), DENIED);
  await assert.rejects(as(BEN, 'select * from public.later'), DENIED);
});
