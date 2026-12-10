import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, postJson, requestJson } from '@/services/apiClient';
import { clearRuasCache, RuasService } from '@/services/ruasService';
import type { RuasStudyCasesResponse } from '@/types';
import { makeSession } from '../test-utils/fixtures';

jest.mock('@/services/apiClient', () => ({
  ...jest.requireActual('@/services/apiClient'),
  requestJson: jest.fn(),
  postJson: jest.fn(),
}));

const mockedRequest = requestJson as jest.MockedFunction<typeof requestJson>;
const mockedPost = postJson as jest.MockedFunction<typeof postJson>;

function makeStudyCasesResponse(
  overrides: Partial<RuasStudyCasesResponse> = {}
): RuasStudyCasesResponse {
  return {
    area: { lat: -6.9147, lon: 107.6098, radius: 5000 },
    source: 'live',
    stale: false,
    fetchedAt: '2026-12-10T03:00:00.000Z',
    riskApiAvailable: false,
    warnings: [],
    weather: {
      latitude: -6.9,
      longitude: 107.6,
      at: '2026-12-10T03:00:00Z',
      temperatureC: 23.4,
      precipitationMm: 0,
      precipitationProbability: 10,
      windSpeedKmh: 3.2,
      source: 'Open-Meteo',
      fetchedAt: '2026-12-10T03:00:00Z',
      stale: false,
    },
    roadRisk: null,
    incidents: [
      {
        id: 'inc-1',
        incidentType: 'flood',
        severity: 'medium',
        latitude: -6.8929,
        longitude: 107.6307,
        locationLabel: 'Jalan Batik Ayu No. 30, Bandung',
        status: 'confirmed',
        reportCount: 2,
        ongoingAccounts: 3,
        createdAt: '2026-12-09T11:40:32Z',
        distanceMeters: 1200,
      },
    ],
    studyCases: [
      {
        id: 'ruas-guide-certification',
        source: 'ruas-guide',
        title: 'Panduan Pelaporan Kondisi Jalan RUAS',
        subtitle: 'Materi latihan resmi untuk Sertifikasi Pelapor RUAS',
        topic: 'Panduan Pelaporan Kondisi Jalan RUAS',
        objectives:
          'Menjelaskan incident_type dan severity beserta contoh laporan yang baik.',
        difficulty: 'Beginner',
        keyConcepts: ['incident_type', 'severity'],
        isCertificationPreset: true,
      },
    ],
    ...overrides,
  };
}

