import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ApiError, shouldUseLocalFallback } from '@/services/apiClient';
import { getProfile, updateProfile as updateProfileRequest } from '@/services/authService';
import { RuasService } from '@/services/ruasService';
import {
  deleteSession as deleteSessionRequest,
  getSession as getSessionRequest,
  listSessions,
  upsertSession,
} from '@/services/sessionService';
import { createId } from '@/utils/id';
import type {
  Assessment,
  AuthUser,
  ChatMessage,
  CreateSessionInput,
  LearningSession,
  RuasCertificationPendingRecord,
  RuasCertificationRecord,
  UserProfile,
} from '@/types';

export {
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
  type AssessmentDimensionKey,
  type DimensionAverages,
  type FrequentMisconceptionItem,
  type RecentActivityDay,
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

export interface PendingRuasSubmission {
  sessionId: string;
  ruasUserId: string;
  guideVersion?: string;
  queuedAt: string;
}

export interface LearningState {
  profile: UserProfile;
  sessions: LearningSession[];
  dataOwnerId: string | null;
  pendingSyncSessionIds: string[];
  pendingRuasSubmissions: PendingRuasSubmission[];
  lastSyncedAt: string | null;
  activeSessionId: string | null;
  deletingSessionIds: string[];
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
  setSessionRuasCertificationPending: (
    sessionId: string,
    pending: RuasCertificationPendingRecord
  ) => void;
  queueLocalRuasSubmission: (
    input: { sessionId: string; ruasUserId: string; guideVersion?: string },
    errorMessage: string
  ) => void;
  retryPendingRuasCertifications: (sessionId?: string) => Promise<void>;
  hydrateUserData: (user: AuthUser) => Promise<boolean>;
  loadSession: (sessionId: string) => Promise<LearningSession | null>;
  deleteSession: (sessionId: string) => Promise<boolean>;
  syncSession: (sessionId: string) => Promise<boolean>;
  updateProfile: (input: {
    name?: string;
    role?: string;
    bio?: string;
    ruasUserId?: string | null;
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
      pendingRuasSubmissions: [],
      lastSyncedAt: null,
      activeSessionId: null,
      deletingSessionIds: [],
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
          ...(input.personaStyle ? { personaStyle: input.personaStyle } : {}),
          documents: input.documents,
          messages: [],
          detailLoaded: true,
          status: 'active',
          createdAt: now,
          updatedAt: now,
          ...(input.trainTrackerReference
            ? { trainTrackerReference: input.trainTrackerReference }
            : {}),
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
          sessions: state.sessions.map((session) => {
            if (session.id !== sessionId) return session;
            const { ruasCertificationPending: _removed, ...rest } = session;
            return {
              ...rest,
              ruasCertification: certification,
              updatedAt: certification.submittedAt,
            };
          }),
          pendingRuasSubmissions: state.pendingRuasSubmissions.filter(
            (item) => item.sessionId !== sessionId
          ),
        }));
      },

      setSessionRuasCertificationPending: (sessionId, pending) => {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  ruasCertificationPending: pending,
                  updatedAt: pending.updatedAt,
                }
              : session
          ),
        }));
      },

      queueLocalRuasSubmission: (input, errorMessage) => {
        const nowIso = new Date().toISOString();
        set((state) => {
          const targetSession = state.sessions.find(
            (s) => s.id === input.sessionId
          );
          const prevPending = targetSession?.ruasCertificationPending;
          const pendingRecord: RuasCertificationPendingRecord = {
            sessionId: input.sessionId,
            ruasUserId: input.ruasUserId,
            guideVersion: input.guideVersion?.trim() || '1.0',
            score: targetSession?.assessment?.overall ?? 0,
            misconceptionCodes: prevPending?.misconceptionCodes ?? [],
            status: 'pending_sync',
            attempts: (prevPending?.attempts ?? 0) + 1,
            lastError: errorMessage,
            createdAt: prevPending?.createdAt ?? nowIso,
            updatedAt: nowIso,
          };
          const filteredQueue = state.pendingRuasSubmissions.filter(
            (item) => item.sessionId !== input.sessionId
          );
          return {
            sessions: state.sessions.map((session) =>
              session.id === input.sessionId
                ? {
                    ...session,
                    ruasCertificationPending: pendingRecord,
                    updatedAt: nowIso,
                  }
                : session
            ),
            pendingRuasSubmissions: [
              ...filteredQueue,
              {
                sessionId: input.sessionId,
                ruasUserId: input.ruasUserId,
                ...(input.guideVersion ? { guideVersion: input.guideVersion } : {}),
                queuedAt: nowIso,
              },
            ],
          };
        });
      },

      retryPendingRuasCertifications: async (sessionId) => {
        const generation = dataGeneration;
        const ownerId = get().dataOwnerId;
        const isCurrent = () =>
          generation === dataGeneration && get().dataOwnerId === ownerId;

        const localQueue = get().pendingRuasSubmissions.filter(
          (item) => !sessionId || item.sessionId === sessionId
        );
        const flushedLocalIds = new Set<string>();

        for (const item of localQueue) {
          if (!isCurrent()) return;
          try {
            const res = await RuasService.submitCertification({
              sessionId: item.sessionId,
              ruasUserId: item.ruasUserId,
              ...(item.guideVersion ? { guideVersion: item.guideVersion } : {}),
            });
            if (!isCurrent()) return;
            flushedLocalIds.add(item.sessionId);
            if (res.status === 'synced') {
              get().setSessionRuasCertification(item.sessionId, res.certification);
            } else {
              get().setSessionRuasCertificationPending(item.sessionId, res.pending);
            }
          } catch (error) {
            if (error instanceof ApiError && error.kind === 'auth') {
              throw error;
            }
            if (error instanceof ApiError && error.status === 409) {
              flushedLocalIds.add(item.sessionId);
            }
            if (!shouldUseLocalFallback(error)) {
              throw error;
            }
          }
        }

        if (flushedLocalIds.size > 0 && isCurrent()) {
          set((state) => ({
            pendingRuasSubmissions: state.pendingRuasSubmissions.filter(
              (item) => !flushedLocalIds.has(item.sessionId)
            ),
          }));
        }

        const retryResult = await RuasService.retryPendingCertifications(
          sessionId
        );
        if (!isCurrent()) return;
        if (retryResult.sessions.length > 0) {
          const updatedMap = new Map(
            retryResult.sessions.map((s) => [s.id, s])
          );
          set((state) => ({
            sessions: state.sessions.map(
              (s) => updatedMap.get(s.id) ?? s
            ),
          }));
        }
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
          pendingRuasSubmissions: ownerChanged
            ? []
            : state.pendingRuasSubmissions,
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

          if (get().pendingRuasSubmissions.length > 0) {
            await get()
              .retryPendingRuasCertifications()
              .catch(() => undefined);
          }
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

      loadSession: async (sessionId) => {
        const generation = dataGeneration;
        const ownerId = get().dataOwnerId;
        const existing = get().sessions.find((item) => item.id === sessionId);
        if (existing?.detailLoaded === true) return existing;

        try {
          const session = await getSessionRequest(sessionId);
          if (generation !== dataGeneration || get().dataOwnerId !== ownerId) {
            return null;
          }
          set((state) => ({
            sessions: state.sessions.some((item) => item.id === sessionId)
              ? state.sessions.map((item) =>
                  item.id === sessionId ? session : item
                )
              : [session, ...state.sessions],
            error: null,
          }));
          return session;
        } catch {
          if (generation === dataGeneration && get().dataOwnerId === ownerId) {
            set({
              error:
                'Detail sesi tidak dapat dimuat. Periksa koneksi lalu coba lagi.',
            });
          }
          return null;
        }
      },

      deleteSession: async (sessionId) => {
        const generation = dataGeneration;
        const ownerId = get().dataOwnerId;
        set((state) => ({
          deletingSessionIds: state.deletingSessionIds.includes(sessionId)
            ? state.deletingSessionIds
            : [...state.deletingSessionIds, sessionId],
          error: null,
        }));

        const request = syncQueue.then(() => deleteSessionRequest(sessionId));
        syncQueue = request.catch(() => undefined);

        try {
          await request;
          if (generation !== dataGeneration || get().dataOwnerId !== ownerId) {
            return false;
          }
          set((state) => ({
            sessions: state.sessions.filter((item) => item.id !== sessionId),
            pendingSyncSessionIds: state.pendingSyncSessionIds.filter(
              (id) => id !== sessionId
            ),
            pendingRuasSubmissions: state.pendingRuasSubmissions.filter(
              (item) => item.sessionId !== sessionId
            ),
            activeSessionId:
              state.activeSessionId === sessionId
                ? null
                : state.activeSessionId,
          }));
          return true;
        } catch {
          if (generation === dataGeneration && get().dataOwnerId === ownerId) {
            set({
              error:
                'Sesi belum dihapus karena server tidak dapat dihubungi. Sesi tetap tersimpan. Coba lagi.',
            });
          }
          return false;
        } finally {
          if (generation === dataGeneration && get().dataOwnerId === ownerId) {
            set((state) => ({
              deletingSessionIds: state.deletingSessionIds.filter(
                (id) => id !== sessionId
              ),
            }));
          }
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
          if (get().deletingSessionIds.includes(sessionId)) return false;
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
          pendingRuasSubmissions: [],
          lastSyncedAt: null,
          activeSessionId: null,
          deletingSessionIds: [],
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
        pendingRuasSubmissions: state.pendingRuasSubmissions,
        lastSyncedAt: state.lastSyncedAt,
      }),
    }
  )
);
