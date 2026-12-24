import { useRoom } from './useRoom';

/** How much room the picture of a first-launch screen has: all of the screen, or its left half on a phone on its side. */
export function usePictureRoom() {
  const { width, height, sideways, insets } = useRoom();
  return { width: sideways ? insets.left + (width - insets.left - insets.right) / 2 : width, height, sideways };
}
