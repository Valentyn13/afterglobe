/** Limits for kept memories in the first version. */
export const LIMITS = { photos: 500, videos: 50, seconds: 60 };

type Kind = { video: boolean; seconds: number };
export type Used = { photos: number; videos: number };

/** Rounded, like the length that the user sees. A phone often saves a video of one minute with a little extra. */
export const tooLong = ({ video, seconds }: Kind) => video && Math.round(seconds) > LIMITS.seconds;

export const roomLeft = (used: Used): Used => ({ photos: Math.max(0, LIMITS.photos - used.photos), videos: Math.max(0, LIMITS.videos - used.videos) });

export function count(items: Kind[]): Used {
  const videos = items.filter(item => item.video).length;
  return { photos: items.length - videos, videos };
}

/** The first photos and videos that still fit, in the same order. */
export function thatFit<Item extends Kind>(items: Item[], used: Used): Item[] {
  const left = roomLeft(used);
  return items.filter(item => left[item.video ? 'videos' : 'photos']-- > 0);
}
