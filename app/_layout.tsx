import { Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree';
import { Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TestSpeedRunner } from '@/session/TestSpeedRunner';
import { ClutchProvider, useClutch } from '@/state/ClutchProvider';
import { colors } from '@/theme';
import { NoticeBanner } from '@/ui/Notice';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { ready } = useClutch();
  const [fontsLoaded] = useFonts({ Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Gabarito_700Bold, Gabarito_800ExtraBold });
  const show = ready && fontsLoaded;

  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);

  if (!show) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white }, animation: 'fade' }}>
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
      <ClutchProvider>
        <Shell />
      </ClutchProvider>
    </SafeAreaProvider>
  );
}
