import {
  selectAverageScore,
  selectBestScore,
  selectCompletedSessions,
  selectFrequentMisconceptions,
  selectScoreTrend,
  selectTopicComparison,
  selectTotalCompleted,
} from '@/store/selectors';
import {
  createMockAssessment,
  createMockSession,
} from '../test-utils/fixtures';

describe('learning store selectors', () => {
  const sessions = [
    createMockSession({
      id: 's-active',
      topic: 'Topik Aktif',
      status: 'active',
      createdAt: '2026-12-03T10:00:00.000Z',
    }),
    createMockSession({
      id: 's-1',
      topic: 'Fotosintesis',
      status: 'completed',
      createdAt: '2026-12-01T08:00:00.000Z',
      completedAt: '2026-12-01T08:15:00.000Z',
      assessment: createMockAssessment({
        overall: 60,
        misconceptions: ['Respirasi hanya malam hari.'],
      }),
    }),
    createMockSession({
      id: 's-2',
      topic: 'Fotosintesis',
      status: 'completed',
      createdAt: '2026-12-02T08:00:00.000Z',
      completedAt: '2026-12-02T08:15:00.000Z',
      assessment: createMockAssessment({
        overall: 80,
        misconceptions: ['Respirasi hanya malam hari.', 'CO2 tidak dibutuhkan.'],
      }),
    }),
    createMockSession({
      id: 's-3',
      topic: 'Rekursi',
      status: 'completed',
      createdAt: '2026-12-03T08:00:00.000Z',
      completedAt: '2026-12-03T08:15:00.000Z',
      assessment: createMockAssessment({
        overall: 92,
        misconceptions: [],
      }),
    }),
  ];

  it('filters completed sessions with assessment and sorts newest first', () => {
    const completed = selectCompletedSessions(sessions);
    expect(completed.map((s) => s.id)).toEqual(['s-3', 's-2', 's-1']);
    expect(selectTotalCompleted(sessions)).toBe(3);
  });

  it('computes average and best scores safely including empty lists', () => {
    expect(selectAverageScore(sessions)).toBe(77);
    expect(selectBestScore(sessions)).toBe(92);
    expect(selectAverageScore([])).toBe(0);
    expect(selectBestScore([])).toBe(0);
  });

  it('returns chronological score trend from oldest to newest', () => {
    const trend = selectScoreTrend(sessions);
    expect(trend.map((p) => p.sessionId)).toEqual(['s-1', 's-2', 's-3']);
    expect(trend.map((p) => p.score)).toEqual([60, 80, 92]);
  });

  it('groups topic averages and ranks by highest average score', () => {
    const comparison = selectTopicComparison(sessions);
    expect(comparison).toEqual([
      { topic: 'Rekursi', averageScore: 92, sessionCount: 1 },
      { topic: 'Fotosintesis', averageScore: 70, sessionCount: 2 },
    ]);
  });

  it('counts and sorts frequent misconceptions descending', () => {
    const misconceptions = selectFrequentMisconceptions(sessions);
    expect(misconceptions).toEqual([
      { concept: 'Respirasi hanya malam hari.', count: 2 },
      { concept: 'CO2 tidak dibutuhkan.', count: 1 },
    ]);
  });
});
