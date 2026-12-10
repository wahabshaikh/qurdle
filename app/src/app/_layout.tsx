import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Amiri_400Regular, Amiri_700Bold } from '@expo-google-fonts/amiri';
import { Fraunces_800ExtraBold } from '@expo-google-fonts/fraunces';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { AppProvider, useApp } from '../lib/store';
import { currentStreak } from '../lib/game';
import { scheduleReminders, setupNotifications } from '../lib/reminders';
import { setHapticsEnabled } from '../lib/haptics';
import { prefetchAudio } from '../lib/audio';
import { upcomingAudio } from '../lib/quran';

SplashScreen.preventAutoHideAsync().catch(() => {});
setupNotifications();

function Background() {
  const { today, settings, data, colors } = useApp();
  const playedToday = data.day === today && !!data.game?.done;
  const streak = currentStreak(data.stats, today);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  useEffect(() => setHapticsEnabled(settings.haptics), [settings.haptics]);

  useEffect(() => {
    scheduleReminders({
      enabled: settings.reminder, hour: settings.reminderHour, minute: settings.reminderMinute, playedToday, streak,
    });
  }, [settings.reminder, settings.reminderHour, settings.reminderMinute, playedToday, streak, today]);

  // Save the next few days' recitations so the result card plays them offline.
  useEffect(() => {
    if (Platform.OS !== 'web') prefetchAudio(upcomingAudio(3));
  }, [today]);

  return null;
}

function Nav() {
  const { colors, dark } = useApp();
  const sheet = {
    presentation: 'formSheet' as const,
    headerShown: false,
    sheetGrabberVisible: true,
    sheetCornerRadius: 22,
    contentStyle: { backgroundColor: colors.surface },
  };
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Background />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="help" options={{ ...sheet, sheetAllowedDetents: [0.92] }} />
        <Stack.Screen name="result" options={{ ...sheet, sheetAllowedDetents: [0.92] }} />
        <Stack.Screen name="stats" options={{ ...sheet, sheetAllowedDetents: [0.62, 0.92] }} />
        <Stack.Screen name="settings" options={{ ...sheet, sheetAllowedDetents: [0.92] }} />
        <Stack.Screen name="archive" options={{ ...sheet, sheetAllowedDetents: [0.92] }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Amiri_400Regular, Amiri_700Bold, Fraunces_800ExtraBold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
  });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Nav />
      </AppProvider>
    </SafeAreaProvider>
  );
}
