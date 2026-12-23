import { useColorScheme } from 'react-native';

const light = {
  background: '#FFFFFF',
  text: '#16181A',
  muted: '#5F666B',
  line: '#DADEE1',
  accent: '#0B6E63',
  onAccent: '#FFFFFF',
  placeholder: '#EDEFF0',
  error: '#A3261B',
};

export const dark: typeof light = {
  background: '#101213',
  text: '#F0F2F3',
  muted: '#A0A8AD',
  line: '#2C3134',
  accent: '#5CC4B4',
  onAccent: '#0C1F1C',
  placeholder: '#1D2123',
  error: '#F2958B',
};

export type Colors = typeof light;
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);
export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 32 };
export const type = {
  title: { fontSize: 24, lineHeight: 30, fontWeight: '600' as const },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 22 },
  caption: { fontSize: 13, lineHeight: 18 },
};
