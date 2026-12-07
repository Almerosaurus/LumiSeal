import type { LearningSession } from '@/types';
import { requestJson } from './apiClient';
import { parseLearningSession, parseSessionResponse, parseSessionsResponse } from './validators';

function toStoredSession(session: LearningSession): LearningSession {
  return {
    ...session,
    documents: session.documents.map(({ id, name, size }) => ({
      id,
      name,
      size,
    })),
  };
}

export async function listSessions(): Promise<LearningSession[]> {
  const response = await requestJson<{ sessions: LearningSession[] }>(
    '/sessions',
    { validate: parseSessionsResponse }
  );
  return response.sessions;
}

export async function getSession(sessionId: string): Promise<LearningSession> {
  const response = await requestJson<{ session: LearningSession }>(
    `/sessions/${encodeURIComponent(sessionId)}`,
    { validate: parseSessionResponse }
  );
  return response.session;
}

export async function upsertSession(
  session: LearningSession
): Promise<LearningSession> {
  const response = await requestJson<{ session: LearningSession }>(
    `/sessions/${encodeURIComponent(session.id)}`,
    {
      method: 'PUT',
      body: { session: toStoredSession(session) },
      validate: parseSessionResponse,
    }
  );
  return parseLearningSession(response.session);
}
