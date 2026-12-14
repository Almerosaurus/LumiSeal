import { requestJson } from '@/services/apiClient';
import {
  deleteSession,
  getSession,
  listSessions,
  upsertSession,
} from '@/services/sessionService';
import { parseSessionsResponse } from '@/services/validators';
import { makeSession, makeUserMessage } from '../test-utils/fixtures';

jest.mock('@/services/apiClient', () => ({
  ...jest.requireActual('@/services/apiClient'),
  requestJson: jest.fn(),
}));

const mockedRequest = requestJson as jest.MockedFunction<typeof requestJson>;

describe('sessionService', () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  test('loads every summary page and marks transcripts as not loaded', async () => {
    const first = makeSession({
      id: 'newest',
      messages: [],
      messageCount: 3,
    });
    const second = makeSession({ id: 'older', messages: [], messageCount: 1 });
    mockedRequest
      .mockResolvedValueOnce({
        sessions: [{ ...first, detailLoaded: undefined }],
        meta: { limit: 50, offset: 0, total: 2 },
      })
      .mockResolvedValueOnce({
        sessions: [{ ...second, detailLoaded: undefined }],
        meta: { limit: 50, offset: 1, total: 2 },
      });

    await expect(listSessions()).resolves.toEqual([
      { ...first, detailLoaded: false },
      { ...second, detailLoaded: false },
    ]);
    expect(mockedRequest).toHaveBeenNthCalledWith(
      1,
      '/sessions?summary=true&limit=50&offset=0',
      expect.objectContaining({ validate: parseSessionsResponse })
    );
    expect(mockedRequest).toHaveBeenNthCalledWith(
      2,
      '/sessions?summary=true&limit=50&offset=1',
      expect.objectContaining({ validate: parseSessionsResponse })
    );
  });

  test('supports a legacy list response without pagination metadata', async () => {
    mockedRequest.mockResolvedValueOnce({ sessions: [makeSession()] });

    await expect(listSessions()).resolves.toHaveLength(1);
    expect(mockedRequest).toHaveBeenCalledTimes(1);
  });

  test('fetches and marks a full session detail as loaded', async () => {
    const session = makeSession({
      id: 'detail/id with spaces',
      messages: [makeUserMessage('Penjelasan lengkap')],
      detailLoaded: false,
    });
    mockedRequest.mockResolvedValueOnce({ session });

    await expect(getSession(session.id)).resolves.toEqual({
      ...session,
      detailLoaded: true,
    });
    expect(mockedRequest).toHaveBeenCalledWith(
      `/sessions/${encodeURIComponent(session.id)}`,
      expect.objectContaining({ validate: expect.any(Function) })
    );
  });

  test('deletes a session through the encoded server endpoint', async () => {
    mockedRequest.mockResolvedValueOnce({ ok: true });

    await expect(deleteSession('session/id with spaces')).resolves.toEqual({
      ok: true,
    });
    expect(mockedRequest).toHaveBeenCalledWith(
      `/sessions/${encodeURIComponent('session/id with spaces')}`,
      expect.objectContaining({
        method: 'DELETE',
        validate: expect.any(Function),
      })
    );
  });

  test('removes device-only fields before sending a session to the server', async () => {
    const session = makeSession({
      id: 'offline/id with spaces',
      messageCount: 8,
      documents: [
        { id: 'doc-1', name: 'materi.pdf', size: 100, uri: 'file://cache/materi.pdf' },
      ],
    });
    mockedRequest.mockResolvedValue({
      session: {
        ...session,
        documents: [{ id: 'doc-1', name: 'materi.pdf', size: 100 }],
      },
    });

    const stored = await upsertSession(session);

    expect(mockedRequest).toHaveBeenCalledWith(
      `/sessions/${encodeURIComponent(session.id)}`,
      expect.objectContaining({
        method: 'PUT',
        body: {
          session: expect.objectContaining({
            documents: [{ id: 'doc-1', name: 'materi.pdf', size: 100 }],
          }),
        },
      })
    );
    const requestBody = mockedRequest.mock.calls[0][1]?.body as {
      session: Record<string, unknown>;
    };
    expect(requestBody.session).not.toHaveProperty('detailLoaded');
    expect(requestBody.session).not.toHaveProperty('messageCount');
    expect(stored.detailLoaded).toBe(true);
  });

  test('parses summary sessions without a messages field', () => {
    const session = makeSession({ messages: [], messageCount: 4 });
    const { messages: _messages, ...summary } = session;

    const parsed = parseSessionsResponse({
      sessions: [summary],
      meta: { limit: 50, offset: 0, total: 1 },
    });

    expect(parsed.meta).toEqual({ limit: 50, offset: 0, total: 1 });
    expect(parsed.sessions).toHaveLength(1);
    expect(parsed.sessions[0]).toMatchObject({
      id: session.id,
      messages: [],
      messageCount: 4,
    });
  });
});
