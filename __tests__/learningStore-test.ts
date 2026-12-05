import { useLearningStore } from '@/store/useLearningStore';
import { makeAssessment, makeUserMessage } from '../test-utils/fixtures';

describe('learning store', () => {
  beforeEach(() => {
    useLearningStore.setState({
      sessions: [],
      activeSessionId: null,
      isStudentTyping: false,
      isLoading: false,
      error: null,
    });
  });

  test('creates a trimmed active session and makes it current', () => {
    const id = useLearningStore.getState().createSession({
      topic: '  Rekursi  ',
      objectives: '  Menjelaskan base case dan recursive case.  ',
      difficulty: 'Intermediate',
      documents: [],
    });
    const state = useLearningStore.getState();

    expect(state.activeSessionId).toBe(id);
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0]).toMatchObject({
      id,
      topic: 'Rekursi',
      objectives: 'Menjelaskan base case dan recursive case.',
      status: 'active',
      messages: [],
    });
  });

  test('adds a message only to the selected session', () => {
    const firstId = useLearningStore.getState().createSession({
      topic: 'Topik pertama',
      objectives: 'Tujuan pertama',
      difficulty: 'Beginner',
      documents: [],
    });
    const secondId = useLearningStore.getState().createSession({
      topic: 'Topik kedua',
      objectives: 'Tujuan kedua',
      difficulty: 'Beginner',
      documents: [],
    });
    const message = makeUserMessage('Penjelasan untuk sesi pertama.');

    expect(secondId).not.toBe(firstId);
    useLearningStore.getState().addMessage(firstId, message);

    const sessions = useLearningStore.getState().sessions;
    expect(sessions.find((session) => session.id === firstId)?.messages).toEqual([
      message,
    ]);
    expect(sessions.find((session) => session.id === secondId)?.messages).toEqual([]);
  });

  test('completes a session with its assessment and clears active state', () => {
    const id = useLearningStore.getState().createSession({
      topic: 'Fotosintesis',
      objectives: 'Memahami proses fotosintesis',
      difficulty: 'Beginner',
      documents: [],
    });
    const assessment = makeAssessment(88);

    useLearningStore.getState().completeSession(id, assessment);

    const state = useLearningStore.getState();
    expect(state.activeSessionId).toBeNull();
    expect(state.sessions[0].status).toBe('completed');
    expect(state.sessions[0].assessment).toEqual(assessment);
    expect(state.sessions[0].completedAt).toEqual(expect.any(String));
  });
});
