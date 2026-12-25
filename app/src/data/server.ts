// Brings the network addresses that Supabase needs and React Native does not have.
import 'expo';
import { createClient, FunctionRegion, type SupabaseClient } from '@supabase/supabase-js';
import * as SafeStorage from 'expo-secure-store';
import { SUPABASE_KEY, SUPABASE_URL } from '../../supabase-key';

// Uploads will also run while the phone is locked. The keys never leave this phone, also not in a backup.
const options: SafeStorage.SecureStoreOptions = { keychainAccessible: SafeStorage.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const storage = {
  getItem: (key: string) => SafeStorage.getItemAsync(key, options),
  setItem: (key: string, value: string) => SafeStorage.setItemAsync(key, value, options),
  removeItem: (key: string) => SafeStorage.deleteItemAsync(key, options),
};

let client: SupabaseClient | undefined;
/** Without autoRefreshToken it renews the login only when something needs it, not every few minutes. */
export const supabase = () => (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } }));

/** `offline`, `login` when the login has ended, a reason from our functions, or `failed`. */
export type Answer<T> = { data: T; problem?: undefined } | { data?: undefined; problem: string };

/** Calls one of our functions. Its reasons are in supabase/functions. */
export async function callServer<T>(name: string, body: object, timeout = 60_000): Promise<Answer<T>> {
  try {
    // Without a region it runs close to the user, which can be outside the EU.
    const { data, error } = await supabase().functions.invoke(name, { body, region: FunctionRegion.EuWest1, timeout });
    if (!error) return { data };
    if (error.name === 'FunctionsFetchError') return { problem: 'offline' };
    if (error.context?.status === 401) return { problem: 'login' };
    const answer = await error.context?.json?.().catch(() => null);
    return { problem: answer?.error ?? 'failed' };
  } catch (error) {
    console.warn(`${name} did not work`, error);
    return { problem: 'failed' };
  }
}

async function tell(request: () => PromiseLike<{ error: object | null; status: number }>): Promise<Answer<true>> {
  try {
    const { error, status } = await request();
    if (!error) return { data: true };
    if (!status) return { problem: 'offline' };
    console.warn('The account refused', error);
    return { problem: status === 401 ? 'login' : 'failed' };
  } catch (error) {
    console.warn('The account could not be asked', error);
    return { problem: 'failed' };
  }
}

/** A memory in the account. All its files are there. */
export type AccountMemory = {
  id: string; video: boolean; taken_at: string | null; kept_at: string; width: number; height: number; seconds: number; bytes: number;
  lat: number | null; lng: number | null; town_id: string | null; town: string | null;
} & MemoryChange;
export type AccountTrip = { id: string; name: string; starts_at: string; ends_at: string | null };
export type AccountArea = { id: string; name: string; lat: number; lng: number; meters: number };

async function readRows<T>(request: () => PromiseLike<{ data: T[] | null; error: object | null; status: number }>): Promise<Answer<T[]>> {
  let data: T[] = [];
  const answer = await tell(async () => {
    const said = await request();
    data = said.data ?? [];
    return said;
  });
  return answer.problem === undefined ? { data } : answer;
}

/** Everything the user has kept in the account. */
export const readMemories = () =>
  readRows<AccountMemory>(() => supabase().from('memories').select('id, video, taken_at, kept_at, width, height, seconds, bytes, lat, lng, town_id, town, my_lat, my_lng, my_town_id, my_town, my_trip, no_trip').not('uploaded_at', 'is', null));
export const readAccountTrips = () => readRows<AccountTrip>(() => supabase().from('trips').select('id, name, starts_at, ends_at'));
export const readAccountAreas = () => readRows<AccountArea>(() => supabase().from('hidden_areas').select('id, name, lat, lng, meters'));

/** `login` when the account was deleted. */
export const isAccountThere = () =>
  tell(async () => {
    const { error } = await supabase().auth.getUser();
    // The server says 403 when there is no such user any more.
    return { error, status: error?.status === 403 ? 401 : error?.status ?? 0 };
  });

/** Links to see files. A memory without a link is gone. The user can be waiting for it, so it gives up sooner. */
export const openFiles = (ids: string[], size: 'small' | 'original') => callServer<{ links: Record<string, string> }>('open-files', { ids, size }, 15_000);

export type MemoryChange = { my_lat: number | null; my_lng: number | null; my_town_id: string | null; my_town: string | null; my_trip: string | null; no_trip: boolean };
/** It is fine when the memory is not in the account. */
export const changeMemory = (id: string, change: MemoryChange) => tell(() => supabase().from('memories').update(change).eq('id', id));
/** The server deletes the files of a memory too. */
export const removeRow = (table: string, id: string) => tell(() => supabase().from(table).delete().eq('id', id));

/** The database says this when there is already one with the same id. */
const DOUBLE = '23505';
/** Adds or changes a trip or a hidden area. */
export const saveRow = (table: 'trips' | 'hidden_areas', id: string, row: Omit<AccountTrip | AccountArea, 'id'>, isNew: boolean) =>
  tell(async () => {
    const added = isNew ? await supabase().from(table).insert({ id, ...row }) : null;
    // It can have arrived before, when only the answer was lost.
    return added && added.error?.code !== DOUBLE ? added : supabase().from(table).update(row).eq('id', id);
  });
