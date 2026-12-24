/**
 * How the map can look. All of them are ready-made styles from Mapbox.
 * Satellite (satellite-streets-v12) needs a Mapbox account with a payment method. Without one, Mapbox refuses
 * every satellite picture (error 429, checked in December 2026), and the map has only roads and names.
 */
export const LOOKS = {
  dark: 'mapbox://styles/mapbox/dark-v11',
  night: 'mapbox://styles/mapbox/navigation-night-v1',
  color: 'mapbox://styles/mapbox/outdoors-v12',
};
export type Look = keyof typeof LOOKS;
