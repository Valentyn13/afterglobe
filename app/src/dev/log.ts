import Storage from 'expo-sqlite/kv-store';

const KEY = 'log';
const LINES = 60;

/** How the globe started, newest first. It never holds places or photos. Shown in the test options. */
export const readLog = (): string[] => JSON.parse(Storage.getItemSync(KEY) ?? '[]');

export function log(line: string) {
  const time = new Date().toISOString().slice(0, 19).replace('T', ' ');
  Storage.setItemSync(KEY, JSON.stringify([`${time} ${line}`, ...readLog()].slice(0, LINES)));
}
