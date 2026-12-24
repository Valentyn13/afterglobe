-- What a user has kept, with its trips and hidden areas. The files are at Cloudflare.
-- Each phone makes the ids, so the same thing has the same id on every phone.

create extension if not exists btree_gist with schema extensions;

-- New tables are open to everyone in the API by default. From here on, each one says who may do what.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Nothing in here can be reached from outside.
create schema private;
revoke all on schema private from public;

create table public.trips (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  starts_at timestamptz not null,
  ends_at timestamptz, -- Not included in the trip. Empty while it is active.
  changed_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (user_id, id),
  -- Trips never overlap, so only one can be active. A second phone gets an error, and the user decides.
  constraint trips_overlap exclude using gist (user_id with =, tstzrange(starts_at, ends_at) with &&)
);

create table public.hidden_areas (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  meters double precision not null check (meters between 1 and 100000), -- From the middle to the edge.
  changed_at timestamptz not null default now()
);
create index hidden_areas_user on public.hidden_areas (user_id);

-- A photo or video that the user kept. Only our functions add one and say that its files have arrived.
create table public.memories (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'), -- SHA-256 of the original file. A photo that is kept on two phones is saved once.
  video boolean not null,
  taken_at timestamptz,
  kept_at timestamptz not null,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  seconds real not null check (seconds >= 0),
  -- The place in the file.
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  town_id text check (char_length(town_id) <= 100),
  town text check (char_length(town) <= 200),
  -- The place that the user chose. It wins.
  my_lat double precision check (my_lat between -90 and 90),
  my_lng double precision check (my_lng between -180 and 180),
  my_town_id text check (char_length(my_town_id) <= 100),
  my_town text check (char_length(my_town) <= 200),
  -- The trip that the user chose, or none. Otherwise the date decides.
  my_trip uuid,
  no_trip boolean not null default false,
  file uuid not null unique default gen_random_uuid(), -- The name of its files. It says nothing about the user, the date or the place.
  reserved_at timestamptz not null default now(),
  uploaded_at timestamptz, -- Empty until all its files have arrived.
  changed_at timestamptz not null default now(),
  check ((lat is null) = (lng is null)),
  check ((my_lat is null) = (my_lng is null)),
  constraint memories_place check (lat is not null or my_lat is not null),
  constraint memories_long check (not video or seconds < 60.5), -- The app rounds: a phone often saves a minute with a little extra.
  check (my_trip is null or not no_trip),
  constraint memories_same unique (user_id, fingerprint),
  -- Only a trip of the same user. When the trip is deleted, the date decides again.
  foreign key (user_id, my_trip) references public.trips (user_id, id) on delete set null (my_trip)
);
create index memories_trip on public.memories (user_id, my_trip) where my_trip is not null;

-- Files that must be deleted at Cloudflare. A memory comes here in every case, also when the whole account is deleted.
create table private.files_to_delete (
  file uuid primary key,
  added_at timestamptz not null default now(),
  deleted_at timestamptz -- The last time. An upload that was still running can arrive after the first time.
);

create function private.delete_files() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.files_to_delete (file) values (old.file) on conflict do nothing;
  return null;
end $$;
create trigger delete_files after delete on public.memories for each row execute function private.delete_files();

create function private.set_changed() returns trigger language plpgsql set search_path = '' as $$
begin
  new.changed_at := clock_timestamp();
  return new;
end $$;
create trigger set_changed before insert or update on public.memories for each row execute function private.set_changed();
create trigger set_changed before insert or update on public.trips for each row execute function private.set_changed();
create trigger set_changed before insert or update on public.hidden_areas for each row execute function private.set_changed();

-- 500 photos and 50 videos. The ones that are still waiting count too.
create function private.check_room() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Two phones cannot use the last free place at the same moment.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  -- Cloudflare forgets an unfinished upload after 7 days, so its place becomes free.
  delete from public.memories where user_id = new.user_id and uploaded_at is null and reserved_at < now() - interval '7 days';
  if (select count(*) from public.memories where user_id = new.user_id and video = new.video) >= (case when new.video then 50 else 500 end) then
    raise exception 'memories_full' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger check_room before insert on public.memories for each row execute function private.check_room();

-- Far more than anyone needs. It only stops someone who wants to fill the database.
create function private.check_number() returns trigger language plpgsql security definer set search_path = '' as $$
declare used integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 1));
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into used using new.user_id;
  if used >= tg_argv[0]::integer then raise exception 'too_many' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger check_number before insert on public.trips for each row execute function private.check_number('1000');
create trigger check_number before insert on public.hidden_areas for each row execute function private.check_number('100');

-- Every user reaches only their own.
alter table public.memories enable row level security;
alter table public.trips enable row level security;
alter table public.hidden_areas enable row level security;
alter table private.files_to_delete enable row level security;
create policy own on public.memories to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.trips to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.hidden_areas to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.memories, public.trips, public.hidden_areas from anon, authenticated;
grant select, delete, update (my_lat, my_lng, my_town_id, my_town, my_trip, no_trip) on public.memories to authenticated;
grant select, delete, insert (id, name, starts_at, ends_at), update (name, starts_at, ends_at) on public.trips to authenticated;
grant select, delete, insert (id, name, lat, lng, meters), update (name, lat, lng, meters) on public.hidden_areas to authenticated;