describe('RuasService', () => {
  beforeEach(async () => {
    mockedRequest.mockReset();
    mockedPost.mockReset();
    await AsyncStorage.clear();
  });

  test('fetches study cases and caches successful response in AsyncStorage', async () => {
    const livePayload = makeStudyCasesResponse();
    mockedRequest.mockResolvedValue(livePayload);

    const result = await RuasService.getStudyCases('bandung-pusat');

    expect(result.source).toBe('live');
    expect(mockedRequest).toHaveBeenCalledWith(
      '/integrations/ruas/study-cases?lat=-6.9147&lon=107.6098&radius=5000',
      expect.objectContaining({ validate: expect.any(Function) })
    );

    const rawCache = await AsyncStorage.getItem('lumiseal-ruas-cache-v1');
    expect(rawCache).not.toBeNull();
    expect(JSON.parse(rawCache ?? '{}')['bandung-pusat'].incidents).toHaveLength(1);
  });

  test('falls back to cached study cases when backend times out or is unreachable', async () => {
    const livePayload = makeStudyCasesResponse();
    mockedRequest.mockResolvedValueOnce(livePayload);
    await RuasService.getStudyCases('bandung-pusat');

    mockedRequest.mockRejectedValueOnce(
      new ApiError('timeout', 'Server tidak merespons dalam 10 detik.')
    );

    const fallbackResult = await RuasService.getStudyCases('bandung-pusat');
    expect(fallbackResult.source).toBe('cache');
    expect(fallbackResult.stale).toBe(true);
    expect(fallbackResult.incidents).toHaveLength(1);
    expect(fallbackResult.warnings.some((w) => w.includes('cache'))).toBe(true);
  });

  test('rethrows error when offline and device cache is empty or auth failed', async () => {
    mockedRequest.mockRejectedValueOnce(new ApiError('network', 'Offline'));
    await expect(RuasService.getStudyCases('cibeunying')).rejects.toMatchObject({
      kind: 'network',
    });

    mockedRequest.mockResolvedValueOnce(makeStudyCasesResponse());
    await RuasService.getStudyCases('bandung-pusat');

    mockedRequest.mockRejectedValueOnce(new ApiError('auth', 'Unauthorized', 401));
    await expect(RuasService.getStudyCases('bandung-pusat')).rejects.toMatchObject({
      kind: 'auth',
    });
  });

  test('clearRuasCache removes stored cache across accounts', async () => {
    mockedRequest.mockResolvedValueOnce(makeStudyCasesResponse());
    await RuasService.getStudyCases('bandung-pusat');
    expect(await AsyncStorage.getItem('lumiseal-ruas-cache-v1')).not.toBeNull();

    await clearRuasCache();
    expect(await AsyncStorage.getItem('lumiseal-ruas-cache-v1')).toBeNull();
  });

  test('submits certification directly via postJson and supports synced and pending_sync responses', async () => {
    const session = makeSession({ id: 'session-ruas-1', status: 'completed' });
    const cert = {
      sessionId: session.id,
      ruasUserId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      guideVersion: '2026-12',
      score: 85,
      passed: true,
      tier: 'tersertifikasi' as const,
      completedAt: '2026-12-10T04:00:00Z',
      submittedAt: '2026-12-10T04:00:01Z',
      misconceptionCodes: [],
    };
    mockedPost.mockResolvedValueOnce({
      status: 'synced',
      certification: cert,
      session: { ...session, ruasCertification: cert },
    });

    const result = await RuasService.submitCertification({
      sessionId: session.id,
      ruasUserId: cert.ruasUserId,
      guideVersion: '2026-12',
    });

    expect(result.status).toBe('synced');
    if (result.status === 'synced') {
      expect(result.certification.passed).toBe(true);
    }
    expect(mockedPost).toHaveBeenCalledWith(
      '/integrations/ruas/certifications',
      {
        sessionId: session.id,
        ruasUserId: cert.ruasUserId,
        guideVersion: '2026-12',
      },
      expect.objectContaining({ validate: expect.any(Function) })
    );

    const pending = {
      sessionId: session.id,
      ruasUserId: cert.ruasUserId,
      guideVersion: '1.0',
      score: 85,
      misconceptionCodes: [],
      status: 'pending_sync' as const,
      attempts: 1,
      lastError: 'RUAS down',
      createdAt: '2026-12-10T04:00:00Z',
      updatedAt: '2026-12-10T04:00:00Z',
    };
    mockedPost.mockResolvedValueOnce({
      status: 'pending_sync',
      pending,
      session: { ...session, ruasCertificationPending: pending },
    });

    const queued = await RuasService.submitCertification({
      sessionId: session.id,
      ruasUserId: cert.ruasUserId,
    });
    expect(queued.status).toBe('pending_sync');

    mockedPost.mockResolvedValueOnce({
      processed: 1,
      synced: 1,
      pending: 0,
      conflicts: 0,
      sessions: [{ ...session, ruasCertification: cert }],
    });
    const retried = await RuasService.retryPendingCertifications(session.id);
    expect(retried.synced).toBe(1);
    expect(mockedPost).toHaveBeenLastCalledWith(
      '/integrations/ruas/certifications/retry',
      { sessionId: session.id },
      expect.objectContaining({ validate: expect.any(Function) })
    );
  });
});
