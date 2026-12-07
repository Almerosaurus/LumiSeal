import {
  ApiError,
  configureApiAuth,
  postJson,
  requestJson,
} from '@/services/apiClient';
import { parseStudentReply } from '@/services/validators';

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

const originalFetch = globalThis.fetch;
let mockedFetch: jest.MockedFunction<typeof fetch>;

describe('apiClient', () => {
  beforeEach(() => {
    mockedFetch = jest.fn();
    globalThis.fetch = mockedFetch;
    configureApiAuth({
      getAccessToken: () => null,
      refreshAccessToken: async () => {
        throw new Error('No session');
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  test('adds bearer authorization and validates a successful response', async () => {
    configureApiAuth({
      getAccessToken: () => 'access-token',
      refreshAccessToken: async () => 'unused',
    });
    mockedFetch.mockResolvedValue(
      jsonResponse(200, { text: 'Apa contohnya?', replyType: 'ask-example' })
    );

    await expect(
      postJson('/student/reply', { messages: [] }, {
        validate: parseStudentReply,
      })
    ).resolves.toEqual({ text: 'Apa contohnya?', replyType: 'ask-example' });

    expect(mockedFetch).toHaveBeenCalledWith(
      'https://navyseal.stei.site/api/student/reply',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer access-token',
          'Content-Type': 'application/json',
        }),
      })
    );
  });

  test('surfaces server error bodies without refreshing on HTTP 400', async () => {
    const refresh = jest.fn();
    configureApiAuth({ getAccessToken: () => 'token', refreshAccessToken: refresh });
    mockedFetch.mockResolvedValue(
      jsonResponse(400, { error: 'Payload tidak valid' })
    );

    await expect(requestJson('/sessions')).rejects.toMatchObject({
      kind: 'http',
      status: 400,
      message: 'Payload tidak valid',
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  test('refreshes once and retries once with the new access token on 401', async () => {
    let token = 'expired-token';
    const refresh = jest.fn(async () => {
      token = 'new-token';
      return token;
    });
    configureApiAuth({ getAccessToken: () => token, refreshAccessToken: refresh });
    mockedFetch
      .mockResolvedValueOnce(jsonResponse(401, { error: 'Expired' }))
      .mockResolvedValueOnce(jsonResponse(200, { sessions: [] }));

    await expect(requestJson('/sessions')).resolves.toEqual({ sessions: [] });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(mockedFetch).toHaveBeenCalledTimes(2);
    expect(mockedFetch.mock.calls[1][1]?.headers).toEqual(
      expect.objectContaining({ Authorization: 'Bearer new-token' })
    );
  });

  test('returns an auth error and never retries when refresh fails', async () => {
    configureApiAuth({
      getAccessToken: () => 'expired-token',
      refreshAccessToken: async () => {
        throw new ApiError('auth', 'Refresh expired', 401);
      },
    });
    mockedFetch.mockResolvedValue(jsonResponse(401, { error: 'Expired' }));

    await expect(requestJson('/sessions')).rejects.toMatchObject({
      kind: 'auth',
      status: 401,
    });
    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });

  test('preserves a network failure from refresh so offline fallback remains available', async () => {
    configureApiAuth({
      getAccessToken: () => 'expired-token',
      refreshAccessToken: async () => {
        throw new ApiError('network', 'Offline');
      },
    });
    mockedFetch.mockResolvedValue(jsonResponse(401, { error: 'Expired' }));

    await expect(requestJson('/student/reply')).rejects.toMatchObject({
      kind: 'network',
      message: 'Offline',
    });
  });

  test('rejects malformed successful payloads as validation errors', async () => {
    mockedFetch.mockResolvedValue(
      jsonResponse(200, { text: 'Jawaban', replyType: 'not-valid' })
    );

    await expect(
      postJson('/student/reply', {}, { validate: parseStudentReply })
    ).rejects.toMatchObject({ kind: 'validation' });
  });

  test('classifies an aborted request as timeout', async () => {
    jest.useFakeTimers();
    mockedFetch.mockImplementation(async (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new Error('Aborted'));
        });
      });
    });

    const request = requestJson('/health', { auth: false, timeoutMs: 50 });
    const assertion = expect(request).rejects.toMatchObject({ kind: 'timeout' });
    await jest.advanceTimersByTimeAsync(51);
    await assertion;
  });
});
