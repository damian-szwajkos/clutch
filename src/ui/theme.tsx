import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { StyleSheet } from 'react-native';
import { getSetting, setSetting } from '@/db/repo';
import { darkColors, lightColors, THEMES, type Colors, type ThemeName } from '@/theme';

type Ctx = {
  /** The user's choice. Light until it is loaded or chosen. */
  theme: ThemeName;
  colors: Colors;
  setTheme: (theme: ThemeName) => void;
  loadTheme: () => Promise<void>;
};

const COLORS: Record<ThemeName, Colors> = { light: lightColors, dark: darkColors };

const ThemeContext = createContext<Ctx | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [theme, setName] = useState<ThemeName>('light');

  const setTheme = useCallback((next: ThemeName) => {
    setName(next);
    void setSetting('theme', next);
  }, []);

  const loadTheme = useCallback(async () => {
    const saved = await getSetting('theme');
    setName(THEMES.find((name) => name === saved) ?? 'light');
  }, []);

  const value = useMemo(
    () => ({ theme, colors: COLORS[theme], setTheme, loadTheme }),
    [theme, setTheme, loadTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** One theme for a part of the screen, whatever the user chose. For things that lie on a picture. */
export function FixedTheme({ name, children }: PropsWithChildren<{ name: ThemeName }>) {
  const chosen = useTheme();
  const value = useMemo(() => ({ ...chosen, theme: name, colors: COLORS[name] }), [chosen, name]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Ctx {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme outside ThemeProvider');
  return ctx;
}

export const useColors = (): Colors => useTheme().colors;

type Styles = Parameters<typeof StyleSheet.create>[0];

/** Styles that use colours. Each set is made once per theme. */
export function makeStyles<S extends Styles>(create: (colors: Colors) => S & Styles): () => Readonly<S> {
  const made = new Map<Colors, Readonly<S>>();
  return function useStyles() {
    const colors = useColors();
    const known = made.get(colors);
    if (known) return known;
    const fresh = StyleSheet.create<S>(create(colors));
    made.set(colors, fresh);
    return fresh;
  };
}
