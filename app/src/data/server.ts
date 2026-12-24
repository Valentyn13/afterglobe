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
export async function callServer<T>(name: string, body: object): Promise<Answer<T>> {
  try {
    // Without a region it runs close to the user, which can be outside the EU.
    const { data, error } = await supabase().functions.invoke(name, { body, region: FunctionRegion.EuWest1, timeout: 60_000 });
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
    console.warn('The account did not take a change', error);
    return { problem: status === 401 ? 'login' : 'failed' };
  } catch (error) {
    console.warn('The account did not take a change', error);
    return { problem: 'failed' };
  }
}

export type MemoryChange = { my_lat: number | null; my_lng: number | null; my_town_id: string | null; my_town: string | null; no_trip: boolean };
/** It is fine when the memory is not in the account. */
export const changeMemory = (id: string, change: MemoryChange) => tell(() => supabase().from('memories').update(change).eq('id', id));
/** The server deletes its files too. */
export const removeMemory = (id: string) => tell(() => supabase().from('memories').delete().eq('id', id));
