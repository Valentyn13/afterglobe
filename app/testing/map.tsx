import { forwardRef, useImperativeHandle } from 'react';
import { View } from 'react-native';

/** What the tests can change and check about the pretend map. */
export const map = { center: null as number[] | null, zoom: 2, asked: [] as number[], flights: [] as { centerCoordinate?: number[]; zoomLevel?: number; padding?: Record<string, number> }[], leaves: [] as object[] };

type Props = Record<string, unknown> & { children?: React.ReactNode };
const Host = (name: string) => name as unknown as React.ComponentType<Props>;

export const MapView = forwardRef((props: Props, ref) => {
  useImperativeHandle(ref, () => ({ getCenter: async () => map.center ?? map.asked, getZoom: async () => map.zoom, queryRenderedFeaturesInRect: async () => ({ features: map.leaves }) }));
  const MapHost = Host('MapView');
  return <MapHost {...props} />;
});
export const Camera = forwardRef(({ defaultSettings }: { defaultSettings: { centerCoordinate: number[] } }, ref) => {
  if (!map.asked.length) map.asked = defaultSettings.centerCoordinate;
  useImperativeHandle(ref, () => ({
    setCamera: (stop: (typeof map.flights)[number]) => {
      map.flights.push(stop);
      // When the user turns the phone, only the middle of the screen moves, not the globe.
      map.asked = stop.centerCoordinate ?? map.asked;
    },
  }));
  return <View />;
});
export const ShapeSource = forwardRef((props: Props, ref) => {
  useImperativeHandle(ref, () => ({ getClusterExpansionZoom: async () => 5, getClusterLeaves: async () => ({ features: map.leaves }) }));
  const Source = Host('ShapeSource');
  return <Source {...props} />;
});
export const Atmosphere = 'Atmosphere';
export const CircleLayer = 'CircleLayer';
export const SymbolLayer = 'SymbolLayer';
export const Images = 'Images';
