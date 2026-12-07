import { requestJson } from '@/services/apiClient';
import { upsertSession } from '@/services/sessionService';
import { makeSession } from '../test-utils/fixtures';

jest.mock('@/services/apiClient', () => ({
  ...jest.requireActual('@/services/apiClient'),
  requestJson: jest.fn(),
}));

const mockedRequest = requestJson as jest.MockedFunction<typeof requestJson>;

describe('sessionService', () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  test('removes device-local PDF URIs before sending a session to the server', async () => {
    const session = makeSession({
      id: 'offline/id with spaces',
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

    await upsertSession(session);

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
  });
});
