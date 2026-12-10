import type { ChatMessage, LearningSession, SessionRequest } from '@/types';

const DEFAULT_API_URL = 'https://navyseal.stei.site/api';
const REQUEST_TIMEOUT_MS = 10000;

export type ApiErrorKind =
  | 'timeout'
  | 'network'
  | 'http'
  | 'server'
  | 'validation'
  | 'auth';

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function parseRetryAfterHeader(value: string | null): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const numeric = Number(trimmed);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.ceil(numeric);
  }
  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    return Math.max(0, Math.ceil((parsedDate - Date.now()) / 1000));
  }
  return undefined;
}

export interface ApiRequestOptions<TResponse> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  timeoutMs?: number;
  validate?: (value: unknown) => TResponse;
}

interface ApiAuthHandlers {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string>;
}

let authHandlers: ApiAuthHandlers = {
  getAccessToken: () => null,
  refreshAccessToken: async () => {
    throw new ApiError('auth', 'Sesi autentikasi tidak tersedia.');
  },
};

export function configureApiAuth(handlers: ApiAuthHandlers): void {
  authHandlers = handlers;
}

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_URL;
  return base.replace(/\/+$/, '');
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === 'string' && body.error.trim()) {
      return body.error;
    }
  } catch {
    // The status-based message below is sufficient for non-JSON error bodies.
  }
  return `Permintaan gagal dengan status HTTP ${response.status}.`;
}

export async function requestJson<TResponse>(
  path: string,
  options: ApiRequestOptions<TResponse> = {},
  canRefresh = true
): Promise<TResponse> {
  const {
    method = 'GET',
    body,
    auth = true,
    timeoutMs = REQUEST_TIMEOUT_MS,
    validate,
  } = options;
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const accessToken = auth ? authHandlers.getAccessToken() : null;
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    if (response.status === 401 && auth && canRefresh) {
      try {
        await authHandlers.refreshAccessToken();
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(
          'network',
          error instanceof Error
            ? error.message
            : 'Refresh sesi tidak dapat dilakukan.'
        );
      }
      return await requestJson(path, options, false);
    }

    if (!response.ok) {
      const message = await readErrorMessage(response);
      const retryAfterSeconds = parseRetryAfterHeader(
        response.headers?.get?.('retry-after') ?? null
      );
      if (response.status === 401) {
        throw new ApiError('auth', message, response.status, retryAfterSeconds);
      }
      if (response.status >= 500) {
        throw new ApiError('server', message, response.status, retryAfterSeconds);
      }
      throw new ApiError('http', message, response.status, retryAfterSeconds);
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new ApiError(
        'validation',
        'Server mengembalikan respons yang bukan JSON valid.'
      );
    }

    if (!validate) {
      return data as TResponse;
    }
    try {
      return validate(data);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        'validation',
        error instanceof Error
          ? error.message
          : 'Struktur respons server tidak valid.'
      );
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (didTimeout) {
      throw new ApiError(
        'timeout',
        `Server tidak merespons dalam ${Math.max(1, Math.round(timeoutMs / 1000))} detik.`
      );
    }
    throw new ApiError(
      'network',
      error instanceof Error && error.message
        ? `Tidak dapat terhubung ke API: ${error.message}`
        : 'Tidak dapat terhubung ke API.'
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function postJson<TResponse>(
  path: string,
  payload: unknown,
  options: Omit<ApiRequestOptions<TResponse>, 'method' | 'body'> = {}
): Promise<TResponse> {
  return requestJson<TResponse>(path, {
    ...options,
    method: 'POST',
    body: payload,
  });
}

export function toSessionRequest(
  session: LearningSession,
  messages: ChatMessage[]
): SessionRequest {
  return {
    session: {
      id: session.id,
      topic: session.topic,
      objectives: session.objectives,
      difficulty: session.difficulty,
    },
    messages,
  };
}

export function shouldUseLocalFallback(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    ['timeout', 'network', 'server', 'validation'].includes(error.kind)
  );
}
