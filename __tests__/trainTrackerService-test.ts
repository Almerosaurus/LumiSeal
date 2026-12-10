import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, requestJson } from '@/services/apiClient';
import {
  clearTrainTrackerCache,
  TRAINTRACKER_CACHE_TTL_MS,
  TrainTrackerService,
} from '@/services/trainTrackerService';
import type {
  TrainTrackerCatalogResponse,
  TrainTrackerExercise,
  TrainTrackerExerciseDetailResponse,
  TrainTrackerOutdoorAdviceResponse,
} from '@/types';

jest.mock('@/services/apiClient', () => ({
  ...jest.requireActual('@/services/apiClient'),
  requestJson: jest.fn(),
}));

const mockedRequest = requestJson as jest.MockedFunction<typeof requestJson>;

function makeBenchPressExercise(): TrainTrackerExercise {
  return {
    id: 'gym_bench_press',
    sport: 'gym',
    focus: 'chest',
    name: 'Barbell Bench Press',
    kind: 'compound',
    equipment: 'full',
    locations: ['gym'],
    level: 'beginner',
    stress: ['shoulder', 'wrist'],
    dose: '',
    cue: 'Belikat dirapatkan, turunkan bar ke dada bawah secara terkontrol.',
    pattern: 'bench',
    metric: 'strength',
    guide: {
      muscles: 'Dada, bahu depan, trisep',
      steps: [
        'Berbaring, mata tepat di bawah bar, kaki menapak kuat di lantai.',
        'Dorong bar ke atas sampai lengan lurus tanpa mengangkat pinggul.',
      ],
      mistakes: ['Bar dipantulkan dari dada.'],
      easier: 'Dumbbell Floor Press',
      harder: 'Jeda 1 detik di dada (paused bench)',
    },
  };
}

function makeCatalogResponse(
  overrides: Partial<TrainTrackerCatalogResponse> = {}
): TrainTrackerCatalogResponse {
  return {
    source: 'live',
    stale: false,
    etag: '"tt-etag-1"',
    fetchedAt: '2026-12-10T06:00:00.000Z',
    expiresAt: '2026-12-10T06:45:00.000Z',
    total: 1,
    sports: ['gym'],
    exercises: [makeBenchPressExercise()],
    warnings: [],
    ...overrides,
  };
}

