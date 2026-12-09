import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ApiError } from '@/services/apiClient';
import { getProfile, updateProfile as updateProfileRequest } from '@/services/authService';
import { listSessions, upsertSession } from '@/services/sessionService';
import { createId } from '@/utils/id';
import type {
  Assessment,
  AuthUser,
  ChatMessage,
  CreateSessionInput,
  LearningSession,
  RuasCertificationRecord,
  UserProfile,
} from '@/types';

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

export const EMPTY_PROFILE: UserProfile = {
  id: '',
  email: '',
  name: 'Pengajar',
  role: 'Pelajar',
  bio: '',
};

export interface LearningState {
  profile: UserProfile;
  sessions: LearningSession[];
  dataOwnerId: string | null;
  pendingSyncSessionIds: string[];
  lastSyncedAt: string | null;
  activeSessionId: string | null;
  isStudentTyping: boolean;
  isLoading: boolean;
  error: string | null;
  createSession: (input: CreateSessionInput) => string;
  addMessage: (sessionId: string, message: ChatMessage) => void;
  setStudentTyping: (typing: boolean) => void;
  clearError: () => void;
  completeSession: (sessionId: string, assessment: Assessment) => void;
  setSessionRuasCertification: (
    sessionId: string,
    certification: RuasCertificationRecord
  ) => void;
  hydrateUserData: (user: AuthUser) => Promise<boolean>;
  syncSession: (sessionId: string) => Promise<boolean>;
  updateProfile: (input: {
    name?: string;
    role?: string;
    bio?: string;
  }) => Promise<void>;
  resetUserData: () => void;
}

let syncQueue: Promise<unknown> = Promise.resolve();
let dataGeneration = 0;

function addPendingId(ids: string[], sessionId: string): string[] {
  return ids.includes(sessionId) ? ids : [...ids, sessionId];
}

