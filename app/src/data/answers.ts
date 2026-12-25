import { checkAccount } from './account';
import type { Answer } from './server';

// What can happen while the phone and the account tell each other something.

/** Ends this round. The rest waits for the next one. */
export class Stop extends Error {}
/** Something is wrong with this memory. The others can go on. */
export class Failure extends Error {}

/** Stops when the user has logged out or the internet is gone. */
export type Check = () => void;

/** What the server said, or the right error. */
export async function read<T>(answer: Answer<T>): Promise<T> {
  if (answer.problem === undefined) return answer.data;
  if (answer.problem === 'login') await checkAccount();
  if (answer.problem === 'login' || answer.problem === 'offline') throw new Stop(answer.problem);
  throw new Failure(answer.problem);
}
