import type { AccountMemory, Answer, MemoryChange } from '../src/data/server';

type Sent = { id: string; fingerprint: string; video: boolean; bytes: number; small_bytes: number; type: string } & Record<string, unknown>;
export type Saved = Sent & { parts: number[]; small: boolean; uploaded: boolean };

const PART = 10_000_000;

/** A pretend account, with the same rules as the functions in supabase/functions. */
export class TestServer {
  memories = new Map<string, Saved>();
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
    isAccountThere: async () => (this.deleted ? { problem: 'login' } : this.answer('account', () => true as const)),
    openFiles: async (ids: string[], size: string) =>
      this.answer(`open ${size}`, () => ({ links: Object.fromEntries(ids.filter(id => this.memories.has(id)).map(id => [id, `${id}|${size}`])) })),
    changeMemory: async (id: string, change: MemoryChange) =>
      this.answer(`change ${id}`, () => {
        const memory = this.memories.get(id);
        if (memory) Object.assign(memory, change);
        return true as const;
      }),
    removeMemory: async (id: string) =>
      this.answer(`remove ${id}`, () => {
        this.memories.delete(id);
        return true as const;
      }),
  };
}
