import { ApiError } from '@/services/apiClient';
import { getProfile, updateProfile } from '@/services/authService';
import { RuasService } from '@/services/ruasService';
import { listSessions, upsertSession } from '@/services/sessionService';
import { EMPTY_PROFILE, useLearningStore } from '@/store/useLearningStore';
import type { AuthUser, LearningSession } from '@/types';
import {
  makeAssessment,
  makeSession,
  makeUserMessage,
} from '../test-utils/fixtures';

jest.mock('@/services/authService', () => ({
  getProfile: jest.fn(),
  updateProfile: jest.fn(),
}));

jest.mock('@/services/ruasService', () => ({
  RuasService: {
    submitCertification: jest.fn(),
    retryPendingCertifications: jest.fn(),
  },
}));

jest.mock('@/services/sessionService', () => ({
  listSessions: jest.fn(),
  upsertSession: jest.fn(),
}));

const mockedListSessions = listSessions as jest.MockedFunction<typeof listSessions>;
const mockedUpsertSession = upsertSession as jest.MockedFunction<typeof upsertSession>;
const mockedGetProfile = getProfile as jest.MockedFunction<typeof getProfile>;
const mockedUpdateProfile = updateProfile as jest.MockedFunction<typeof updateProfile>;
const mockedSubmitCert = RuasService.submitCertification as jest.MockedFunction<
  typeof RuasService.submitCertification
>;
const mockedRetryCert =
  RuasService.retryPendingCertifications as jest.MockedFunction<
    typeof RuasService.retryPendingCertifications
  >;

const user: AuthUser = {
  id: 'user-1',
  email: 'user@example.com',
  name: 'Pengajar Satu',
  role: 'Pelajar',
  bio: 'Bio pengajar',
};

