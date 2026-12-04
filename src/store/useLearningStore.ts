import { create } from 'zustand';
import { DEFAULT_PROFILE, INITIAL_SESSIONS } from '@/data/mockSessions';
import type {
  Assessment,
  ChatMessage,
  CreateSessionInput,
  LearningSession,
  UserProfile,
} from '@/types';
import { createUniqueId } from '@/utils';

export {
  selectAverageScore,
  selectBestScore,
  selectCompletedSessions,
  selectFrequentMisconceptions,
  selectScoreTrend,
  selectTopicComparison,
  selectTotalCompleted,
  type FrequentMisconceptionItem,
  type ScoreTrendPoint,
  type TopicComparisonItem,
} from './selectors';

/**
 * Zustand is chosen over React Context because session creation, chat turns,
 * and assessment completion span stack routes outside `(tabs)` without deep
 * provider nesting or unnecessary re-renders.
 */
interface LearningState {
  profile: UserProfile;
  sessions: LearningSession[];
  activeSessionId: string | null;
  isStudentTyping: boolean;
  isLoading: boolean;
  error: string | null;
  createSession: (input: CreateSessionInput) => string;
  addMessage: (sessionId: string, message: ChatMessage) => void;
  setStudentTyping: (typing: boolean) => void;
  clearError: () => void;
  completeSession: (sessionId: string, assessment: Assessment) => void;
}

export const useLearningStore = create<LearningState>((set) => ({
  profile: DEFAULT_PROFILE,
  sessions: INITIAL_SESSIONS,
  activeSessionId: null,
  isStudentTyping: false,
  isLoading: false,
  error: null,

  createSession: (input) => {
    const id = createUniqueId('session');
    const newSession: LearningSession = {
      id,
      topic: input.topic.trim(),
      objectives: input.objectives.trim(),
      difficulty: input.difficulty,
      documents: input.documents,
      messages: [],
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      sessions: [newSession, ...state.sessions],
      activeSessionId: id,
    }));

    return id;
  },

  addMessage: (sessionId, message) => {
    set((state) => ({
      sessions: state.sessions.map((session) =>
        session.id === sessionId
          ? { ...session, messages: [...session.messages, message] }
          : session
      ),
    }));
  },

  setStudentTyping: (typing) => set({ isStudentTyping: typing }),

  clearError: () => set({ error: null }),

  completeSession: (sessionId, assessment) => {
    set((state) => ({
      activeSessionId:
        state.activeSessionId === sessionId ? null : state.activeSessionId,
      sessions: state.sessions.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              status: 'completed',
              completedAt: new Date().toISOString(),
              assessment,
            }
          : session
      ),
    }));
  },
}));
