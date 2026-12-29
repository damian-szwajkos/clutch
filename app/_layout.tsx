import { Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree';
import { Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TestSpeedRunner } from '@/session/TestSpeedRunner';
import { ClutchProvider, useClutch } from '@/state/ClutchProvider';
import { ThemeProvider, useTheme } from '@/ui/theme';
import { NoticeBanner } from '@/ui/Notice';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { theme, colors, loadTheme } = useTheme();
  const { ready } = useClutch();
  const [fontsLoaded] = useFonts({ Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Gabarito_700Bold, Gabarito_800ExtraBold });
  const [themeLoaded, setThemeLoaded] = useState(false);
  const show = ready && fontsLoaded && themeLoaded;

  // The database is ready then, so the first screen already has the right colours.
  useEffect(() => {
    if (ready) loadTheme().finally(() => setThemeLoaded(true));
  }, [ready, loadTheme]);

  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);

  if (!show) return null;
  return (
    <>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface }, animation: 'fade' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="start" options={{ gestureEnabled: false }} />
        <Stack.Screen name="focus" options={{ gestureEnabled: false }} />
        <Stack.Screen name="reward" options={{ gestureEnabled: false }} />
        <Stack.Screen name="hatch" options={{ gestureEnabled: false }} />
        <Stack.Screen name="evolve" options={{ gestureEnabled: false }} />
        <Stack.Screen name="custom/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="block-list" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="setup" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="backup" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dev" options={{ animation: 'slide_from_right' }} />
      </Stack>
      <NoticeBanner />
      {__DEV__ ? <TestSpeedRunner /> : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ClutchProvider>
          <Shell />
        </ClutchProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
