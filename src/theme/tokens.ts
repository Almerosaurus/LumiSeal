import { Platform } from 'react-native';
import type { Theme } from 'expo-router';
import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

export interface AppColors {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primaryContainer: string;
  onPrimary: string;
  onPrimaryContainer: string;

  secondary: string;
  secondaryContainer: string;
  onSecondary: string;
  onSecondaryContainer: string;

  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceVariant: string;
  outline: string;
  outlineVariant: string;

  text: string;
  textSecondary: string;
  textMuted: string;

  success: string;
  successContainer: string;
  onSuccessContainer: string;
  warning: string;
  warningContainer: string;
  error: string;
  errorContainer: string;

  proAccent: string;
  proContainer: string;
  onProContainer: string;

  mascotBody: string;
  mascotBelly: string;
  mascotNose: string;
  mascotCheek: string;
  shadow: string;
  overlay: string;

  heroGradient: readonly [string, string, string];
  proGradient: readonly [string, string, string];
}

export const lightColors: AppColors = {
  primary: '#0D6376',
  primaryDark: '#08414E',
  primaryLight: '#17859B',
  primaryContainer: '#D6EFF4',
  onPrimary: '#FFFFFF',
  onPrimaryContainer: '#08323D',

  secondary: '#E2725B',
  secondaryContainer: '#FCE7E1',
  onSecondary: '#FFFFFF',
  onSecondaryContainer: '#5C2214',

  background: '#F4F8FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceVariant: '#E9F2F5',
  outline: '#C7D6DC',
  outlineVariant: '#DFEAEE',

  text: '#10252B',
  textSecondary: '#476068',
  textMuted: '#647C84',

  success: '#15805A',
  successContainer: '#D9F5EA',
  onSuccessContainer: '#0E4E37',
  warning: '#B45309',
  warningContainer: '#FEF3C7',
  error: '#B91C1C',
  errorContainer: '#FEE2E2',

  proAccent: '#D97706',
  proContainer: '#FEF3C7',
  onProContainer: '#78350F',

  mascotBody: '#84A4B0',
  mascotBelly: '#EDF5F7',
  mascotNose: '#1A3640',
  mascotCheek: '#F4A190',
  shadow: '#08242C',
  overlay: 'rgba(8, 21, 26, 0.45)',

  heroGradient: ['#08414E', '#0D6376', '#18889E'],
  proGradient: ['#92400E', '#D97706', '#F59E0B'],
};

export const darkColors: AppColors = {
  primary: '#38B2C8',
  primaryDark: '#1E8A9E',
  primaryLight: '#67D1E3',
  primaryContainer: '#123A45',
  onPrimary: '#041B21',
  onPrimaryContainer: '#C7F0F7',

  secondary: '#F08A73',
  secondaryContainer: '#3D211B',
  onSecondary: '#230B06',
  onSecondaryContainer: '#FCD5CC',

  background: '#08151A',
  surface: '#0F222A',
  surfaceElevated: '#152D37',
  surfaceVariant: '#1A3642',
  outline: '#274652',
  outlineVariant: '#1C3540',

  text: '#ECF6F8',
  textSecondary: '#9FB6BE',
  textMuted: '#74909A',

  success: '#34D399',
  successContainer: '#0E3B2B',
  onSuccessContainer: '#A7F3D0',
  warning: '#FBBF24',
  warningContainer: '#3B2809',
  error: '#F87171',
  errorContainer: '#3F1515',

  proAccent: '#F59E0B',
  proContainer: '#3B2809',
  onProContainer: '#FDE68A',

  mascotBody: '#6C919E',
  mascotBelly: '#DCEAF0',
  mascotNose: '#0B1F27',
  mascotCheek: '#F08A73',
  shadow: '#000000',
  overlay: 'rgba(0, 0, 0, 0.65)',

  heroGradient: ['#0B3440', '#0E5263', '#136B7E'],
  proGradient: ['#78350F', '#B45309', '#D97706'],
};

export const colors = lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const typography = {
  display: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700' as const,
  },
  headline: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700' as const,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600' as const,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600' as const,
  },
} as const;

