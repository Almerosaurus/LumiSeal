import { render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EntryScreen from '@/app/index';
import { useAuthStore } from '@/store/useAuthStore';

const mockRedirect = jest.fn();

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));

async function renderEntry() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 640 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <PaperProvider>
        <EntryScreen />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

describe('EntryScreen', () => {
  beforeEach(() => {
    mockRedirect.mockClear();
    useAuthStore.setState({ status: 'restoring', error: null });
  });

  test('shows restoration loading', async () => {
    const screen = await renderEntry();
    expect(screen.getByText('Memulihkan sesi LumiSeal...')).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test('redirects signed-out users to login', async () => {
    useAuthStore.setState({ status: 'signedOut' });
    await renderEntry();
    expect(mockRedirect).toHaveBeenCalledWith('/login');
  });

  test('redirects signed-in users to main tabs', async () => {
    useAuthStore.setState({ status: 'signedIn' });
    await renderEntry();
    expect(mockRedirect).toHaveBeenCalledWith('/(tabs)');
  });
});
