import { ApiError } from '@/services/apiClient';
import {
  login,
  logout,
  refreshSession,
  register,
} from '@/services/authService';
import {
  deleteStoredRefreshToken,
  getStoredRefreshToken,
  storeRefreshToken,
} from '@/services/tokenStorage';
import { useAuthStore } from '@/store/useAuthStore';
import type { AuthResponse } from '@/types';

const mockLearningActions = {
  hydrateUserData: jest.fn(),
  resetUserData: jest.fn(),
};

jest.mock('@/store/useLearningStore', () => ({
  useLearningStore: {
    getState: () => mockLearningActions,
  },
}));

jest.mock('@/services/authService', () => ({
  login: jest.fn(),
  logout: jest.fn(),
  refreshSession: jest.fn(),
  register: jest.fn(),
}));

jest.mock('@/services/tokenStorage', () => ({
  getStoredRefreshToken: jest.fn(),
  storeRefreshToken: jest.fn(),
  deleteStoredRefreshToken: jest.fn(),
}));

const mockedLogin = login as jest.MockedFunction<typeof login>;
const mockedRegister = register as jest.MockedFunction<typeof register>;
const mockedRefresh = refreshSession as jest.MockedFunction<typeof refreshSession>;
const mockedLogout = logout as jest.MockedFunction<typeof logout>;
const mockedGetToken = getStoredRefreshToken as jest.MockedFunction<
  typeof getStoredRefreshToken
>;
const mockedStoreToken = storeRefreshToken as jest.MockedFunction<
  typeof storeRefreshToken
>;
const mockedDeleteToken = deleteStoredRefreshToken as jest.MockedFunction<
  typeof deleteStoredRefreshToken
>;

function authResponse(accessToken: string, refreshToken: string): AuthResponse {
  return {
    user: {
      id: 'user-1',
      email: 'user@example.com',
      name: 'Pengajar',
      role: 'Pelajar',
      bio: '',
    },
    tokens: { accessToken, refreshToken },
  };
}

describe('auth store', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      status: 'restoring',
      user: null,
      accessToken: null,
      isSubmitting: false,
      error: null,
    });
    mockLearningActions.hydrateUserData.mockResolvedValue(true);
    mockedGetToken.mockResolvedValue('stored-refresh');
    mockedStoreToken.mockResolvedValue();
    mockedDeleteToken.mockResolvedValue();
    mockedLogout.mockResolvedValue({ ok: true });
  });

  test('signs in, stores only the refresh token durably, and hydrates user data', async () => {
    mockedLogin.mockResolvedValue(authResponse('access-1', 'refresh-1'));

    await expect(
      useAuthStore.getState().signIn('user@example.com', 'password')
    ).resolves.toBe(true);

    expect(mockedStoreToken).toHaveBeenCalledWith('refresh-1');
    expect(useAuthStore.getState()).toMatchObject({
      status: 'signedIn',
      accessToken: 'access-1',
      user: expect.objectContaining({ id: 'user-1' }),
    });
    expect(mockLearningActions.hydrateUserData).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'user-1' })
    );
  });

  test('registers a new account and enters the authenticated state', async () => {
    mockedRegister.mockResolvedValue(authResponse('access-new', 'refresh-new'));

    await expect(
      useAuthStore.getState().signUp('Pengajar', 'user@example.com', 'password')
    ).resolves.toBe(true);
    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(mockedStoreToken).toHaveBeenCalledWith('refresh-new');
  });

  test('restore without a refresh token enters signed-out state', async () => {
    mockedGetToken.mockResolvedValue(null);

    await useAuthStore.getState().restoreSession();

    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(mockedRefresh).not.toHaveBeenCalled();
  });

  test('refresh rotates tokens and returns the new access token', async () => {
    mockedRefresh.mockResolvedValue(authResponse('access-2', 'refresh-2'));

    await expect(useAuthStore.getState().refreshAccessToken()).resolves.toBe(
      'access-2'
    );
    expect(mockedRefresh).toHaveBeenCalledWith('stored-refresh');
    expect(mockedStoreToken).toHaveBeenCalledWith('refresh-2');
    expect(useAuthStore.getState().accessToken).toBe('access-2');
  });

  test('transient refresh failure preserves credentials and cached data', async () => {
    mockedRefresh.mockRejectedValue(new ApiError('network', 'Offline'));
    useAuthStore.setState({ status: 'signedIn', accessToken: 'access-old' });

    await expect(useAuthStore.getState().refreshAccessToken()).rejects.toMatchObject({
      kind: 'network',
    });
    expect(mockedDeleteToken).not.toHaveBeenCalled();
    expect(mockLearningActions.resetUserData).not.toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'signedIn',
      accessToken: 'access-old',
    });
  });

  test('failed refresh clears credentials and user-specific data only for auth rejection', async () => {
    mockedRefresh.mockRejectedValue(new ApiError('auth', 'Refresh expired', 401));

    await expect(useAuthStore.getState().refreshAccessToken()).rejects.toThrow(
      'Refresh expired'
    );
    expect(mockedDeleteToken).toHaveBeenCalled();
    expect(mockLearningActions.resetUserData).toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'signedOut',
      user: null,
      accessToken: null,
    });
  });

  test('an in-flight refresh cannot undo a later logout', async () => {
    let notifyStarted!: () => void;
    let finishRefresh!: (response: AuthResponse) => void;
    const started = new Promise<void>((resolve) => {
      notifyStarted = resolve;
    });
    mockedRefresh.mockImplementation(
      () =>
        new Promise<AuthResponse>((resolve) => {
          finishRefresh = resolve;
          notifyStarted();
        })
    );

    const refreshRequest = useAuthStore.getState().refreshAccessToken();
    const rejection = expect(refreshRequest).rejects.toMatchObject({ kind: 'auth' });
    await started;
    await useAuthStore.getState().signOut();
    finishRefresh(authResponse('access-late', 'refresh-late'));
    await rejection;

    expect(mockedStoreToken).not.toHaveBeenCalledWith('refresh-late');
    expect(useAuthStore.getState()).toMatchObject({
      status: 'signedOut',
      accessToken: null,
    });
  });

  test('SecureStore read failures do not hang restoration or local logout', async () => {
    mockedGetToken.mockRejectedValue(new Error('SecureStore unavailable'));

    await useAuthStore.getState().restoreSession();
    expect(useAuthStore.getState().status).toBe('signedOut');

    useAuthStore.setState({ status: 'signedIn', accessToken: 'access' });
    await useAuthStore.getState().signOut();
    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(mockedDeleteToken).toHaveBeenCalled();
  });

  test('logout clears local credentials even when the server is unavailable', async () => {
    mockedLogout.mockRejectedValue(new Error('Offline'));
    useAuthStore.setState({ status: 'signedIn', accessToken: 'access' });

    await useAuthStore.getState().signOut();

    expect(mockedDeleteToken).toHaveBeenCalled();
    expect(mockLearningActions.resetUserData).toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });
});
