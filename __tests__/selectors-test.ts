import {
  selectAverageScore,
  selectBestScore,
  selectCompletedSessions,
  selectFrequentMisconceptions,
  selectScoreTrend,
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
});
