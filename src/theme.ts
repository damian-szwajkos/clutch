/** Look and feel: the "Modern" concept. White, rounded tiles in calm colours, big friendly type. */
export const colors = {
  ink: '#0c2f33',
  white: '#ffffff',
  orange: '#ff7a1f',
  teal: '#0b6f66',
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
  /** Focus screen: a night sky with white text. */
  night: '#0a2733',
  nightSoft: 'rgba(255,255,255,0.16)',
  scrim: 'rgba(5,24,31,0.62)',
} as const;

/** Font family names as registered in app/_layout.tsx. */
export const fonts = {
  title: 'Gabarito_800ExtraBold',
  heading: 'Gabarito_700Bold',
  body: 'Figtree_500Medium',
  bodySemi: 'Figtree_600SemiBold',
  bodyBold: 'Figtree_700Bold',
} as const;

/** Gabarito for titles, names, buttons and numbers. Figtree for everything you read, never below 14. */
export const type = {
  hero: { fontFamily: fonts.title, fontSize: 52, lineHeight: 56, color: colors.ink },
  title: { fontFamily: fonts.title, fontSize: 40, lineHeight: 44, color: colors.ink },
  headline: { fontFamily: fonts.title, fontSize: 32, lineHeight: 35, color: colors.ink },
  heading: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 26, color: colors.ink },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.ink },
  textBold: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.ink },
  label: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.muted },
} as const;

export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;

export const radius = { bar: 20, choice: 22, tile: 28, sheet: 32 } as const;
