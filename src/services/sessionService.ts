import type { LearningSession } from '@/types';
import { requestJson } from './apiClient';
import {
  parseLearningSession,
  parseOkResponse,
  parseSessionResponse,
  parseSessionsResponse,
} from './validators';

const SESSION_PAGE_SIZE = 50;

function toStoredSession(session: LearningSession): LearningSession {
  const { detailLoaded: _detailLoaded, messageCount: _messageCount, ...stored } =
    session;
  return {
    ...stored,
    documents: session.documents.map(({ id, name, size }) => ({
      id,
      name,
      size,
    })),
  };
}

export async function listSessions(): Promise<LearningSession[]> {
  const sessions: LearningSession[] = [];
  let offset = 0;
  let total = Number.POSITIVE_INFINITY;

  while (sessions.length < total) {
    const response = await requestJson<{
      sessions: LearningSession[];
      meta?: { limit: number; offset: number; total: number };
    }>(`/sessions?summary=true&limit=${SESSION_PAGE_SIZE}&offset=${offset}`, {
      validate: parseSessionsResponse,
    });
    sessions.push(
      ...response.sessions.map((session) => ({
        ...session,
        detailLoaded: false,
      }))
    );
    total = response.meta?.total ?? sessions.length;
    if (response.sessions.length === 0) break;
    offset = sessions.length;
  }

  return sessions;
}

export async function getSession(sessionId: string): Promise<LearningSession> {
  const response = await requestJson<{ session: LearningSession }>(
    `/sessions/${encodeURIComponent(sessionId)}`,
    { validate: parseSessionResponse }
  );
  return { ...response.session, detailLoaded: true };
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
  return { ...parseLearningSession(response.session), detailLoaded: true };
}

export async function deleteSession(sessionId: string): Promise<{ ok: true }> {
  return requestJson<{ ok: true }>(
    `/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE', validate: parseOkResponse }
  );
}
