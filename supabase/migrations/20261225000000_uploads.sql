-- Uploading, and deleting files at Cloudflare.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

alter table public.memories
  add column type text not null,
  add column bytes bigint not null, -- Of the file that is uploaded: the photo, or the video in 1080p.
  add column small_bytes integer not null, -- Of the small copy.
  add column upload_id text, -- Of Cloudflare, while a large file arrives in parts.
  add constraint memories_type check (type ~ '^(image|video)/[a-z0-9.+-]{1,60}$' and (type like 'video/%') = video),
  -- The server cannot see how long a video is, but it can see how large it is.
  add constraint memories_big check (bytes between 1 and (case when video then 200000000 else 100000000 end) and small_bytes between 1 and 5000000);

-- Only our functions may call these three.
create function public.is_own_call(token text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(token = (select decrypted_secret from vault.decrypted_secrets where name = 'own_calls'), false)
$$;

-- A link to upload works for a day, so a file can still arrive after it was deleted. That is why each one is deleted again after 2 days.
create function private.is_due(entry private.files_to_delete) returns boolean language sql stable set search_path = '' as $$
  select entry.deleted_at is null or entry.added_at < now() - interval '2 days'
$$;

create function public.files_to_delete(most integer) returns setof uuid language sql stable security definer set search_path = '' as $$
  select file from private.files_to_delete f where private.is_due(f) order by added_at limit most
$$;

create function public.files_deleted(files uuid[]) returns void language sql security definer set search_path = '' as $$
  delete from private.files_to_delete where file = any (files) and added_at < now() - interval '2 days';
  update private.files_to_delete set deleted_at = now() where file = any (files);
$$;
revoke all on function public.is_own_call, public.files_to_delete, public.files_deleted from public, anon, authenticated;
grant execute on function public.is_own_call, public.files_to_delete, public.files_deleted to service_role;

-- A random password, so that nobody else can call the function that deletes files. It never leaves the database and the function.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'own_calls');

-- Asks the function to delete the files on the list. The address of the project is in the vault as "project_url".
create function private.call_delete_files() returns void language plpgsql security definer set search_path = '' as $$
declare
  url text := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url');
begin
  if url is null or not exists (select 1 from private.files_to_delete f where private.is_due(f)) then return; end if;
  perform net.http_post(
    url := url || '/functions/v1/delete-files',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-region', 'eu-west-1', 'x-own-call', (select decrypted_secret from vault.decrypted_secrets where name = 'own_calls')),
    timeout_milliseconds := 60000
  );
exception when others then
  -- Removing must work anyway. The next hour tries again.
  raise warning 'delete-files could not be called: %', sqlerrm;
end $$;

create function private.after_deleting() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.call_delete_files();
  return null;
end $$;
-- Its name comes after "delete_files", and it runs once, also when many memories go together.
create trigger tell_function after delete on public.memories for each statement execute function private.after_deleting();

-- Every hour: uploads that never finished lose their place. "tell_function" also runs when nothing was deleted here, so
-- files that could not be deleted at Cloudflare get another try.
select cron.schedule('clean-up', '17 * * * *', $$delete from public.memories where uploaded_at is null and reserved_at < now() - interval '7 days'$$);
