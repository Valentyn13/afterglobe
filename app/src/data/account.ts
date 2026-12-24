// Brings the network addresses that Supabase needs and React Native does not have.
import 'expo';
import { createClient, FunctionRegion, type AuthError, type SupabaseClient } from '@supabase/supabase-js';
import * as SafeStorage from 'expo-secure-store';
import { SUPABASE_KEY, SUPABASE_URL } from '../../supabase-key';
import type { text } from '../text';
import { getSettings, saveSettings, type Settings } from './settings';

export type Problem = keyof typeof text.account.problems;

export const CODE_LENGTH = 6;
/** Supabase sends one email a minute to the same address. */
export const WAIT = 60_000;

// Uploads will also run while the phone is locked. The keys never leave this phone, also not in a backup.
const options: SafeStorage.SecureStoreOptions = { keychainAccessible: SafeStorage.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const storage = {
  getItem: (key: string) => SafeStorage.getItemAsync(key, options),
  setItem: (key: string, value: string) => SafeStorage.setItemAsync(key, value, options),
  removeItem: (key: string) => SafeStorage.deleteItemAsync(key, options),
};

let client: SupabaseClient | undefined;
/** Without autoRefreshToken it renews the login only when something needs it, not every few minutes. */
const supabase = () => (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } }));

const PROBLEMS: Record<string, Problem> = {
  otp_disabled: 'noAccount',
  otp_expired: 'code',
  validation_failed: 'email',
  email_address_invalid: 'email',
  over_email_send_rate_limit: 'wait',
  over_request_rate_limit: 'wait',
};

/** Runs a request, and says what went wrong in words that the user understands. */
async function ask<T>(request: () => Promise<{ data: T; error: AuthError | null }>): Promise<{ data: T; problem?: undefined } | { problem: Problem }> {
  try {
    const { data, error } = await request();
    if (!error) return { data };
    // The server did not answer.
    if (error.status === 0) return { problem: 'offline' };
    const problem = PROBLEMS[error.code ?? ''];
    if (!problem) console.warn('The account request was refused', error);
    return { problem: problem ?? 'other' };
  } catch (error) {
    console.warn('The account request failed', error);
    return { problem: 'other' };
  }
}

export const cleanEmail = (typed: string) => typed.trim().toLowerCase();
export const looksLikeEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

let last: { email: string; sentAt: number } | undefined;

/** Sends a code to log in with. Only with `isNew` it makes an account when there is none. */
export async function sendCode(email: string, isNew: boolean): Promise<{ sentAt: number; problem?: undefined } | { problem: Problem }> {
  // The user went back and came again. The code in their email still works.
  if (last?.email === email && Date.now() - last.sentAt < WAIT) return { sentAt: last.sentAt };
  const { problem } = await ask(() => supabase().auth.signInWithOtp({ email, options: { shouldCreateUser: isNew } }));
  if (problem) return { problem };
  last = { email, sentAt: Date.now() };
  return { sentAt: last.sentAt };
}

let leaving: Promise<void> | undefined;

/** Logs in. The user stays logged in until they log out. */
export async function enterCode(email: string, code: string): Promise<Problem | undefined> {
  // Logging out must not end the new login.
  await leaving;
  const answer = await ask(() => supabase().auth.verifyOtp({ email, token: code, type: 'email' }));
  if (answer.problem) return answer.problem;
  const { user } = answer.data;
  if (!user) return 'other';
  last = undefined;
  saveSettings({ account: { id: user.id, email: user.email ?? email } });
}

/** Logs out on this phone only, also without internet. The memories stay on the phone until uploads work: then they leave it, and the app warns first when something is not uploaded. */
export const logOut = () => leave();

function leave(change?: Partial<Settings>) {
  saveSettings({ ...change, account: null });
  leaving = supabase()
    .auth.signOut({ scope: 'local' })
    // Without internet the server does not hear about it, but the keys are gone from the phone.
    .then(({ error }) => { if (error) console.warn('The server did not log out', error); })
    .catch(error => console.warn('Logging out did not finish', error));
}

/** Deletes the account for good, and starts the app from the beginning. The memories stay on the phone, as in logOut. */
export async function deleteAccount(): Promise<Problem | undefined> {
  try {
    // Without a region it runs close to the user, which can be outside the EU.
    const { error } = await supabase().functions.invoke('delete-account', { region: FunctionRegion.EuWest1, timeout: 30_000 });
    if (error) {
      console.warn('The account could not be deleted', error);
      if (error.name === 'FunctionsFetchError') return 'offline';
      // The login has ended, for example because the account was deleted on another phone.
      if (error.context?.status === 401) await checkAccount();
      return 'other';
    }
  } catch (error) {
    console.warn('The account could not be deleted', error);
    return 'other';
  }
  leave({ firstLaunchDone: false, firstLaunch: [] });
}

/** After the login has ended, for example because the account is gone, the app asks to log in again. Without internet nothing changes. */
export async function checkAccount() {
  if (!getSettings().account) return;
  try {
    const { data, error } = await supabase().auth.getSession();
    if (!error && !data.session) saveSettings({ account: null });
  } catch (error) {
    console.warn('The login could not be checked', error);
  }
}
