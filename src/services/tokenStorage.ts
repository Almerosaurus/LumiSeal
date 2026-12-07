import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'lumiseal.refresh-token';
let volatileWebToken: string | null = null;

export async function getStoredRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(REFRESH_TOKEN_KEY) ?? volatileWebToken;
    } catch {
      return volatileWebToken;
    }
  }
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function storeRefreshToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    volatileWebToken = token;
    try {
      globalThis.localStorage?.setItem(REFRESH_TOKEN_KEY, token);
    } catch {
      // The in-memory fallback keeps the current web session functional.
    }
    return;
  }
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

export async function deleteStoredRefreshToken(): Promise<void> {
  volatileWebToken = null;
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // Nothing else is required for the in-memory fallback.
    }
    return;
  }
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}
