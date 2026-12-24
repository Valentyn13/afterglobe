import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { keepAll, removeKept, type KeepResult } from '../data/keeping';
import { useLibrary, type Item } from '../data/library';
import { count, LIMITS, roomLeft, thatFit, tooLong } from '../data/limits';
import { photoStatus } from '../data/photos';
import { getSettings, saveSettings } from '../data/settings';
import { text } from '../text';
import { formatLength } from './PhotoTile';
import { isMadeUp, useKeep } from './useKeep';

const words = text.place;
export type Hint = { title: string; body?: string; error?: boolean; action?: { title: string; onPress: () => void } };

/** Holding a photo in a list keeps it, or takes it off the globe, right away. When that is not possible, `hint` says why. */
export function useHoldToKeep() {
  const { navigate } = useNavigation();
  const { dots, used, areas } = useLibrary();
  const { access } = photoStatus.use();
  const [hint, setHint] = useState<Hint | null>(null);
  /** What the user just changed, until the library says the same. So the tick changes at once. */
  const [wanted, setWanted] = useState<ReadonlyMap<number, boolean>>(new Map());
  const { keep, progress, failed, clear } = useKeep();
  const busy = !!progress;

  useEffect(() => {
    setWanted(before => {
      if (!before.size) return before;
      const now = new Map(dots.map(item => [item.id, !!item.cover]));
      const after = new Map([...before].filter(([one, kept]) => now.has(one) && now.get(one) !== kept));
      return after.size === before.size ? before : after;
    });
  }, [dots, wanted]);
  const isKept = useCallback((item: Item) => wanted.get(item.id) ?? !!item.cover, [wanted]);
  const want = (item: Item, kept: boolean | null) =>
    setWanted(before => {
      const after = new Map(before);
      if (kept == null) after.delete(item.id);
      else after.set(item.id, kept);
      return after;
    });

  const isFull = (video: boolean): Hint => text.keep[areas.length ? 'fullHidden' : 'full'](video, LIMITS[video ? 'videos' : 'photos']);
  /** Once, the first time that the user keeps a video above 1080p. */
  const videoQuality = (ids: number[]): { title: string; body: string } | null => {
    const { videoQualitySeen } = getSettings();
    if (videoQualitySeen || !dots.some(item => item.large && ids.includes(item.id))) return null;
    saveSettings({ videoQualitySeen: true });
    return text.uploads.videoQuality;
  };
  /** Says why something was not kept. */
  const explain = ({ refused }: KeepResult, items: Item[]) => {
    const [one] = refused;
    const item = one && items.find(other => other.id === one.id);
    if (one?.why === 'noPlace') setHint(text.keep.noPlace);
    if (one?.why === 'full' && item) setHint(isFull(item.video));
  };

  const change = async (item: Item) => {
    if (busy || wanted.has(item.id)) return;
    clear();
    setHint(null);
    if (isMadeUp(item)) return setHint(text.keep.madeUp);
    if (item.cover) {
      // Holding it again would not bring this one back, so the app asks first.
      if (!item.phoneId || access === 'none') return navigate('RemoveKept', { id: item.id, stay: true });
      want(item, false);
      try {
        await removeKept(item.id);
        AccessibilityInfo.announceForAccessibility(words.removed);
      } catch (error) {
        console.warn('A memory could not be removed', error);
        want(item, null);
        setHint({ ...text.remove.failed, error: true });
      }
      return;
    }
    if (tooLong(item)) return setHint(text.keep.long(formatLength(item.seconds)));
    if (item.lat == null) return setHint({ title: text.keep.noPlace.title, body: text.trips.placeFirst, action: { title: text.trips.onGlobe.place, onPress: () => { setHint(null); navigate('PlaceOnMap', { items: [item.id] }); } } });
    if (!roomLeft(used)[item.video ? 'videos' : 'photos']) return setHint(isFull(item.video));
    want(item, true);
    const result = await keepAll([item.id]).catch((error): KeepResult => {
      console.warn('A photo could not be kept', error);
      return { kept: [], failed: [item.id], refused: [] };
    });
    if (result.kept.length) {
      setHint(videoQuality(result.kept));
      return AccessibilityInfo.announceForAccessibility(text.keep.done(1));
    }
    want(item, null);
    if (result.failed.length) setHint({ ...text.keep.failed(1), error: true, action: { title: text.tryAgain, onPress: () => { change(item); } } });
    else explain(result, [item]);
  };

  const keepThese = async (items: Item[]) => {
    if (items.some(isMadeUp)) return setHint(text.keep.madeUp);
    setHint(null);
    const result = await keep(items);
    explain(result, items);
    if (result.failed.length || result.refused.length) return;
    const quality = videoQuality(result.kept);
    // One tap changed many, so one tap can also take it back.
    if (result.kept.length < 2) setHint(quality);
    else setHint({ title: text.keep.done(result.kept.length), body: quality ? `${quality.title}. ${quality.body}` : undefined, action: { title: words.undo, onPress: () => { takeBack(result.kept); } } });
  };
  const takeBack = async (which: number[]) => {
    setHint(null);
    setWanted(new Map(which.map(one => [one, false])));
    for (const one of which) {
      try {
        await removeKept(one);
      } catch (error) {
        console.warn('A memory could not be removed', error);
        setWanted(new Map());
        return setHint({ ...text.remove.failed, error: true });
      }
    }
  };
  const keepEverything = (items: Item[]) => {
    clear();
    const fits = thatFit(items, used);
    if (fits.length === items.length) return keepThese(items);
    const [left, more] = [roomLeft(used), count(items)];
    setHint({
      ...(areas.length ? text.keep.overHidden : text.keep.over(left, { photos: Math.max(0, more.photos - left.photos), videos: Math.max(0, more.videos - left.videos) })),
      action: fits.length ? { title: text.keep.whatFits, onPress: () => { keepThese(fits); } } : undefined,
    });
  };
  return { isKept, change, keepThese, keepEverything, progress, failed, clear, hint, setHint };
}
