import { useSyncExternalStore } from 'react';
import Storage from 'expo-sqlite/kv-store';
import type { Grouping, Splitting } from '../globe/groups';
import type { Look } from '../globe/looks';
import type { text } from '../text';

type Onboarding = typeof text.onboarding;

/** The onboarding answers. They stay on this phone. */
export type Answers = {
  miss?: keyof Onboarding['miss']['answers'];
  who?: keyof Onboarding['who']['answers'];
  looked?: keyof Onboarding['looked']['answers'];
  /** Which of the example photos. */
  keep?: number;
  older?: keyof Onboarding['older']['answers'];
};

export type Settings = {
  /** Who is logged in. The keys to the account are in the phone's safe storage. See account.ts. */
  account: { id: string; email: string } | null;
  firstLaunchDone: boolean;
  /** The screens the user went through in an unfinished first launch or login, to continue there. */
  firstLaunch: { name: string; params?: object }[];
  /** After the first launch, the globe explains the rule and then offers the period from the last onboarding step. */
  firstPhotos: 'rule' | 'offer' | 'done';
  showPhonePhotos: boolean;
  /** Kept memories go to the account without asking. When it is off, they wait until the user taps Upload. */
  autoUpload: boolean;
  /** When the user last tapped Upload. What was kept before goes to the account, also when autoUpload is off. */
  uploadKeptUntil: number;
  /** The id of the account that has what was uploaded. */
  uploadedTo: string | null;
  /** The id of the account whose memories are on this phone. Until then, the app does not know what was kept. */
  accountRead: string | null;
  /** The user has logged out, and what came from the account must still leave this phone. See account.ts. */
  leaving: boolean;
  /** Also without Wi-Fi. */
  uploadOnMobile: boolean;
  /** Which map style the globe has. */
  look: Look;
  /** How soon photos become one group when the user zooms out. */
  grouping: Grouping;
  /** How soon a group becomes smaller groups when the user zooms in. */
  splitting: Splitting;
  answers: Answers;
  /** The app has said that videos are uploaded in 1080p. */
  videoQualitySeen: boolean;
  /** The user closed the message about selected photos. */
  selectedPhotosSeen: boolean;
  /** Shows the test options in Profile, also in the real app. See SettingsScreen. */
  testOptions: boolean;
  /** Test options: many made-up photos and kept memories on the globe. */
  testDots: boolean;
  testMemories: boolean;
  /** Development only: fills the screens with the example photos from the designs. */
  examplePhotos: boolean;
};

const KEY = 'settings';
const DEFAULTS: Settings = { account: null, firstLaunchDone: false, firstLaunch: [], firstPhotos: 'done', showPhonePhotos: true, autoUpload: true, uploadKeptUntil: 0, uploadedTo: null, accountRead: null, leaving: false, uploadOnMobile: false, look: 'dark', grouping: 'late', splitting: 'early', answers: {}, videoQualitySeen: false, selectedPhotosSeen: false, testOptions: false, testDots: false, testMemories: false, examplePhotos: false };

// Read at once, before the first screen is drawn, so the app never starts on the wrong one.
function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(Storage.getItemSync(KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

let current = load();
const listeners = new Set<() => void>();

export const getSettings = () => current;

export function saveSettings(change: Partial<Settings>) {
  current = { ...current, ...change };
  Storage.setItemSync(KEY, JSON.stringify(current));
  listeners.forEach(listener => listener());
}

export const useSettings = () =>
  useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSettings,
  );