export const layout = {
  minTouchTarget: 48,
  maxContentWidth: 640,
  avatarSm: 32,
  avatarMd: 56,
  avatarLg: 96,
  avatarXl: 120,
  borderWidthThin: 1,
  borderWidthMedium: 1.5,
  progressBarHeight: 10,
} as const;

export const elevation = {
  none: 0,
  sm: 1,
  md: 3,
  lg: 6,
} as const;

export const lumisealLightTheme: MD3Theme = {
  ...MD3LightTheme,
  dark: false,
  colors: {
    ...MD3LightTheme.colors,
    primary: lightColors.primary,
    onPrimary: lightColors.onPrimary,
    primaryContainer: lightColors.primaryContainer,
    onPrimaryContainer: lightColors.onPrimaryContainer,
    secondary: lightColors.secondary,
    onSecondary: lightColors.onSecondary,
    secondaryContainer: lightColors.secondaryContainer,
    onSecondaryContainer: lightColors.onSecondaryContainer,
    background: lightColors.background,
    onBackground: lightColors.text,
    surface: lightColors.surface,
    onSurface: lightColors.text,
    surfaceVariant: lightColors.surfaceVariant,
    onSurfaceVariant: lightColors.textSecondary,
    outline: lightColors.outline,
    outlineVariant: lightColors.outlineVariant,
    error: lightColors.error,
    onError: lightColors.onPrimary,
    errorContainer: lightColors.errorContainer,
    onErrorContainer: lightColors.error,
  },
};

export const lumisealDarkTheme: MD3Theme = {
  ...MD3DarkTheme,
  dark: true,
  colors: {
    ...MD3DarkTheme.colors,
    primary: darkColors.primary,
    onPrimary: darkColors.onPrimary,
    primaryContainer: darkColors.primaryContainer,
    onPrimaryContainer: darkColors.onPrimaryContainer,
    secondary: darkColors.secondary,
    onSecondary: darkColors.onSecondary,
    secondaryContainer: darkColors.secondaryContainer,
    onSecondaryContainer: darkColors.onSecondaryContainer,
    background: darkColors.background,
    onBackground: darkColors.text,
    surface: darkColors.surface,
    onSurface: darkColors.text,
    surfaceVariant: darkColors.surfaceVariant,
    onSurfaceVariant: darkColors.textSecondary,
    outline: darkColors.outline,
    outlineVariant: darkColors.outlineVariant,
    error: darkColors.error,
    onError: darkColors.onPrimary,
    errorContainer: darkColors.errorContainer,
    onErrorContainer: darkColors.error,
  },
};

const WEB_FONT_STACK =
  'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"';

const navFonts: Theme['fonts'] = Platform.select({
  web: {
    regular: { fontFamily: WEB_FONT_STACK, fontWeight: '400' },
    medium: { fontFamily: WEB_FONT_STACK, fontWeight: '500' },
    bold: { fontFamily: WEB_FONT_STACK, fontWeight: '600' },
    heavy: { fontFamily: WEB_FONT_STACK, fontWeight: '700' },
  },
  ios: {
    regular: { fontFamily: 'System', fontWeight: '400' },
    medium: { fontFamily: 'System', fontWeight: '500' },
    bold: { fontFamily: 'System', fontWeight: '600' },
    heavy: { fontFamily: 'System', fontWeight: '700' },
  },
  default: {
    regular: { fontFamily: 'sans-serif', fontWeight: 'normal' },
    medium: { fontFamily: 'sans-serif-medium', fontWeight: 'normal' },
    bold: { fontFamily: 'sans-serif', fontWeight: '600' },
    heavy: { fontFamily: 'sans-serif', fontWeight: '700' },
  },
});

export const navLightTheme: Theme = {
  dark: false,
  colors: {
    primary: lightColors.primary,
    background: lightColors.background,
    card: lightColors.surface,
    text: lightColors.text,
    border: lightColors.outlineVariant,
    notification: lightColors.secondary,
  },
  fonts: navFonts,
};

export const navDarkTheme: Theme = {
  dark: true,
  colors: {
    primary: darkColors.primary,
    background: darkColors.background,
    card: darkColors.surface,
    text: darkColors.text,
    border: darkColors.outlineVariant,
    notification: darkColors.secondary,
  },
  fonts: navFonts,
};
