import { useColorScheme } from 'react-native';
import { useThemeStore } from '@/store/useThemeStore';
import {
  darkColors,
  lightColors,
  lumisealDarkTheme,
  lumisealLightTheme,
  navDarkTheme,
  navLightTheme,
  type AppColors,
} from './tokens';
import type { MD3Theme } from 'react-native-paper';
import type { Theme } from 'expo-router';
import type { ThemePreference } from '@/types';

export interface ResolvedAppTheme {
  colors: AppColors;
  isDark: boolean;
  paperTheme: MD3Theme;
  navTheme: Theme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

export function resolveIsDark(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined
): boolean {
  if (preference === 'dark') return true;
  if (preference === 'light') return false;
  return systemScheme === 'dark';
}

export function useAppTheme(): ResolvedAppTheme {
  const systemScheme = useColorScheme();
  const preference = useThemeStore((state) => state.preference);
  const setPreference = useThemeStore((state) => state.setPreference);
  const isDark = resolveIsDark(preference, systemScheme);

  return {
    colors: isDark ? darkColors : lightColors,
    isDark,
    paperTheme: isDark ? lumisealDarkTheme : lumisealLightTheme,
    navTheme: isDark ? navDarkTheme : navLightTheme,
    preference,
    setPreference,
  };
}
