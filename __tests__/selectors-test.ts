import {
  selectAverageScore,
  selectBestScore,
  selectCompletedSessions,
  selectDimensionAverages,
  selectFrequentMisconceptions,
  selectMonthlySessionCount,
  selectRecentActivityDays,
  selectScoreTrend,
  selectStudyStreakDays,
  selectTopicComparison,
  selectTotalCompleted,
} from '@/store/selectors';
import { makeAssessment, makeSession } from '../test-utils/fixtures';

describe('learning progress selectors', () => {
  test('returns neutral values for an empty history', () => {
    expect(selectCompletedSessions([])).toEqual([]);
    expect(selectTotalCompleted([])).toBe(0);
    expect(selectAverageScore([])).toBe(0);
    expect(selectBestScore([])).toBe(0);
    expect(selectScoreTrend([])).toEqual([]);
    expect(selectTopicComparison([])).toEqual([]);
    expect(selectFrequentMisconceptions([])).toEqual([]);
  });

  test('counts only completed sessions that have an assessment', () => {
    const sessions = [
      makeSession({ id: 'active', assessment: makeAssessment(99) }),
      makeSession({ id: 'missing', status: 'completed', assessment: undefined }),
      makeSession({
        id: 'done',
        status: 'completed',
        assessment: makeAssessment(80),
        completedAt: '2026-12-01T09:00:00.000Z',
      }),
    ];

    expect(selectCompletedSessions(sessions).map((session) => session.id)).toEqual([
      'done',
    ]);
    expect(selectTotalCompleted(sessions)).toBe(1);
    expect(selectAverageScore(sessions)).toBe(80);
    expect(selectBestScore(sessions)).toBe(80);
  });

  test('sorts history newest-first and trends oldest-first without mutating input', () => {
    const sessions = [
      makeSession({
        id: 'old',
        status: 'completed',
        assessment: makeAssessment(60),
        completedAt: '2026-11-01T09:00:00.000Z',
      }),
      makeSession({
        id: 'new',
        status: 'completed',
        assessment: makeAssessment(90),
        completedAt: '2026-12-01T09:00:00.000Z',
      }),
    ];
    const originalOrder = sessions.map((session) => session.id);

    expect(selectCompletedSessions(sessions).map((session) => session.id)).toEqual([
      'new',
      'old',
    ]);
    expect(selectScoreTrend(sessions).map((point) => point.sessionId)).toEqual([
      'old',
      'new',
    ]);
    expect(sessions.map((session) => session.id)).toEqual(originalOrder);
  });

  test('aggregates topics and repeated misconceptions', () => {
    const first = makeAssessment(60);
    first.misconceptions = [' Base case belum jelas '];
    const second = makeAssessment(80);
    second.misconceptions = ['Base case belum jelas', 'Contoh kurang'];
    const sessions = [
      makeSession({
        id: 'rekursi-1',
        topic: 'Rekursi',
        status: 'completed',
        assessment: first,
      }),
      makeSession({
        id: 'rekursi-2',
        topic: 'Rekursi',
        status: 'completed',
        assessment: second,
      }),
      makeSession({
        id: 'fotosintesis',
        topic: 'Fotosintesis',
        status: 'completed',
        assessment: makeAssessment(90),
      }),
    ];

    expect(selectTopicComparison(sessions)).toEqual([
      { topic: 'Fotosintesis', averageScore: 90, sessionCount: 1 },
      { topic: 'Rekursi', averageScore: 70, sessionCount: 2 },
    ]);
    expect(selectFrequentMisconceptions(sessions)).toEqual([
      { concept: 'Base case belum jelas', count: 2 },
      { concept: 'Contoh kurang', count: 1 },
    ]);
  });

  test('computes monthly count, study streak, dimension averages, and 14-day activity', () => {
    const referenceNow = new Date(2026, 11, 11, 15, 0, 0);
    const day0 = new Date(2026, 11, 11, 10, 0, 0).toISOString();
    const day1 = new Date(2026, 11, 10, 10, 0, 0).toISOString();
    const day2 = new Date(2026, 11, 9, 10, 0, 0).toISOString();
    const prevMonth = new Date(2026, 10, 20, 10, 0, 0).toISOString();

    const a1 = {
      ...makeAssessment(80),
      conceptualAccuracy: 90,
      completeness: 80,
      clarity: 84,
      useOfExamples: 66,
    };
    const a2 = {
      ...makeAssessment(70),
      conceptualAccuracy: 80,
      completeness: 70,
      clarity: 76,
      useOfExamples: 54,
    };

    const sessions = [
      makeSession({
        id: 's1',
        status: 'completed',
        createdAt: day0,
        completedAt: day0,
        assessment: a1,
      }),
      makeSession({
        id: 's2',
        status: 'completed',
        createdAt: day1,
        completedAt: day1,
        assessment: a2,
      }),
      makeSession({
        id: 's3',
        status: 'active',
        createdAt: day2,
      }),
      makeSession({
        id: 's4',
        status: 'active',
        createdAt: prevMonth,
      }),
    ];

    expect(selectMonthlySessionCount(sessions, referenceNow)).toBe(3);
    expect(selectStudyStreakDays(sessions, referenceNow)).toBe(3);
    expect(selectDimensionAverages(sessions)).toEqual({
      conceptualAccuracy: 85,
      completeness: 75,
      clarity: 80,
      useOfExamples: 60,
      strongestKey: 'conceptualAccuracy',
      weakestKey: 'useOfExamples',
    });

    const activity = selectRecentActivityDays(sessions, 14, referenceNow);
    expect(activity).toHaveLength(14);
    expect(activity.filter((d) => d.active)).toHaveLength(3);
    expect(activity[13].active).toBe(true);
  });
});
