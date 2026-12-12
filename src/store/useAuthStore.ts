import { create } from 'zustand';
import {
  login as loginRequest,
  logout as logoutRequest,
  refreshSession,
  register as registerRequest,
} from '@/services/authService';
import { ApiError, configureApiAuth } from '@/services/apiClient';
import { clearRuasCache } from '@/services/ruasService';
import { clearTrainTrackerCache } from '@/services/trainTrackerService';
import {
  deleteStoredRefreshToken,
  getStoredRefreshToken,
  storeRefreshToken,
} from '@/services/tokenStorage';
import { useLearningStore } from '@/store/useLearningStore';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';
import type { AuthResponse, AuthUser } from '@/types';

export type AuthStatus = 'restoring' | 'signedOut' | 'signedIn';

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  isSubmitting: boolean;
  error: string | null;
  restoreSession: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (
    name: string,
    email: string,
    password: string
  ) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshAccessToken: () => Promise<string>;
  clearError: () => void;
}

let refreshPromise: Promise<string> | null = null;
let authEpoch = 0;

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function clearLocalSession(): Promise<void> {
  authEpoch += 1;
  refreshPromise = null;
  try {
    await deleteStoredRefreshToken();
  } catch {
    // In-memory state and cached user data must still be cleared on logout.
  } finally {
    void clearRuasCache();
    void clearTrainTrackerCache();
    useLearningStore.getState().resetUserData();
    useSubscriptionStore.getState().resetSubscription();
    useAuthStore.setState({
      status: 'signedOut',
      user: null,
      accessToken: null,
      isSubmitting: false,
    });
  }
}

async function acceptAuthResponse(
  response: AuthResponse,
  operationEpoch: number
): Promise<void> {
  if (operationEpoch !== authEpoch) {
    throw new ApiError('auth', 'Operasi autentikasi sudah tidak berlaku.', 401);
  }
  await storeRefreshToken(response.tokens.refreshToken);
  if (operationEpoch !== authEpoch) {
    throw new ApiError('auth', 'Operasi autentikasi sudah tidak berlaku.', 401);
  }
  useAuthStore.setState({
    status: 'signedIn',
    user: response.user,
    accessToken: response.tokens.accessToken,
    error: null,
  });
  useSubscriptionStore.getState().bindUser(response.user.id);
  await useLearningStore.getState().hydrateUserData(response.user);
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'restoring',
  user: null,
  accessToken: null,
  isSubmitting: false,
  error: null,

  restoreSession: async () => {
    const operationEpoch = authEpoch;
    set({ status: 'restoring', error: null });
    try {
      const refreshToken = await getStoredRefreshToken();
      if (operationEpoch !== authEpoch) return;
      if (!refreshToken) {
        set({ status: 'signedOut', user: null, accessToken: null });
        return;
      }

      await get().refreshAccessToken();
      const user = get().user;
      if (user && operationEpoch === authEpoch) {
        useSubscriptionStore.getState().bindUser(user.id);
        await useLearningStore.getState().hydrateUserData(user);
      }
    } catch (error) {
      if (operationEpoch === authEpoch) {
        set({
          status: 'signedOut',
          error: errorMessage(error, 'Sesi tidak dapat dipulihkan.'),
        });
      }
    }
  },

  signIn: async (email, password) => {
    const operationEpoch = ++authEpoch;
    set({ isSubmitting: true, error: null });
    try {
      const response = await loginRequest({ email, password });
      await acceptAuthResponse(response, operationEpoch);
      if (operationEpoch === authEpoch) set({ isSubmitting: false });
      return operationEpoch === authEpoch;
    } catch (error) {
      if (operationEpoch === authEpoch) {
        set({
          isSubmitting: false,
          status: 'signedOut',
          error: errorMessage(error, 'Login gagal. Periksa email dan password.'),
        });
      }
      return false;
    }
  },

  signUp: async (name, email, password) => {
    const operationEpoch = ++authEpoch;
    set({ isSubmitting: true, error: null });
    try {
      const response = await registerRequest({ name, email, password });
      await acceptAuthResponse(response, operationEpoch);
      if (operationEpoch === authEpoch) set({ isSubmitting: false });
      return operationEpoch === authEpoch;
    } catch (error) {
      if (operationEpoch === authEpoch) {
        set({
          isSubmitting: false,
          status: 'signedOut',
          error: errorMessage(error, 'Registrasi gagal. Coba kembali.'),
        });
      }
      return false;
    }
  },

  signOut: async () => {
    authEpoch += 1;
    set({ isSubmitting: true, error: null });
    try {
      const refreshToken = await getStoredRefreshToken();
      if (refreshToken) await logoutRequest(refreshToken);
    } catch {
      // Local logout must still succeed if storage or the server is unavailable.
    } finally {
      await clearLocalSession();
    }
  },

  refreshAccessToken: () => {
    if (refreshPromise) return refreshPromise;
    const operationEpoch = authEpoch;

    const operation = (async () => {
      try {
        const refreshToken = await getStoredRefreshToken();
        if (operationEpoch !== authEpoch) {
          throw new ApiError('auth', 'Sesi autentikasi sudah berubah.', 401);
        }
        if (!refreshToken) {
          await clearLocalSession();
          throw new ApiError('auth', 'Silakan login untuk melanjutkan.', 401);
        }

        const response = await refreshSession(refreshToken);
        if (operationEpoch !== authEpoch) {
          throw new ApiError('auth', 'Sesi autentikasi sudah berubah.', 401);
        }
        await storeRefreshToken(response.tokens.refreshToken);
        if (operationEpoch !== authEpoch) {
          throw new ApiError('auth', 'Sesi autentikasi sudah berubah.', 401);
        }
        set({
          status: 'signedIn',
          user: response.user,
          accessToken: response.tokens.accessToken,
          error: null,
        });
        return response.tokens.accessToken;
      } catch (error) {
        if (operationEpoch !== authEpoch) throw error;
        if (error instanceof ApiError && error.kind === 'auth') {
          await clearLocalSession();
        } else {
          set({ error: errorMessage(error, 'Refresh token gagal.') });
        }
        throw error;
      }
    })();

    refreshPromise = operation;
    return operation.finally(() => {
      if (refreshPromise === operation) refreshPromise = null;
    });
  },

  clearError: () => set({ error: null }),
}));

configureApiAuth({
  getAccessToken: () => useAuthStore.getState().accessToken,
  refreshAccessToken: () => useAuthStore.getState().refreshAccessToken(),
});
