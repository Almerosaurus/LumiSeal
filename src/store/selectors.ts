import type { LearningSession } from '@/types';

export interface ScoreTrendPoint {
  sessionId: string;
  topic: string;
  score: number;
  dateLabel: string;
}

export interface TopicComparisonItem {
  topic: string;
  averageScore: number;
  sessionCount: number;
}

export interface FrequentMisconceptionItem {
  concept: string;
  count: number;
}

function getSessionTimestamp(session: LearningSession): number {
  return new Date(session.completedAt ?? session.createdAt).getTime();
}

export function selectCompletedSessions(
  sessions: LearningSession[]
): LearningSession[] {
  return sessions
    .filter((s) => s.status === 'completed' && Boolean(s.assessment))
    .sort((a, b) => getSessionTimestamp(b) - getSessionTimestamp(a));
}

export function selectTotalCompleted(sessions: LearningSession[]): number {
  return selectCompletedSessions(sessions).length;
}

export function selectAverageScore(sessions: LearningSession[]): number {
  const completed = selectCompletedSessions(sessions);
  if (completed.length === 0) return 0;
  const total = completed.reduce(
    (sum, s) => sum + (s.assessment?.overall ?? 0),
    0
  );
  return Math.round(total / completed.length);
}

export function selectBestScore(sessions: LearningSession[]): number {
  const completed = selectCompletedSessions(sessions);
  if (completed.length === 0) return 0;
  return Math.max(...completed.map((s) => s.assessment?.overall ?? 0));
}

export function selectScoreTrend(
  sessions: LearningSession[]
): ScoreTrendPoint[] {
  return selectCompletedSessions(sessions)
    .slice()
    .sort((a, b) => getSessionTimestamp(a) - getSessionTimestamp(b))
    .map((s) => ({
      sessionId: s.id,
      topic: s.topic,
      score: s.assessment?.overall ?? 0,
      dateLabel: new Date(s.completedAt ?? s.createdAt).toLocaleDateString(
        'id-ID',
        { day: '2-digit', month: 'short' }
      ),
    }));
}

export function selectTopicComparison(
  sessions: LearningSession[]
): TopicComparisonItem[] {
  const completed = selectCompletedSessions(sessions);
  const grouped = new Map<string, { sum: number; count: number }>();

  for (const session of completed) {
    const key = session.topic.trim();
    const score = session.assessment?.overall ?? 0;
    const current = grouped.get(key) ?? { sum: 0, count: 0 };
    grouped.set(key, { sum: current.sum + score, count: current.count + 1 });
  }

  return Array.from(grouped.entries())
    .map(([topic, { sum, count }]) => ({
      topic,
      averageScore: Math.round(sum / count),
      sessionCount: count,
    }))
    .sort((a, b) => b.averageScore - a.averageScore);
}

export function selectFrequentMisconceptions(
  sessions: LearningSession[]
): FrequentMisconceptionItem[] {
  const completed = selectCompletedSessions(sessions);
  const counts = new Map<string, number>();

  for (const session of completed) {
    const assessment = session.assessment;
    if (!assessment) continue;
    for (const item of assessment.misconceptions) {
      const normalized = item.trim();
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([concept, count]) => ({ concept, count }))
    .sort((a, b) => b.count - a.count);
}
