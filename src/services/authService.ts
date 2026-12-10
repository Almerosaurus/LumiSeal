import type { AuthResponse, AuthUser } from '@/types';
import { postJson, requestJson } from './apiClient';
import {
  parseAuthResponse,
  parseOkResponse,
  parseProfileResponse,
  parseUserResponse,
} from './validators';

export function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return postJson<AuthResponse>('/auth/login', input, {
    auth: false,
    validate: parseAuthResponse,
  });
}

export function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return postJson<AuthResponse>('/auth/register', input, {
    auth: false,
    validate: parseAuthResponse,
  });
}

export function refreshSession(refreshToken: string): Promise<AuthResponse> {
  return postJson<AuthResponse>(
    '/auth/refresh',
    { refreshToken },
    { auth: false, validate: parseAuthResponse }
  );
}

export function logout(refreshToken: string): Promise<{ ok: true }> {
  return postJson<{ ok: true }>(
    '/auth/logout',
    { refreshToken },
    { auth: false, validate: parseOkResponse }
  );
}

export function getCurrentUser(): Promise<{ user: AuthUser }> {
  return requestJson<{ user: AuthUser }>('/auth/me', {
    validate: parseUserResponse,
  });
}

export function getProfile(): Promise<{ profile: AuthUser }> {
  return requestJson<{ profile: AuthUser }>('/profile', {
    validate: parseProfileResponse,
  });
}

export function updateProfile(input: {
  name?: string;
  role?: string;
  bio?: string;
  ruasUserId?: string | null;
}): Promise<{ profile: AuthUser }> {
  return requestJson<{ profile: AuthUser }>('/profile', {
    method: 'PATCH',
    body: input,
    validate: parseProfileResponse,
  });
}
