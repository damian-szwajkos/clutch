/** Look and feel from the brief: a toy from 1997. */
export const colors = {
  ink: '#17203a',
  paper: '#e9eef3',
  sky: '#a9def0',
  orange: '#ff7a1f',
  orangeDark: '#cc4f12',
  teal: '#1fa596',
  tealDark: '#0d5a60',
  yellow: '#ffd34d',
  lcd: '#c6d4a4',
  lcdMid: '#8ea36a',
  lcdDim: '#5d7442',
  lcdInk: '#26341b',
  /** Focus screen: a night sky with pale text. */
  focusSky: '#0b2a36',
  focusInk: '#e9f0dc',
  white: '#ffffff',
  grey: '#9aa3b2',
} as const;

/** Font family names as registered in app/_layout.tsx. */
export const fonts = {
  pixel: 'Jersey10_400Regular',
  body: 'Onest_400Regular',
  bodyMedium: 'Onest_500Medium',
  bodyBold: 'Onest_700Bold',
} as const;

/** Jersey 10 sizes: titles, names, buttons and big numbers. Onest: 16 text, 14 labels, never below 13. */
export const type = {
  pixel29: { fontFamily: fonts.pixel, fontSize: 29, lineHeight: 30, color: colors.ink },
  pixel34: { fontFamily: fonts.pixel, fontSize: 34, lineHeight: 36, color: colors.ink },
  pixel44: { fontFamily: fonts.pixel, fontSize: 44, lineHeight: 46, color: colors.ink },
  pixel49: { fontFamily: fonts.pixel, fontSize: 49, lineHeight: 50, color: colors.ink },
  timer: { fontFamily: fonts.pixel, fontSize: 151, lineHeight: 140, color: colors.focusInk },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.ink },
  textBold: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.ink },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.ink },
} as const;

export const pixel = {
  /** Pixel border: 3 px ink line, corner pixels missing. */
  border: 3,
  /** Button: 5 px darker strip along the bottom, moves 3 px when pressed. */
  buttonStrip: 5,
  buttonPress: 3,
  buttonMinHeight: 56,
} as const;

export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;
