import PhotoIndex from '../../modules/photo-index';

/** How many small pictures are made at once. */
const AT_ONCE = 6;

type Job = { phoneId: string; size: number; done: (uri: string | null) => void };
let waiting: Job[] = [];
let running = 0;

/**
 * Asks for a small picture. The last one asked for comes first, because it is on the screen now. Call the answer
 * when it is not needed any more: in a fast scroll through thousands of photos, most are gone before their turn.
 */
export function askForPicture(phoneId: string, size: number, done: Job['done']) {
  const job: Job = { phoneId, size, done };
  waiting.push(job);
  next();
  return () => {
    waiting = waiting.filter(other => other !== job);
    job.done = () => {};
  };
}

function next() {
  while (running < AT_ONCE && waiting.length) {
    const job = waiting.pop()!;
    running += 1;
    PhotoIndex.picture(job.phoneId, job.size)
      .catch(() => null)
      .then(uri => {
        running -= 1;
        job.done(uri);
        next();
      });
  }
}

/** From this many bytes, Settings offers to clear them. */
export const NOTICEABLE = 20_000_000;

/** How many bytes the small pictures take. */
export const temporarySize = () => PhotoIndex.temporarySize();

/** Deletes only the small pictures, never the copies of kept memories. */
export const clearTemporary = () => PhotoIndex.clearTemporary();
