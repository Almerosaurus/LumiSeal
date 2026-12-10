import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, requestJson } from '@/services/apiClient';
import { clearRuasCache, RuasService } from '@/services/ruasService';
import type { RuasStudyCasesResponse } from '@/types';

jest.mock('@/services/apiClient', () => ({
  ...jest.requireActual('@/services/apiClient'),
  requestJson: jest.fn(),
}));

const mockedRequest = requestJson as jest.MockedFunction<typeof requestJson>;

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
});
