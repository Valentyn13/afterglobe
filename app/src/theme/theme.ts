import type { TextStyle } from 'react-native';

/** Dark only. There is no light design. Names and values come from the design file. */
export const colors = {
  background: '#05080F',
  surface: '#11151D',
  /** Sheets over the globe. */
  surfaceOverGlobe: 'rgba(17, 21, 29, 0.96)',
  surfaceRaised: '#1E242F',
  separator: '#2B323E',
  textPrimary: '#FFFFFF',
  textSecondary: '#AEB6C4',
  quietIcon: '#7E8798',
  /** Only for kept memories. Never for a selected answer. */
  kept: '#FFB547',
  keptTint: 'rgba(255, 181, 71, 0.12)',
  onKept: '#1B1204',
  danger: '#FF6961',
  white: '#FFFFFF',
  onWhite: '#0B0E14',
  glass: 'rgba(26, 33, 46, 0.78)',
  glassEdge: 'rgba(255, 255, 255, 0.16)',
  tabBar: 'rgba(23, 28, 38, 0.94)',
  selectedTab: 'rgba(255, 255, 255, 0.14)',
  phoneDot: 'rgba(51, 64, 90, 0.82)',
  phoneDotEdge: 'rgba(255, 255, 255, 0.55)',
  /** Behind the names of towns on the globe. */
  nameShade: 'rgba(5, 8, 15, 0.8)',
  selectedSegment: '#5C6373',
  switchOn: '#30D158',
  switchOff: '#525761',
  track: 'rgba(255, 255, 255, 0.26)',
  emptyTick: 'rgba(5, 8, 15, 0.25)',
  emptyTickEdge: 'rgba(255, 255, 255, 0.45)',
  /** Inside the circle of a hidden area. */
  circle: 'rgba(255, 255, 255, 0.16)',
  dim: 'rgba(0, 0, 0, 0.58)',
  moreShade: 'rgba(0, 0, 0, 0.5)',
  skyLow: '#17325E',
  skyHigh: '#1B3F86',
} as const;

/** The light around a kept photo on onboarding 7. */
export const keptGlow =
  'radial-gradient(circle closest-side, rgba(255, 181, 71, 0.62) 0%, rgba(255, 181, 71, 0.34) 35%, rgba(255, 181, 71, 0.09) 70%, rgba(255, 181, 71, 0) 100%)';

// Each weight is its own font file, so there is no fontWeight. Android would make the bold ones bolder.
const inter = { regular: 'Inter-Regular', semiBold: 'Inter-SemiBold', bold: 'Inter-Bold' };

export const type = {
  appName: { fontFamily: 'SchibstedGrotesk-Bold', fontSize: 26, lineHeight: 32, letterSpacing: -0.39 },
  largeTitle: { fontFamily: inter.bold, fontSize: 32, lineHeight: 39, letterSpacing: -0.7 },
  title: { fontFamily: inter.bold, fontSize: 21, lineHeight: 26, letterSpacing: -0.38 },
  headline: { fontFamily: inter.semiBold, fontSize: 16, lineHeight: 22, letterSpacing: -0.22 },
  body: { fontFamily: inter.regular, fontSize: 16, lineHeight: 22, letterSpacing: -0.19 },
  subhead: { fontFamily: inter.regular, fontSize: 14.5, lineHeight: 20, letterSpacing: -0.13 },
  subheadStrong: { fontFamily: inter.semiBold, fontSize: 14.5, lineHeight: 20, letterSpacing: -0.13 },
  footnote: { fontFamily: inter.regular, fontSize: 13, lineHeight: 18, letterSpacing: -0.05 },
  footnoteStrong: { fontFamily: inter.semiBold, fontSize: 13, lineHeight: 18, letterSpacing: -0.05 },
  small: { fontFamily: inter.semiBold, fontSize: 11, lineHeight: 14, letterSpacing: 0 },
} satisfies Record<string, TextStyle>;

export const radius = { photo: 12, card: 16, answerPhoto: 18, notice: 22, newCard: 28, sheet: 32, bottomSheet: 40, round: 999 };

/** Side margins: 24 on first-launch screens, 16 elsewhere. */
export const margin = { firstLaunch: 24, screen: 16 };

/** Around white marks, so they also show on a light map. */
export const markShade = '0 0 4px rgba(0, 0, 0, 0.7)';

/** The smallest area that is easy to tap. */
export const TOUCH = 44;
