import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import WelcomeScreen from '@/app/index';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

describe('WelcomeScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
  });

  test('shows the product introduction and enters the main tabs', async () => {
    const screen = await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 360, height: 640 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}>
        <PaperProvider>
          <WelcomeScreen />
        </PaperProvider>
      </SafeAreaProvider>
    );

    expect(screen.getByText('LumiSeal')).toBeTruthy();
    await fireEvent.press(screen.getByText('Mulai Belajar'));

    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
  });
});
