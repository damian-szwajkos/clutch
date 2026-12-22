import { Jersey10_400Regular } from '@expo-google-fonts/jersey-10';
import { Onest_400Regular, Onest_500Medium, Onest_700Bold } from '@expo-google-fonts/onest';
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
  const [fontsLoaded] = useFonts({ Jersey10_400Regular, Onest_400Regular, Onest_500Medium, Onest_700Bold });
  const show = ready && fontsLoaded;

  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);

  if (!show) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper }, animation: 'fade' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="start" options={{ gestureEnabled: false }} />
        <Stack.Screen name="focus" options={{ gestureEnabled: false }} />
        <Stack.Screen name="reward" options={{ gestureEnabled: false }} />
        <Stack.Screen name="hatch" options={{ gestureEnabled: false }} />
        <Stack.Screen name="evolve" options={{ gestureEnabled: false }} />
        <Stack.Screen name="custom/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="block-list" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="setup" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="backup" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dev" options={{ animation: 'slide_from_bottom' }} />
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
