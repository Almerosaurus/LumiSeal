import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Difficulty,
  TrainTrackerCatalogResponse,
  TrainTrackerExercise,
  TrainTrackerExerciseDetailResponse,
  TrainTrackerExerciseReference,
  TrainTrackerLevel,
  TrainTrackerOutdoorAdviceResponse,
  TrainTrackerSessionPreset,
} from '@/types';
import { requestJson, shouldUseLocalFallback } from './apiClient';
import { RUAS_AREA_PRESETS, type RuasAreaPreset } from './ruasService';
import {
  parseTrainTrackerCatalogResponse,
  parseTrainTrackerExerciseDetailResponse,
  parseTrainTrackerOutdoorAdviceResponse,
} from './validators';

const TRAINTRACKER_CACHE_STORAGE_KEY = 'lumiseal-traintracker-catalog-v1';
export const TRAINTRACKER_CACHE_TTL_MS = 45 * 60 * 1000;

interface StoredTrainTrackerCache {
  savedAtMs: number;
  payload: TrainTrackerCatalogResponse;
}

function mapLevelToDifficulty(level: TrainTrackerLevel): Difficulty {
  if (level === 'intermediate') return 'Intermediate';
  if (level === 'advanced') return 'Advanced';
  return 'Beginner';
}

export function buildExerciseReference(
  exercise: TrainTrackerExercise,
  fetchedAt: string,
  stale: boolean
): TrainTrackerExerciseReference {
  return {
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
    fetchedAt,
    stale,
  };
}

export function buildExerciseSessionPreset(
  exercise: TrainTrackerExercise
): TrainTrackerSessionPreset {
  const parts: string[] = [];
  if (exercise.guide.steps.length > 0) {
    parts.push(
      `Posisi awal & langkah gerakan: ${exercise.guide.steps
        .map((step, index) => `${index + 1}) ${step}`)
        .join(' ')}`
    );
  }
  if (exercise.guide.muscles) {
    parts.push(`Otot utama: ${exercise.guide.muscles}.`);
  }
  if (exercise.guide.mistakes.length > 0) {
    parts.push(`Kesalahan umum: ${exercise.guide.mistakes.join(' ')}`);
  }
  if (exercise.cue) {
    parts.push(`Cue kunci: ${exercise.cue}`);
  }

  return {
    topic: `Teknik ${exercise.name}`.slice(0, 200),
    objectives: (
      parts.join(' ').trim() ||
      `Menjelaskan posisi awal, langkah gerakan, otot utama, dan kesalahan umum pada teknik ${exercise.name}.`
    ).slice(0, 5000),
    difficulty: mapLevelToDifficulty(exercise.level),
  };
}

async function readStoredCatalog(): Promise<StoredTrainTrackerCache | null> {
  try {
    const raw = await AsyncStorage.getItem(TRAINTRACKER_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTrainTrackerCache>;
    if (
      !parsed ||
      typeof parsed.savedAtMs !== 'number' ||
      !Number.isFinite(parsed.savedAtMs)
    ) {
      return null;
    }
    return {
      savedAtMs: parsed.savedAtMs,
      payload: parseTrainTrackerCatalogResponse(parsed.payload),
    };
  } catch {
    return null;
  }
}

async function saveStoredCatalog(
  payload: TrainTrackerCatalogResponse,
  savedAtMs: number
): Promise<void> {
  try {
    const entry: StoredTrainTrackerCache = { savedAtMs, payload };
    await AsyncStorage.setItem(
      TRAINTRACKER_CACHE_STORAGE_KEY,
      JSON.stringify(entry)
    );
  } catch {
    // Cache persistence failures must not break primary flows.
  }
}

export async function clearTrainTrackerCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(TRAINTRACKER_CACHE_STORAGE_KEY);
  } catch {
    // Best-effort cleanup during logout.
  }
}

function resolveOutdoorArea(areaId: RuasAreaPreset['id']): RuasAreaPreset {
  return (
    RUAS_AREA_PRESETS.find((preset) => preset.id === areaId) ??
    RUAS_AREA_PRESETS[0]
  );
}

export const TrainTrackerService = {
  async getExercises(
    options: { forceRefresh?: boolean; nowMs?: number } = {}
  ): Promise<TrainTrackerCatalogResponse> {
    const nowMs = options.nowMs ?? Date.now();
    const cached = await readStoredCatalog();
    const isFresh =
      cached !== null &&
      !options.forceRefresh &&
      !cached.payload.stale &&
      nowMs - cached.savedAtMs < TRAINTRACKER_CACHE_TTL_MS;

    if (isFresh && cached) {
      return {
        ...cached.payload,
        source: 'cache',
        stale: false,
      };
    }

    const query = options.forceRefresh ? '?refresh=1' : '';
    try {
      const response = await requestJson<TrainTrackerCatalogResponse>(
        `/integrations/traintracker/exercises${query}`,
        { validate: parseTrainTrackerCatalogResponse }
      );
      if (!response.stale || !cached) {
        await saveStoredCatalog(response, nowMs);
      }
      return response;
    } catch (error) {
      if (!shouldUseLocalFallback(error) || !cached) {
        throw error;
      }
      return {
        ...cached.payload,
        source: 'cache',
        stale: true,
        warnings: [
          ...cached.payload.warnings,
          'Data mungkin kedaluwarsa — menampilkan cache katalog TrainTracker terakhir karena server tidak tersedia.',
        ],
      };
    }
  },

  async getExerciseDetail(
    exerciseId: string
  ): Promise<TrainTrackerExerciseDetailResponse> {
    try {
      return await requestJson<TrainTrackerExerciseDetailResponse>(
        `/integrations/traintracker/exercises/${encodeURIComponent(exerciseId)}`,
        { validate: parseTrainTrackerExerciseDetailResponse }
      );
    } catch (error) {
      if (!shouldUseLocalFallback(error)) throw error;
      const cached = await readStoredCatalog();
      const exercise = cached?.payload.exercises.find(
        (item) => item.id === exerciseId
      );
      if (!exercise || !cached) throw error;

      return {
        source: 'cache',
        stale: true,
        fetchedAt: cached.payload.fetchedAt,
        exercise,
        reference: buildExerciseReference(
          exercise,
          cached.payload.fetchedAt,
          true
        ),
        sessionPreset: buildExerciseSessionPreset(exercise),
        warnings: [
          'Data mungkin kedaluwarsa — detail latihan diambil dari cache perangkat TrainTracker.',
        ],
      };
    }
  },

  async getOutdoorAdvice(
    exerciseId: string,
    areaId: RuasAreaPreset['id'] = 'bandung-pusat'
  ): Promise<TrainTrackerOutdoorAdviceResponse> {
    const preset = resolveOutdoorArea(areaId);
    const query = `?exerciseId=${encodeURIComponent(exerciseId)}&lat=${encodeURIComponent(String(preset.lat))}&lon=${encodeURIComponent(String(preset.lon))}&radius=2000`;
    return requestJson<TrainTrackerOutdoorAdviceResponse>(
      `/integrations/traintracker/outdoor-advice${query}`,
      { validate: parseTrainTrackerOutdoorAdviceResponse }
    );
  },

  clearCache: clearTrainTrackerCache,
};
