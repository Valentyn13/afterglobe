import { Asset } from 'expo-asset';
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';
import PhotoIndex from '../../modules/photo-index';
import type { Shape } from './groups';

type Picture = string | { uri: string };
type Cover = NonNullable<ReturnType<Shape['covers']['get']>>;

/** The pictures of kept memories, made only when they are on the screen. With 500 memories, most are inside a group. */
export function useCovers(covers: Shape['covers']) {
  /** Each batch goes to the map on its own. The iPhone map reads a whole batch again when anything in it changes. */
  const [batches, setBatches] = useState<Record<string, Picture>[]>([]);
  /** Which cover each name was made from. A memory that is kept again has a new preview. */
  const made = useRef(new Map<string, Cover>());

  const load = useCallback(
    async (names: string[]) => {
      const wanted = [...new Set(names)].flatMap(name => {
        const cover = covers.get(name);
        // Its picture is still on the way from the account. Until then, the amber circle shows.
        if (!cover || (typeof cover === 'object' && 'phoneId' in cover)) return [];
        return !same(made.current.get(name), cover) ? [{ name, cover }] : [];
      });
      if (!wanted.length) return;
      wanted.forEach(({ name, cover }) => made.current.set(name, cover));
      const files = await Promise.all(wanted.map(async ({ name, cover }) => {
        try {
          return [[name, pictureOf(await PhotoIndex.mapPicture(await fileOf(cover)))]];
        } catch (error) {
          // The amber circle and the number still show.
          console.warn('A picture on the globe could not be made', error);
          return [];
        }
      }));
      const batch = Object.fromEntries(files.flat());
      if (Object.keys(batch).length) setBatches(before => [...before, batch]);
    },
    [covers],
  );
  return { batches, load };
}

/** The iPhone map ignores a path that is not in an object. */
const pictureOf = (path: string): Picture => (Platform.OS === 'ios' ? { uri: path } : path);
const uriOf = (cover: Cover) => (typeof cover === 'object' && 'uri' in cover ? cover.uri : undefined);
const same = (a: Cover | undefined, b: Cover) => a === b || (!!a && !!uriOf(a) && uriOf(a) === uriOf(b));

async function fileOf(cover: Cover) {
  // Only the example photos are inside the app. Memories have a file.
  return uriOf(cover) ?? (await Asset.fromModule(cover as number).downloadAsync()).localUri!;
}
