import { fireEvent, render, screen } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import WelcomeScreen from '@/app/index';
import { lumisealLightTheme } from '@/theme';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock('react-native-safe-area-context', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const defaultInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  const SafeAreaInsetsContext = React.createContext(defaultInsets);
  return {
    SafeAreaView: View,
    SafeAreaProvider: View,
    SafeAreaInsetsContext,
    useSafeAreaInsets: () => defaultInsets,
  };
});

describe('WelcomeScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
  });

  it(
    'renders brand copy and navigates to /(tabs) when Mulai Belajar is pressed',
    async () => {
      await render(
        <PaperProvider
          theme={lumisealLightTheme}
          settings={{ icon: () => null }}>
          <WelcomeScreen />
        </PaperProvider>
      );

      expect(screen.getByText('LumiSeal')).toBeTruthy();
      expect(
        screen.getByText('Belajar lebih dalam dengan cara mengajari Lumi')
      ).toBeTruthy();

      await fireEvent.press(screen.getByText('Mulai Belajar'));
      expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
    },
    15000
  );
});