export const useLearningStore = create<LearningState>()(
  persist(
    (set, get) => ({
      profile: EMPTY_PROFILE,
      sessions: [],
      dataOwnerId: null,
      pendingSyncSessionIds: [],
      lastSyncedAt: null,
      activeSessionId: null,
      isStudentTyping: false,
      isLoading: false,
      error: null,

      createSession: (input) => {
        const id = createId('session');
        const now = new Date().toISOString();
        const newSession: LearningSession = {
          id,
          topic: input.topic.trim(),
          objectives: input.objectives.trim(),
          difficulty: input.difficulty,
          documents: input.documents,
          messages: [],
          status: 'active',
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          sessions: [newSession, ...state.sessions],
          pendingSyncSessionIds: addPendingId(
            state.pendingSyncSessionIds,
            id
          ),
          activeSessionId: id,
          error: null,
        }));

        return id;
      },

      addMessage: (sessionId, message) => {
        const now = new Date().toISOString();
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  messages: [...session.messages, message],
                  updatedAt: now,
                }
              : session
          ),
          pendingSyncSessionIds: addPendingId(
            state.pendingSyncSessionIds,
            sessionId
          ),
        }));
      },

      setStudentTyping: (typing) => set({ isStudentTyping: typing }),

      clearError: () => set({ error: null }),

      completeSession: (sessionId, assessment) => {
        const now = new Date().toISOString();
        set((state) => ({
          activeSessionId:
            state.activeSessionId === sessionId ? null : state.activeSessionId,
          sessions: state.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  status: 'completed',
                  completedAt: now,
                  updatedAt: now,
                  assessment,
                }
              : session
          ),
          pendingSyncSessionIds: addPendingId(
            state.pendingSyncSessionIds,
            sessionId
          ),
        }));
      },

      setSessionRuasCertification: (sessionId, certification) => {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  ruasCertification: certification,
                  updatedAt: certification.submittedAt,
                }
              : session
          ),
        }));
      },

      hydrateUserData: async (user) => {
        const generation = ++dataGeneration;
        const ownerId = get().dataOwnerId;
        const ownerChanged = ownerId !== null && ownerId !== user.id;
        const isCurrent = () =>
          generation === dataGeneration && get().dataOwnerId === user.id;
        set((state) => ({
          profile: user,
          dataOwnerId: user.id,
          sessions: ownerChanged ? [] : state.sessions,
          pendingSyncSessionIds: ownerChanged
            ? []
            : state.pendingSyncSessionIds,
          activeSessionId: ownerChanged ? null : state.activeSessionId,
          isLoading: true,
          error: null,
        }));

        try {
          const pendingIds = [...get().pendingSyncSessionIds];
          for (const sessionId of pendingIds) {
            if (!isCurrent()) return false;
            await get().syncSession(sessionId);
          }

          const [remoteSessions, profileResponse] = await Promise.all([
            listSessions(),
            getProfile(),
          ]);
          if (!isCurrent()) return false;
          const stillPending = get().pendingSyncSessionIds;
          const localPending = get().sessions.filter((session) =>
            stillPending.includes(session.id)
          );
          const merged = [
            ...localPending,
            ...remoteSessions.filter(
              (session) => !stillPending.includes(session.id)
            ),
          ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

          set({
            profile: profileResponse.profile,
            sessions: merged,
            lastSyncedAt: new Date().toISOString(),
            error: null,
          });
          return true;
        } catch (error) {
          if (!isCurrent()) return false;
          if (error instanceof ApiError && error.kind === 'auth') {
            throw error;
          }
          set({
            error:
              'Tidak dapat menyinkronkan data terbaru. Data lokal ditampilkan dan perubahan akan dicoba lagi saat API tersedia.',
          });
          return false;
        } finally {
          if (isCurrent()) set({ isLoading: false });
        }
      },

      syncSession: (sessionId) => {
        const operation = syncQueue.then(async () => {
          const generation = dataGeneration;
          const ownerId = get().dataOwnerId;
          const isCurrent = () =>
            generation === dataGeneration && get().dataOwnerId === ownerId;
          const session = get().sessions.find((item) => item.id === sessionId);
          if (!session) return true;
          try {
            const stored = await upsertSession(session);
            if (!isCurrent()) return false;
            set((state) => {
              const hasNewerChanges = state.sessions.some(
                (item) => item.id === sessionId && item !== session
              );
              return {
                sessions: state.sessions.map((item) =>
                  item.id === sessionId && !hasNewerChanges
                    ? { ...item, updatedAt: stored.updatedAt ?? item.updatedAt }
                    : item
                ),
                pendingSyncSessionIds: hasNewerChanges
                  ? state.pendingSyncSessionIds
                  : state.pendingSyncSessionIds.filter(
                      (id) => id !== sessionId
                    ),
                lastSyncedAt: new Date().toISOString(),
              };
            });
            return true;
          } catch (error) {
            if (!isCurrent()) return false;
            if (error instanceof ApiError && error.kind === 'auth') {
              throw error;
            }
            set((state) => ({
              pendingSyncSessionIds: addPendingId(
                state.pendingSyncSessionIds,
                sessionId
              ),
              error:
                'Perubahan tersimpan di perangkat, tetapi belum tersinkron ke server.',
            }));
            return false;
          }
        });
        syncQueue = operation.catch(() => undefined);
        return operation;
      },

      updateProfile: async (input) => {
        const generation = dataGeneration;
        const ownerId = get().dataOwnerId;
        const response = await updateProfileRequest(input);
        if (generation === dataGeneration && get().dataOwnerId === ownerId) {
          set({ profile: response.profile, error: null });
        }
      },

      resetUserData: () => {
        dataGeneration += 1;
        set({
          profile: EMPTY_PROFILE,
          sessions: [],
          dataOwnerId: null,
          pendingSyncSessionIds: [],
          lastSyncedAt: null,
          activeSessionId: null,
          isStudentTyping: false,
          isLoading: false,
          error: null,
        });
        void useLearningStore.persist.clearStorage();
      },
    }),
    {
      name: 'lumiseal-learning-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        profile: state.profile,
        sessions: state.sessions,
        dataOwnerId: state.dataOwnerId,
        pendingSyncSessionIds: state.pendingSyncSessionIds,
        lastSyncedAt: state.lastSyncedAt,
      }),
    }
  )
);
