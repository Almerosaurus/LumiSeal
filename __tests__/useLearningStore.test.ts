import { useLearningStore } from '@/store/useLearningStore';
import { resetIdSequence } from '@/utils';
import {
  createMockAssessment,
  createMockMessage,
  createMockPdf,
} from '../test-utils/fixtures';

describe('useLearningStore', () => {
  const initialState = useLearningStore.getState();

  beforeEach(() => {
    resetIdSequence();
    useLearningStore.setState(
      {
        ...initialState,
        sessions: [],
        activeSessionId: null,
        isStudentTyping: false,
        isLoading: false,
        error: null,
      },
      true
    );
  });

  it('creates sessions with trimmed fields and unique IDs even in the same millisecond', () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1700000000123);
    try {
      const id1 = useLearningStore.getState().createSession({
        topic: '  Hukum Ohm  ',
        objectives: '  Menjelaskan V = I * R  ',
        difficulty: 'Beginner',
        documents: [createMockPdf()],
      });
      const id2 = useLearningStore.getState().createSession({
        topic: 'Rekursi',
        objectives: 'Menjelaskan base case dan recursive case.',
        difficulty: 'Intermediate',
        documents: [],
      });

      expect(id1).not.toBe(id2);
      const { sessions, activeSessionId } = useLearningStore.getState();
      expect(sessions).toHaveLength(2);
      expect(activeSessionId).toBe(id2);
      expect(sessions[1].topic).toBe('Hukum Ohm');
      expect(sessions[1].objectives).toBe('Menjelaskan V = I * R');
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('appends messages to the targeted session only', () => {
    const id = useLearningStore.getState().createSession({
      topic: 'Fotosintesis',
      objectives: 'Menjelaskan reaksi terang dan gelap.',
      difficulty: 'Beginner',
      documents: [],
    });

    const msg = createMockMessage({ id: 'msg-1' });
    useLearningStore.getState().addMessage(id, msg);

    const session = useLearningStore
      .getState()
      .sessions.find((s) => s.id === id);
    expect(session?.messages).toEqual([msg]);
  });

  it('completes a session with assessment and clears activeSessionId', () => {
    const id = useLearningStore.getState().createSession({
      topic: 'Persamaan Kuadrat',
      objectives: 'Menjelaskan rumus ABC dan diskriminan.',
      difficulty: 'Intermediate',
      documents: [],
    });

    const assessment = createMockAssessment({ overall: 88 });
    useLearningStore.getState().completeSession(id, assessment);

    const state = useLearningStore.getState();
    expect(state.activeSessionId).toBeNull();
    expect(state.sessions[0].status).toBe('completed');
    expect(state.sessions[0].assessment).toEqual(assessment);
    expect(state.sessions[0].completedAt).toBeDefined();
  });

  it('updates typing state and clears error state', () => {
    useLearningStore.setState({ error: 'Gagal memuat data' });
    useLearningStore.getState().setStudentTyping(true);
    expect(useLearningStore.getState().isStudentTyping).toBe(true);

    useLearningStore.getState().clearError();
    expect(useLearningStore.getState().error).toBeNull();
  });
});
