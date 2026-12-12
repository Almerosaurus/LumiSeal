import { useThemeStore } from '@/store/useThemeStore';
import { darkColors, lightColors, resolveIsDark } from '@/theme';

describe('theme store & palette resolution', () => {
  beforeEach(() => {
    useThemeStore.setState({ preference: 'system' });
  });

  test('resolves dark mode properly for system, light, and dark preferences', () => {
    expect(resolveIsDark('system', 'dark')).toBe(true);
    expect(resolveIsDark('system', 'light')).toBe(false);
    expect(resolveIsDark('system', null)).toBe(false);
    expect(resolveIsDark('dark', 'light')).toBe(true);
    expect(resolveIsDark('light', 'dark')).toBe(false);
  });

  test('updates persisted preference state', () => {
    useThemeStore.getState().setPreference('dark');
    expect(useThemeStore.getState().preference).toBe('dark');
    useThemeStore.getState().setPreference('light');
    expect(useThemeStore.getState().preference).toBe('light');
  });

  test('provides distinct Ocean & Coral light and dark palettes', () => {
    expect(lightColors.background).not.toBe(darkColors.background);
    expect(lightColors.primary).toBeTruthy();
    expect(darkColors.primary).toBeTruthy();
    expect(lightColors.proAccent).toBeTruthy();
    expect(darkColors.proAccent).toBeTruthy();
  });
});