describe('TrainTrackerService', () => {
  beforeEach(async () => {
    mockedRequest.mockReset();
    await AsyncStorage.clear();
  });

  test('fetches catalog, caches in AsyncStorage, and hits cache within TTL', async () => {
    const liveCatalog = makeCatalogResponse();
    mockedRequest.mockResolvedValueOnce(liveCatalog);
    const baseMs = Date.parse('2026-12-10T06:00:00.000Z');

    const first = await TrainTrackerService.getExercises({ nowMs: baseMs });
    expect(first.source).toBe('live');
    expect(first.exercises).toHaveLength(1);
    expect(mockedRequest).toHaveBeenCalledTimes(1);

    const second = await TrainTrackerService.getExercises({
      nowMs: baseMs + 10 * 60 * 1000,
    });
    expect(second.source).toBe('cache');
    expect(second.stale).toBe(false);
    expect(mockedRequest).toHaveBeenCalledTimes(1);
  });

  test('falls back to stale AsyncStorage cache with "Data mungkin kedaluwarsa" after TTL when API fails', async () => {
    const liveCatalog = makeCatalogResponse();
    mockedRequest.mockResolvedValueOnce(liveCatalog);
    const baseMs = Date.parse('2026-12-10T06:00:00.000Z');
    await TrainTrackerService.getExercises({ nowMs: baseMs });

    mockedRequest.mockRejectedValueOnce(new ApiError('network', 'Offline'));

    const fallback = await TrainTrackerService.getExercises({
      nowMs: baseMs + TRAINTRACKER_CACHE_TTL_MS + 1000,
    });
    expect(fallback.source).toBe('cache');
    expect(fallback.stale).toBe(true);
    expect(fallback.warnings.some((w) => w.includes('Data mungkin kedaluwarsa'))).toBe(
      true
    );
  });

  test('rethrows when cache is empty or auth fails', async () => {
    mockedRequest.mockRejectedValueOnce(new ApiError('network', 'Offline'));
    await expect(TrainTrackerService.getExercises()).rejects.toMatchObject({
      kind: 'network',
    });

    mockedRequest.mockResolvedValueOnce(makeCatalogResponse());
    await TrainTrackerService.getExercises({ nowMs: 1000 });

    mockedRequest.mockRejectedValueOnce(new ApiError('auth', 'Unauthorized', 401));
    await expect(
      TrainTrackerService.getExercises({ forceRefresh: true })
    ).rejects.toMatchObject({ kind: 'auth' });
  });

  test('getExerciseDetail falls back to cached catalog item when server is unavailable', async () => {
    mockedRequest.mockResolvedValueOnce(makeCatalogResponse());
    await TrainTrackerService.getExercises({ nowMs: 1000 });

    mockedRequest.mockRejectedValueOnce(new ApiError('timeout', 'Timeout'));
    const detail = await TrainTrackerService.getExerciseDetail('gym_bench_press');

    expect(detail.source).toBe('cache');
    expect(detail.stale).toBe(true);
    expect(detail.sessionPreset.topic).toBe('Teknik Barbell Bench Press');
    expect(detail.sessionPreset.difficulty).toBe('Beginner');
    expect(detail.reference.keyPoints).toHaveLength(2);
    expect(detail.reference.commonMistakes).toEqual([
      'Bar dipantulkan dari dada.',
    ]);
    expect(detail.reference.easier).toBe('Dumbbell Floor Press');
    expect(detail.reference.harder).toBe('Jeda 1 detik di dada (paused bench)');
    expect(detail.warnings[0]).toContain('Data mungkin kedaluwarsa');
  });

  test('getExerciseDetail calls backend endpoint when online', async () => {
    const exercise = makeBenchPressExercise();
    const response: TrainTrackerExerciseDetailResponse = {
      source: 'live',
      stale: false,
      fetchedAt: '2026-12-10T06:00:00.000Z',
      exercise,
      reference: {
        exerciseId: exercise.id,
        name: exercise.name,
        sport: exercise.sport,
        focus: exercise.focus,
        level: exercise.level,
        locations: exercise.locations,
        muscles: exercise.guide.muscles,
        keyPoints: exercise.guide.steps,
        commonMistakes: exercise.guide.mistakes,
        cue: exercise.cue,
        easier: exercise.guide.easier,
        harder: exercise.guide.harder,
        fetchedAt: '2026-12-10T06:00:00.000Z',
        stale: false,
      },
      sessionPreset: {
        topic: 'Teknik Barbell Bench Press',
        objectives: 'Langkah & kesalahan umum',
        difficulty: 'Beginner',
      },
      warnings: [],
    };
    mockedRequest.mockResolvedValueOnce(response);

    const result = await TrainTrackerService.getExerciseDetail('gym_bench_press');
    expect(result.source).toBe('live');
    expect(mockedRequest).toHaveBeenCalledWith(
      '/integrations/traintracker/exercises/gym_bench_press',
      expect.objectContaining({ validate: expect.any(Function) })
    );
  });

  test('getOutdoorAdvice queries backend with Bandung coordinates and radius 2000', async () => {
    const advice: TrainTrackerOutdoorAdviceResponse = {
      exerciseId: 'run_walk',
      exerciseName: 'Run-Walk (lari-jalan)',
      isOutdoor: true,
      area: { lat: -6.9147, lon: 107.6098, radius: 2000 },
      safetyLevel: 'aman',
      basedOn: 'weather-only',
      summary: 'Cuaca cerah.',
      reasons: ['Cuaca cerah'],
      bestTimeSuggestion: 'Pagi',
      weather: null,
      roadRisk: null,
      indoorAlternatives: [],
      warnings: [],
      fetchedAt: '2026-12-10T06:00:00.000Z',
      stale: false,
    };
    mockedRequest.mockResolvedValueOnce(advice);

    const res = await TrainTrackerService.getOutdoorAdvice('run_walk', 'bandung-pusat');
    expect(res.safetyLevel).toBe('aman');
    expect(mockedRequest).toHaveBeenCalledWith(
      '/integrations/traintracker/outdoor-advice?exerciseId=run_walk&lat=-6.9147&lon=107.6098&radius=2000',
      expect.objectContaining({ validate: expect.any(Function) })
    );
  });

  test('clearTrainTrackerCache clears stored catalog', async () => {
    mockedRequest.mockResolvedValueOnce(makeCatalogResponse());
    await TrainTrackerService.getExercises({ nowMs: 1000 });
    expect(
      await AsyncStorage.getItem('lumiseal-traintracker-catalog-v1')
    ).not.toBeNull();

    await clearTrainTrackerCache();
    expect(
      await AsyncStorage.getItem('lumiseal-traintracker-catalog-v1')
    ).toBeNull();
  });
});
