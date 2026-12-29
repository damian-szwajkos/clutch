/** Look and feel: the "Modern" concept. White, rounded tiles in calm colours, big friendly type. */
export const lightColors = {
  /** The page, sheets, and round parts that lie on a tile. */
  surface: '#ffffff',
  /** Main text. */
  ink: '#0c2f33',
  /** The same in every theme: marks and text on teal and on the night sky. */
  white: '#ffffff',
  orange: '#ff7a1f',
  /** Text on orange and on white, in every theme. */
  onAccent: '#0c2f33',
  /** Bars and switches. */
  teal: '#0b6f66',
  /** Teal behind white text. */
  tealTile: '#0b6f66',
  /** Tile colours. Each dragon kind has one, see content/dragons.ts. */
  apricot: '#ffc79a',
  apricotLight: '#ffe3cc',
  leaf: '#cfe59c',
  sky: '#c9e7f2',
  /** Quiet surfaces: tiles, unselected choices, secondary buttons. */
  soft: '#f1f5f3',
  /** The empty part of a progress bar. */
  track: '#dce7e3',
  /** Secondary text. */
  muted: '#4a6264',
  /** Forms not reached yet. */
  shadow: '#cdd5d4',
  /** Focus screen: a night sky with white text, in every theme. */
  night: '#0a2733',
  nightSoft: 'rgba(255,255,255,0.16)',
  scrim: 'rgba(5,24,31,0.62)',
} as const;

export type Colors = Record<keyof typeof lightColors, string>;
/** Colours a tile may have. */
export type TileColor = 'apricot' | 'leaf' | 'sky' | 'soft';

/** The same roles at night. Tiles keep their hue but go deep, so light text reads on them. */
export const darkColors: Colors = {
  ...lightColors,
  surface: '#0b1b24',
  ink: '#eaf4f2',
  teal: '#35b3a4',
  apricot: '#6b3f22',
  apricotLight: '#8a5634',
  leaf: '#3d5426',
  sky: '#1f4a5c',
  soft: '#162d38',
  track: '#2b4754',
  muted: '#a3babd',
  shadow: '#3a5561',
};

export const THEMES = ['light', 'dark'] as const;
export type ThemeName = (typeof THEMES)[number];

/** Font family names as registered in app/_layout.tsx. */
export const fonts = {
  title: 'Gabarito_800ExtraBold',
  heading: 'Gabarito_700Bold',
  body: 'Figtree_500Medium',
  bodySemi: 'Figtree_600SemiBold',
  bodyBold: 'Figtree_700Bold',
} as const;

/** Sizes only; Text adds the colour of the theme. Gabarito for titles, names, buttons and numbers. Figtree for everything you read, never below 14. */
export const type = {
  hero: { fontFamily: fonts.title, fontSize: 52, lineHeight: 56 },
  title: { fontFamily: fonts.title, fontSize: 40, lineHeight: 44 },
  headline: { fontFamily: fonts.title, fontSize: 32, lineHeight: 35 },
  heading: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 26 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  textBold: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
} as const;

export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;

export const radius = { bar: 20, choice: 22, tile: 28, sheet: 32 } as const;
