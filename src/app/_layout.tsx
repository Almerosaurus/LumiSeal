import { useEffect } from 'react';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/useAuthStore';
import { useLearningStore } from '@/store/useLearningStore';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';
import { useThemeStore } from '@/store/useThemeStore';
import { useAppTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const status = useAuthStore((state) => state.status);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const { colors, isDark, paperTheme, navTheme } = useAppTheme();

  useEffect(() => {
    void (async () => {
      try {
        await Promise.all([
          useThemeStore.persist.rehydrate(),
          useSubscriptionStore.persist.rehydrate(),
          useLearningStore.persist.rehydrate(),
        ]);
      } finally {
        await restoreSession();
      }
    })();
  }, [restoreSession]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(
      () => undefined
    );
  }, [colors.background]);

  useEffect(() => {
    if (status !== 'restoring') {
      void SplashScreen.hideAsync();
    }
  }, [status]);

  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <ThemeProvider value={navTheme}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}>
            <Stack.Screen name="index" />
            <Stack.Protected guard={status === 'signedIn'}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="create-session" />
              <Stack.Screen name="chat" />
              <Stack.Screen name="assessment" />
              <Stack.Screen
                name="premium"
                options={{ presentation: 'modal' }}
              />
              <Stack.Screen
                name="checkout"
                options={{ presentation: 'modal' }}
              />
            </Stack.Protected>
            <Stack.Protected guard={status === 'signedOut'}>
              <Stack.Screen name="login" />
              <Stack.Screen name="register" />
            </Stack.Protected>
          </Stack>
        </ThemeProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
