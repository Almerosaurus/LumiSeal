import type { Assessment, ChatMessage, LearningSession } from '@/types';

let sequence = 0;

export function makeAssessment(overall = 75): Assessment {
  return {
    overall,
    conceptualAccuracy: overall,
    completeness: overall,
    clarity: overall,
    useOfExamples: overall,
    misconceptions: [],
    conceptsToImprove: [],
    recommendations: [],
  };
}

export function makeSession(
  overrides: Partial<LearningSession> = {}
): LearningSession {
  sequence += 1;
  return {
    id: `session-${sequence}`,
    topic: 'Fotosintesis',
    objectives: 'Menjelaskan cahaya, klorofil, glukosa, dan oksigen.',
    difficulty: 'Beginner',
    documents: [],
    messages: [],
    detailLoaded: true,
    status: 'active',
    createdAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

export function makeUserMessage(
  text: string,
  id = `user-${++sequence}`
): ChatMessage {
  return {
    id,
    sender: 'user',
    text,
    createdAt: '2026-12-01T08:01:00.000Z',
  };
}
