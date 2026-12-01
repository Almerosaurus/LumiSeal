import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

export const colors = {
  primary: '#0F5C6E',
  primaryDark: '#0A3E4A',
  primaryContainer: '#D8EFF3',
  onPrimary: '#FFFFFF',
  onPrimaryContainer: '#08323D',

  secondary: '#E07A5F',
  secondaryContainer: '#FCE7E1',
  onSecondary: '#FFFFFF',
  onSecondaryContainer: '#5C2214',

  background: '#F6F9FA',
  surface: '#FFFFFF',
  surfaceVariant: '#EBF2F4',
  outline: '#CBD8DC',
  outlineVariant: '#E1EAED',

  text: '#10252B',
  textSecondary: '#4B636A',
  textMuted: '#637B82',

  success: '#1B7F5C',
  successContainer: '#DCF5EB',
  onSuccessContainer: '#0F513A',
  warning: '#B45309',
  warningContainer: '#FEF3C7',
  error: '#B91C1C',
  errorContainer: '#FEE2E2',

  mascotBody: '#8FAAB3',
  mascotBelly: '#EBF3F5',
  mascotNose: '#1E3A44',
  mascotCheek: '#F4A698',
  shadow: '#0A252B',
} as const;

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
  borderWidthThin: 1,
  borderWidthMedium: 1.5,
  progressBarHeight: 10,
} as const;

export const elevation = {
  none: 0,
  sm: 1,
  md: 2,
  lg: 4,
} as const;

export const lumisealLightTheme: MD3Theme = {
  ...MD3LightTheme,
  dark: false,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.onPrimary,
    primaryContainer: colors.primaryContainer,
    onPrimaryContainer: colors.onPrimaryContainer,
    secondary: colors.secondary,
    onSecondary: colors.onSecondary,
    secondaryContainer: colors.secondaryContainer,
    onSecondaryContainer: colors.onSecondaryContainer,
    background: colors.background,
    onBackground: colors.text,
    surface: colors.surface,
    onSurface: colors.text,
    surfaceVariant: colors.surfaceVariant,
    onSurfaceVariant: colors.textSecondary,
    outline: colors.outline,
    outlineVariant: colors.outlineVariant,
    error: colors.error,
    onError: colors.onPrimary,
    errorContainer: colors.errorContainer,
    onErrorContainer: colors.error,
  },
};
