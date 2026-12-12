import type { Assessment, LearningSession } from '@/types';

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

export type AssessmentDimensionKey =
  | 'conceptualAccuracy'
  | 'completeness'
  | 'clarity'
  | 'useOfExamples';

export interface DimensionAverages {
  conceptualAccuracy: number;
  completeness: number;
  clarity: number;
  useOfExamples: number;
  strongestKey: AssessmentDimensionKey;
  weakestKey: AssessmentDimensionKey;
}

export interface RecentActivityDay {
  dateKey: string;
  label: string;
  count: number;
  active: boolean;
}

function getSessionTimestamp(session: LearningSession): number {
  return new Date(session.completedAt ?? session.createdAt).getTime();
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

export function selectMonthlySessionCount(
  sessions: LearningSession[],
  now: Date = new Date()
): number {
  const targetYear = now.getFullYear();
  const targetMonth = now.getMonth();
  return sessions.filter((session) => {
    const created = new Date(session.createdAt);
    if (!Number.isFinite(created.getTime())) return false;
    return (
      created.getFullYear() === targetYear &&
      created.getMonth() === targetMonth
    );
  }).length;
}

export function selectStudyStreakDays(
  sessions: LearningSession[],
  now: Date = new Date()
): number {
  if (sessions.length === 0) return 0;

  const activeDays = new Set<string>();
  for (const session of sessions) {
    const date = new Date(session.completedAt ?? session.createdAt);
    if (Number.isFinite(date.getTime())) {
      activeDays.add(toLocalDateKey(date));
    }
  }

  if (activeDays.size === 0) return 0;

  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDays.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDays.has(toLocalDateKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (activeDays.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

const DIMENSION_KEYS: AssessmentDimensionKey[] = [
  'conceptualAccuracy',
  'completeness',
  'clarity',
  'useOfExamples',
];

export function selectDimensionAverages(
  sessions: LearningSession[]
): DimensionAverages | null {
  const completed = selectCompletedSessions(sessions);
  if (completed.length === 0) return null;

  const sums: Record<AssessmentDimensionKey, number> = {
    conceptualAccuracy: 0,
    completeness: 0,
    clarity: 0,
    useOfExamples: 0,
  };

  for (const session of completed) {
    const assessment = session.assessment as Assessment;
    for (const key of DIMENSION_KEYS) {
      sums[key] += assessment[key];
    }
  }

  const averages: Record<AssessmentDimensionKey, number> = {
    conceptualAccuracy: Math.round(sums.conceptualAccuracy / completed.length),
    completeness: Math.round(sums.completeness / completed.length),
    clarity: Math.round(sums.clarity / completed.length),
    useOfExamples: Math.round(sums.useOfExamples / completed.length),
  };

  let strongestKey: AssessmentDimensionKey = DIMENSION_KEYS[0];
  let weakestKey: AssessmentDimensionKey = DIMENSION_KEYS[0];
  for (const key of DIMENSION_KEYS) {
    if (averages[key] > averages[strongestKey]) strongestKey = key;
    if (averages[key] < averages[weakestKey]) weakestKey = key;
  }

  return {
    ...averages,
    strongestKey,
    weakestKey,
  };
}

export function selectRecentActivityDays(
  sessions: LearningSession[],
  days: number = 14,
  now: Date = new Date()
): RecentActivityDay[] {
  const counts = new Map<string, number>();
  for (const session of sessions) {
    const date = new Date(session.completedAt ?? session.createdAt);
    if (!Number.isFinite(date.getTime())) continue;
    const key = toLocalDateKey(date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const result: RecentActivityDay[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - offset
    );
    const dateKey = toLocalDateKey(day);
    const count = counts.get(dateKey) ?? 0;
    result.push({
      dateKey,
      label: day.toLocaleDateString('id-ID', { day: 'numeric' }),
      count,
      active: count > 0,
    });
  }
  return result;
}
