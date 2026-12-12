import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import PremiumScreen from '@/app/premium';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => {
  const actual = jest.requireActual('expo-router');
  return {
    ...actual,
    useRouter: () => ({
      push: mockPush,
      back: mockBack,
      replace: jest.fn(),
    }),
  };
});

async function renderPremium() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 640 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <PaperProvider>
        <PremiumScreen />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

describe('PremiumScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockBack.mockClear();
    useSubscriptionStore.getState().resetSubscription();
  });

  test('shows plan choices and routes to checkout for Free users', async () => {
    const screen = await renderPremium();

    expect(
      screen.getByText('Belajar Lebih Dalam Bersama Lumi Pro')
    ).toBeTruthy();
    expect(screen.getByText('Lumi Pro Tahunan')).toBeTruthy();
    expect(screen.getByText('Lumi Pro Bulanan')).toBeTruthy();
    expect(screen.getByText('Perbandingan Fitur')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Lumi Pro Bulanan'));
    await fireEvent.press(
      screen.getByText(/Lanjut ke Pembayaran • Rp 29\.000/)
    );

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/checkout',
      params: { planId: 'pro_monthly' },
    });
  });

  test('shows active Pro details, invoice history, and demo reset action', async () => {
    useSubscriptionStore.getState().bindUser('user-pro');
    useSubscriptionStore
      .getState()
      .activatePrototypePlan('pro_yearly', 'qris');

    const screen = await renderPremium();

    expect(
      screen.getByText('Kamu Sudah Menjadi Anggota Lumi Pro')
    ).toBeTruthy();
    expect(screen.getByText('Riwayat Simulasi Pembayaran')).toBeTruthy();
    expect(screen.getByText('Lunas')).toBeTruthy();

    await fireEvent.press(screen.getByText('Mode Demo: Reset ke Paket Gratis'));
    expect(useSubscriptionStore.getState().subscription.tier).toBe('free');
  });
});
