import type { AccountArea, AccountMemory, AccountTrip, Answer, MemoryChange } from '../src/data/server';

type Sent = { id: string; fingerprint: string; video: boolean; bytes: number; small_bytes: number; type: string } & Record<string, unknown>;
export type Saved = Sent & { parts: number[]; small: boolean; uploaded: boolean };

const PART = 10_000_000;

/** A pretend account, with the same rules as the functions in supabase/functions. */
export class TestServer {
  memories = new Map<string, Saved>();
  trips = new Map<string, AccountTrip>();
  hidden_areas = new Map<string, AccountArea>();
  online = true;
  loggedIn = true;
  room = 500;
  /** The account was deleted on another phone. */
  deleted = false;
  /** What was asked, in order. */
  asked: string[] = [];
  /** Answers with this once, for the next question that starts with this name. */
  refuse = new Map<string, string>();

  private answer<T>(name: string, work: () => T | string): Answer<T> {
    if (!this.online) return { problem: 'offline' };
    if (!this.loggedIn) return { problem: 'login' };
    this.asked.push(name);
    const refused = this.refuse.get(name.split(' ')[0]);
    if (refused) {
      this.refuse.delete(name.split(' ')[0]);
      return { problem: refused };
    }
    const data = work();
    return typeof data === 'string' ? { problem: data } : { data };
  }

  /** What the phone sends to a link. */
  receive = (link: string, _file: string, _from: number, bytes: number, _type: string | null, _mobile: boolean) => {
    if (!this.online) throw new Error('No connection');
    const [id, what, size] = link.split('|');
    this.asked.push(`send ${what}`);
    const memory = this.memories.get(id);
    if (Number(size) !== bytes) return 403;
    if (what === 'small') memory!.small = true;
    else memory!.parts.push(Number(what));
    return 200;
  };

  private partsOf = ({ bytes }: Sent) => Array.from({ length: Math.ceil(bytes / PART) }, (_, i) => ({ number: i + 1, bytes: Math.min(PART, bytes - i * PART) }));

  private overlaps = ({ id, starts_at, ends_at }: AccountTrip) =>
    [...this.trips.values()].some(other => other.id !== id && Date.parse(starts_at) < (other.ends_at ? Date.parse(other.ends_at) : Infinity) && Date.parse(other.starts_at) < (ends_at ? Date.parse(ends_at) : Infinity));

  /** Takes the place of server.ts. */
  module = {
    callServer: async (name: string, body: Sent) =>
      this.answer<object>(name, () => {
        if (name === 'finish-upload') {
          const memory = this.memories.get(body.id);
          if (!memory) return 'gone';
          if (!memory.small || memory.parts.length < this.partsOf(memory).length) return 'missing';
          memory.uploaded = true;
          return { uploaded: true };
        }
        const before = [...this.memories.values()].find(({ fingerprint }) => fingerprint === body.fingerprint);
        if (!before && this.memories.size >= this.room) return 'full';
        if (!before && body.my_trip && !this.trips.has(body.my_trip as string)) return 'trip';
        const memory = before ?? { ...body, parts: [], small: false, uploaded: false };
        this.memories.set(memory.id, memory);
        if (memory.uploaded) return { id: memory.id, uploaded: true };
        const missing = this.partsOf(memory).filter(({ number }) => !memory.parts.includes(number)).map(part => ({ ...part, url: `${memory.id}|${part.number}|${part.bytes}` }));
        return {
          id: memory.id, uploaded: false, part_size: PART,
          small: memory.small ? null : { url: `${memory.id}|small|${memory.small_bytes}`, type: 'image/jpeg' },
          original: !missing.length ? null : memory.bytes <= PART ? { url: missing[0].url, type: memory.type } : { parts: missing, type: memory.type },
        };
      }),
    readMemories: async () => this.answer('memories', () => (this.deleted ? [] : [...this.memories.values()].filter(({ uploaded }) => uploaded).map(memory => ({ ...memory }) as unknown as AccountMemory))),
    readAccountTrips: async () => this.answer('trips', () => (this.deleted ? [] : [...this.trips.values()])),
    readAccountAreas: async () => this.answer('areas', () => (this.deleted ? [] : [...this.hidden_areas.values()])),
    saveRow: async (table: 'trips' | 'hidden_areas', id: string, row: object, isNew: boolean) =>
      this.answer(`save ${table}`, () => {
        const there = this[table] as Map<string, AccountTrip | AccountArea>;
        const now = { id, ...row } as AccountTrip | AccountArea;
        if (table === 'trips' && this.overlaps(now as AccountTrip)) return 'failed';
        if (isNew || there.has(id)) there.set(id, now);
        return true as const;
      }),
    isAccountThere: async () => (this.deleted ? { problem: 'login' } : this.answer('account', () => true as const)),
    openFiles: async (ids: string[], size: string) =>
      this.answer(`open ${size}`, () => ({ links: Object.fromEntries(ids.filter(id => this.memories.has(id)).map(id => [id, `${id}|${size}`])) })),
    changeMemory: async (id: string, change: MemoryChange) =>
      this.answer(`change ${id}`, () => {
        const memory = this.memories.get(id);
        if (change.my_trip && !this.trips.has(change.my_trip)) return 'failed';
        if (memory) Object.assign(memory, change);
        return true as const;
      }),
    removeRow: async (table: 'memories' | 'trips' | 'hidden_areas', id: string) =>
      this.answer(`remove ${id}`, () => {
        this[table].delete(id);
        if (table === 'trips') this.memories.forEach(memory => { if (memory.my_trip === id) memory.my_trip = null; });
        return true as const;
      }),
  };
}
