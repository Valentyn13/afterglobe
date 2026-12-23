import type { LibraryItem } from './modules/photo-index';

export const formatMs = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

export const formatShare = (part: number, whole: number) =>
  whole === 0 ? 'none found' : `${part} of ${whole} (${Math.round((part / whole) * 100)}%)`;

export const formatSize = (bytes?: number) => (bytes == null ? 'unknown size' : `${(bytes / 1_000_000).toFixed(1)} MB`);

export const formatDate = (time?: number) => (time == null ? 'No date' : new Date(time).toLocaleString());

/** Letters instead of signs, so a place on the wrong side of the world is easy to spot. */
export function formatPlace({ lat, lng }: Pick<LibraryItem, 'lat' | 'lng'>) {
  if (lat == null || lng == null) return 'No place';
  return `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(4)}° ${lng < 0 ? 'W' : 'E'}`;
}
