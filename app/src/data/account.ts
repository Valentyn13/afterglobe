import { FunctionRegion, type AuthError } from '@supabase/supabase-js';
import type { text } from '../text';
import { forgetAccount } from './keeping';
import { supabase } from './server';
import { getSettings, saveSettings, type Settings } from './settings';

export type Problem = keyof typeof text.account.problems;

export const CODE_LENGTH = 6;
/** Supabase sends one email a minute to the same address. */
export const WAIT = 60_000;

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
  // What the last user had must never go to the next account.
  if (getSettings().leaving) await forget();
  const answer = await ask(() => supabase().auth.verifyOtp({ email, token: code, type: 'email' }));
  if (answer.problem) return answer.problem;
  const { user } = answer.data;
  if (!user) return 'other';
  last = undefined;
  saveSettings({ account: { id: user.id, email: user.email ?? email }, leaving: false });
}

/** Logs out on this phone only, also without internet. What is in the account leaves the phone, and comes back at the next login. The app has warned when something is not in the account. See LogOutSheet. */
export function logOut() {
  leave({ accountRead: null, leaving: true });
  leaving = Promise.all([leaving, forget()]).then(() => {});
}

/** The app can be closed in the middle of this. Then it goes on the next time. */
async function forget() {
  try {
    await forgetAccount();
    saveSettings({ leaving: false, uploadedTo: null, uploadKeptUntil: 0 });
  } catch (error) {
    console.warn('The memories did not leave this phone', error);
  }
}

function leave(change: Partial<Settings>) {
  saveSettings({ ...change, account: null });
  leaving = supabase()
    .auth.signOut({ scope: 'local' })
    // Without internet the server does not hear about it, but the keys are gone from the phone.
    .then(({ error }) => { if (error) console.warn('The server did not log out', error); })
    .catch(error => console.warn('Logging out did not finish', error));
}

/** Deletes the account for good, and starts the app from the beginning. The memories stay on the phone, because there is no other place now where they are. */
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
  if (getSettings().leaving) leaving = forget();
  if (!getSettings().account) return;
  try {
    const { data, error } = await supabase().auth.getSession();
    if (!error && !data.session) saveSettings({ account: null });
  } catch (error) {
    console.warn('The login could not be checked', error);
  }
}