describe('learning store', () => {
  beforeEach(() => {
    mockedListSessions.mockReset();
    mockedUpsertSession.mockReset();
    mockedGetProfile.mockReset();
    mockedUpdateProfile.mockReset();
    mockedSubmitCert.mockReset();
    mockedRetryCert.mockReset();
    mockedListSessions.mockResolvedValue([]);
    mockedUpsertSession.mockImplementation(async (session) => ({
      ...session,
      updatedAt: '2026-12-06T00:00:00.000Z',
    }));
    mockedGetProfile.mockResolvedValue({ profile: user });
    mockedRetryCert.mockResolvedValue({
      processed: 0,
      synced: 0,
      pending: 0,
      conflicts: 0,
      sessions: [],
    });
    useLearningStore.setState({
      profile: EMPTY_PROFILE,
      sessions: [],
      dataOwnerId: null,
      pendingSyncSessionIds: [],
      pendingRuasSubmissions: [],
      lastSyncedAt: null,
      activeSessionId: null,
      isStudentTyping: false,
      isLoading: false,
      error: null,
    });
  });

  test('creates a trimmed active session and queues it for synchronization', () => {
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
    expect(state.pendingSyncSessionIds).toContain(id);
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
    expect(state.pendingSyncSessionIds).toContain(id);
  });

  test('synchronizes a session and clears its pending flag', async () => {
    const id = useLearningStore.getState().createSession({
      topic: 'Fotosintesis',
      objectives: 'Memahami proses fotosintesis',
      difficulty: 'Beginner',
      documents: [
        { id: 'doc-1', name: 'materi.pdf', size: 100, uri: 'file://cache/materi.pdf' },
      ],
    });

    await expect(useLearningStore.getState().syncSession(id)).resolves.toBe(true);

    expect(mockedUpsertSession).toHaveBeenCalledWith(
      expect.objectContaining({ id })
    );
    expect(useLearningStore.getState().pendingSyncSessionIds).not.toContain(id);
    expect(useLearningStore.getState().lastSyncedAt).toEqual(expect.any(String));
  });

  test('keeps changes made during an in-flight request pending for the next sync', async () => {
    let notifyStarted!: () => void;
    let finishSync!: (session: LearningSession) => void;
    const started = new Promise<void>((resolve) => {
      notifyStarted = resolve;
    });
    mockedUpsertSession.mockImplementation(
      (session) =>
        new Promise<LearningSession>((resolve) => {
          finishSync = resolve;
          notifyStarted();
        })
    );
    const id = useLearningStore.getState().createSession({
      topic: 'Fotosintesis',
      objectives: 'Memahami proses fotosintesis',
      difficulty: 'Beginner',
      documents: [],
    });

    const request = useLearningStore.getState().syncSession(id);
    await started;
    useLearningStore.getState().addMessage(
      id,
      makeUserMessage('Pesan baru saat request berjalan.')
    );
    finishSync(makeSession({ id }));

    await expect(request).resolves.toBe(true);
    expect(useLearningStore.getState().pendingSyncSessionIds).toContain(id);
  });

  test('keeps offline changes pending when synchronization fails', async () => {
    mockedUpsertSession.mockRejectedValue(new ApiError('network', 'Offline'));
    const id = useLearningStore.getState().createSession({
      topic: 'Fotosintesis',
      objectives: 'Memahami proses fotosintesis',
      difficulty: 'Beginner',
      documents: [],
    });

    await expect(useLearningStore.getState().syncSession(id)).resolves.toBe(false);
    expect(useLearningStore.getState().pendingSyncSessionIds).toContain(id);
    expect(useLearningStore.getState().error).toContain('tersimpan di perangkat');
  });

  test('hydrates real server data and preserves still-pending local sessions', async () => {
    const localId = useLearningStore.getState().createSession({
      topic: 'Sesi lokal',
      objectives: 'Menyimpan sesi lokal',
      difficulty: 'Beginner',
      documents: [],
    });
    const remote = makeSession({ id: 'remote-session', topic: 'Sesi server' });
    mockedUpsertSession.mockRejectedValue(new ApiError('network', 'Offline'));
    mockedListSessions.mockResolvedValue([remote]);

    await expect(useLearningStore.getState().hydrateUserData(user)).resolves.toBe(true);

    expect(useLearningStore.getState().profile).toEqual(user);
    expect(useLearningStore.getState().sessions.map((session) => session.id)).toEqual(
      expect.arrayContaining([localId, 'remote-session'])
    );
    expect(useLearningStore.getState().sessions).toHaveLength(2);
  });

  test('does not mix cached data between account owners', async () => {
    useLearningStore.setState({
      dataOwnerId: 'another-user',
      sessions: [makeSession({ id: 'private-other-user' })],
    });

    await useLearningStore.getState().hydrateUserData(user);

    expect(useLearningStore.getState().sessions).toEqual([]);
    expect(useLearningStore.getState().dataOwnerId).toBe(user.id);
  });

  test('stale hydration cannot restore data after logout', async () => {
    let notifyStarted!: () => void;
    let finishRequest!: (sessions: LearningSession[]) => void;
    const started = new Promise<void>((resolve) => {
      notifyStarted = resolve;
    });
    mockedListSessions.mockImplementation(
      () =>
        new Promise<LearningSession[]>((resolve) => {
          finishRequest = resolve;
          notifyStarted();
        })
    );

    const hydration = useLearningStore.getState().hydrateUserData(user);
    await started;
    useLearningStore.getState().resetUserData();
    finishRequest([makeSession({ id: 'stale-private-session' })]);

    await expect(hydration).resolves.toBe(false);
    expect(useLearningStore.getState().sessions).toEqual([]);
    expect(useLearningStore.getState().dataOwnerId).toBeNull();
    expect(useLearningStore.getState().isLoading).toBe(false);
  });

  test('persists trainTrackerReference on createSession and queues/retries pending RUAS certification', async () => {
    const id = useLearningStore.getState().createSession({
      topic: 'Teknik Barbell Bench Press',
      objectives: 'Jelaskan posisi awal, langkah, otot utama, dan kesalahan umum.',
      difficulty: 'Beginner',
      documents: [],
      trainTrackerReference: {
        exerciseId: 'gym_bench_press',
        name: 'Barbell Bench Press',
        sport: 'gym',
        focus: 'chest',
        level: 'beginner',
        locations: ['gym'],
        muscles: 'Dada, bahu depan, trisep',
        keyPoints: ['Berbaring di bench'],
        commonMistakes: ['Bar dipantulkan'],
        cue: 'Belikat dirapatkan',
        easier: 'Dumbbell Floor Press',
        harder: 'Paused Bench Press',
        fetchedAt: '2026-12-10T06:00:00.000Z',
        stale: false,
      },
    });
    useLearningStore.getState().completeSession(id, makeAssessment(88));
    expect(useLearningStore.getState().sessions[0].trainTrackerReference?.exerciseId).toBe(
      'gym_bench_press'
    );

    const ruasUuid = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    useLearningStore.getState().queueLocalRuasSubmission(
      { sessionId: id, ruasUserId: ruasUuid, guideVersion: '1.0' },
      'Server offline'
    );
    expect(useLearningStore.getState().pendingRuasSubmissions).toHaveLength(1);
    expect(useLearningStore.getState().sessions[0].ruasCertification).toBeUndefined();
    expect(useLearningStore.getState().sessions[0].ruasCertificationPending?.status).toBe(
      'pending_sync'
    );

    const cert = {
      sessionId: id,
      ruasUserId: ruasUuid,
      guideVersion: '1.0',
      score: 88,
      passed: true,
      tier: 'tersertifikasi' as const,
      completedAt: '2026-12-10T06:10:00.000Z',
      submittedAt: '2026-12-10T06:10:01.000Z',
      misconceptionCodes: [],
    };
    mockedSubmitCert.mockResolvedValueOnce({
      status: 'synced',
      certification: cert,
      session: {
        ...useLearningStore.getState().sessions[0],
        ruasCertification: cert,
        ruasCertificationPending: undefined,
      },
    });

    await useLearningStore.getState().retryPendingRuasCertifications(id);
    expect(useLearningStore.getState().pendingRuasSubmissions).toHaveLength(0);
    expect(useLearningStore.getState().sessions[0].ruasCertification?.tier).toBe(
      'tersertifikasi'
    );
    expect(useLearningStore.getState().sessions[0].ruasCertificationPending).toBeUndefined();
  });
});
