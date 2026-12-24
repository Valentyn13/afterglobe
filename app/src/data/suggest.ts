import { dayOf } from './dates';
import type { Dot, Item } from './library';

export type Suggestion = { id: string; town: string; lat: number; lng: number };

/**
 * Where these may have been taken: the towns of other photos from the same days. For each photo, the one closest in
 * time says which town, and the most frequent town comes first. It is only a suggestion, and the user decides.
 */
export function suggest(items: Item[], dots: Dot[], most = 3): Suggestion[] {
  const days = new Map<number, Dot[]>();
  for (const { takenAt } of items) if (takenAt != null) days.set(dayOf(takenAt), []);
  if (!days.size) return [];
  for (const dot of dots) if (dot.takenAt != null) days.get(dayOf(dot.takenAt))?.push(dot);

  const towns = new Map<string, Suggestion & { votes: number }>();
  // All towns from those days can be right, also when no photo is closest to them.
  for (const day of days.values()) for (const { townId, town, lat, lng } of day) if (!towns.has(townId)) towns.set(townId, { id: townId, town, lat, lng, votes: 0 });
  for (const { takenAt } of items) {
    if (takenAt == null) continue;
    const near = days.get(dayOf(takenAt))!.reduce<Dot | null>((best, dot) => (!best || Math.abs(dot.takenAt! - takenAt) < Math.abs(best.takenAt! - takenAt) ? dot : best), null);
    const town = near && towns.get(near.townId);
    if (!town) continue;
    // The first one that votes also says where exactly.
    if (!town.votes++) Object.assign(town, { lat: near.lat, lng: near.lng });
  }
  return [...towns.values()].sort((a, b) => b.votes - a.votes).slice(0, most).map(({ votes: _, ...town }) => town);
}
