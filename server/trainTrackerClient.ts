import type {
  Difficulty,
  TrainTrackerCatalogResponse,
  TrainTrackerExercise,
  TrainTrackerExerciseDetailResponse,
  TrainTrackerExerciseGuide,
  TrainTrackerExerciseReference,
  TrainTrackerLevel,
  TrainTrackerSessionPreset,
} from './types.ts';
import { HttpError } from './validation.ts';

const DEFAULT_TRAINTRACKER_BASE_URL = 'https://oktoirghi.stei.fun/api';
const DEFAULT_TRAINTRACKER_TIMEOUT_MS = 8000;
const DEFAULT_TRAINTRACKER_CACHE_TTL_MS = 45 * 60 * 1000;

export interface TrainTrackerClientConfig {
  baseUrl?: string;
  timeoutMs?: number;
  cacheTtlMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export interface TrainTrackerCatalogFilters {
  sport?: string;
  q?: string;
  level?: string;
  location?: string;
  forceRefresh?: boolean;
}

export class TrainTrackerHttpError extends HttpError {
  readonly retryAfter?: string;

  constructor(status: number, message: string, retryAfter?: string) {
    super(status, message);
    this.retryAfter = retryAfter;
  }
}

class TrainTrackerUpstreamError extends Error {
  readonly kind: 'timeout' | 'network' | 'http' | 'validation';
  readonly status?: number;
  readonly retryAfter?: string;

  constructor(
    kind: 'timeout' | 'network' | 'http' | 'validation',
    message: string,
    details: { status?: number; retryAfter?: string } = {}
  ) {
    super(message);
    this.kind = kind;
    this.status = details.status;
    this.retryAfter = details.retryAfter;
  }
}

interface BundleCacheEntry {
  cachedAtMs: number;
  fetchedAt: string;
  etag: string | null;
  exercises: TrainTrackerExercise[];
  sports: string[];
}

export interface TrainTrackerClient {
  getCatalog(
    filters?: TrainTrackerCatalogFilters
  ): Promise<TrainTrackerCatalogResponse>;
  getExerciseById(
    exerciseId: string
  ): Promise<TrainTrackerExerciseDetailResponse>;
}

function parsePositiveInt(
  raw: string | number | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const num = typeof raw === 'number' ? raw : Number(raw?.trim());
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TrainTrackerUpstreamError('validation', `${label} tidak valid.`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TrainTrackerUpstreamError(
      'validation',
      `${label} harus berupa string yang tidak kosong.`
    );
  }
  return value.trim();
}

function optionalString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function stringList(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new TrainTrackerUpstreamError(
      'validation',
      `${label} harus berupa array.`
    );
  }
  return value
    .map((item, idx) => {
      if (typeof item !== 'string') {
        throw new TrainTrackerUpstreamError(
          'validation',
          `${label}[${idx}] harus berupa string.`
        );
      }
      return item.trim();
    })
    .filter(Boolean);
}

function parseLevel(value: unknown): TrainTrackerLevel {
  if (
    value === 'beginner' ||
    value === 'intermediate' ||
    value === 'advanced'
  ) {
    return value;
  }
  throw new TrainTrackerUpstreamError(
    'validation',
    'level latihan TrainTracker tidak valid.'
  );
}

function parseGuide(raw: unknown): TrainTrackerExerciseGuide {
  const obj = asObject(raw, 'exercise.guide');
  return {
    muscles: optionalString(obj.muscles),
    steps: stringList(obj.steps, 'exercise.guide.steps'),
    mistakes: Array.isArray(obj.mistakes)
      ? stringList(obj.mistakes, 'exercise.guide.mistakes')
      : [],
    easier: optionalString(obj.easier),
    harder: optionalString(obj.harder),
  };
}

function parseExercise(raw: unknown): TrainTrackerExercise {
  const obj = asObject(raw, 'TrainTrackerExercise');
  const locations = Array.isArray(obj.locations)
    ? stringList(obj.locations, 'exercise.locations')
    : [];
  const stress = Array.isArray(obj.stress)
    ? stringList(obj.stress, 'exercise.stress')
    : [];

  return {
    id: requireString(obj.id, 'exercise.id'),
    sport: requireString(obj.sport, 'exercise.sport'),
    focus: optionalString(obj.focus),
    name: requireString(obj.name, 'exercise.name'),
    kind: optionalString(obj.kind),
    equipment: optionalString(obj.equipment),
    locations,
    level: parseLevel(obj.level),
    stress,
    dose: optionalString(obj.dose),
    cue: optionalString(obj.cue),
    pattern: optionalString(obj.pattern),
    metric: optionalString(obj.metric),
    guide: parseGuide(obj.guide),
  };
}

function parseBundleExercises(raw: unknown): TrainTrackerExercise[] {
  const obj = asObject(raw, 'TrainTrackerBundle');
  const rawList = Array.isArray(obj.exercises)
    ? obj.exercises
    : obj.data &&
        typeof obj.data === 'object' &&
        !Array.isArray(obj.data) &&
        Array.isArray((obj.data as Record<string, unknown>).exercises)
      ? ((obj.data as Record<string, unknown>).exercises as unknown[])
      : null;
  if (!rawList || rawList.length === 0) {
    throw new TrainTrackerUpstreamError(
      'validation',
      'Katalog TrainTracker tidak berisi daftar latihan yang valid.'
    );
  }
  return rawList.map(parseExercise);
}

export function mapTrainTrackerLevelToDifficulty(
  level: TrainTrackerLevel
): Difficulty {
  if (level === 'intermediate') return 'Intermediate';
  if (level === 'advanced') return 'Advanced';
  return 'Beginner';
}

export function buildTrainTrackerReference(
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

export function buildTrainTrackerSessionPreset(
  exercise: TrainTrackerExercise
): TrainTrackerSessionPreset {
  const topic = `Teknik ${exercise.name}`.slice(0, 200);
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

  const objectives =
    parts.join(' ').trim() ||
    `Menjelaskan posisi awal, langkah gerakan, otot utama, dan kesalahan umum pada teknik ${exercise.name}.`;

  return {
    topic,
    objectives: objectives.slice(0, 5000),
    difficulty: mapTrainTrackerLevelToDifficulty(exercise.level),
  };
}

/** Selects real indoor exercises (`gym` or `home`) from the TrainTracker catalog. */
export function findIndoorAlternatives(
  exercise: TrainTrackerExercise,
  catalog: TrainTrackerExercise[],
  limit = 3
): TrainTrackerExercise[] {
  const candidates = catalog.filter(
    (item) =>
      item.id !== exercise.id &&
      (item.locations.includes('gym') || item.locations.includes('home'))
  );

  const scored = candidates.map((item) => {
    let rank = 0;
    if (item.locations.includes('home')) rank += 3;
    if (item.equipment === 'none' || item.equipment === 'home') rank += 2;
    if (exercise.focus && item.focus === exercise.focus) rank += 3;
    if (item.level === exercise.level) rank += 2;
    if (item.sport === 'gym') rank += 1;
    return { item, rank };
  });

  scored.sort((a, b) => b.rank - a.rank);
  return scored.slice(0, limit).map((entry) => entry.item);
}

function filterExercises(
  exercises: TrainTrackerExercise[],
  filters: TrainTrackerCatalogFilters
): TrainTrackerExercise[] {
  const sportFilter = filters.sport?.trim().toLowerCase();
  const levelFilter = filters.level?.trim().toLowerCase();
  const locationFilter = filters.location?.trim().toLowerCase();
  const queryFilter = filters.q?.trim().toLowerCase();

  return exercises.filter((item) => {
    if (sportFilter && item.sport.toLowerCase() !== sportFilter) return false;
    if (levelFilter && item.level.toLowerCase() !== levelFilter) return false;
    if (
      locationFilter &&
      !item.locations.some((loc) => loc.toLowerCase() === locationFilter)
    ) {
      return false;
    }
    if (queryFilter) {
      const haystack = [
        item.name,
        item.sport,
        item.focus,
        item.guide.muscles,
        item.cue,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(queryFilter)) return false;
    }
    return true;
  });
}

function extractSports(exercises: TrainTrackerExercise[]): string[] {
  return [...new Set(exercises.map((item) => item.sport))];
}

export function createTrainTrackerClient(
  config: TrainTrackerClientConfig = {}
): TrainTrackerClient {
  const baseUrl = (
    config.baseUrl ??
    process.env.TRAINTRACKER_BASE_URL ??
    DEFAULT_TRAINTRACKER_BASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const timeoutMs = parsePositiveInt(
    config.timeoutMs ?? process.env.TRAINTRACKER_TIMEOUT_MS,
    DEFAULT_TRAINTRACKER_TIMEOUT_MS,
    500,
    30_000
  );
  const cacheTtlMs = parsePositiveInt(
    config.cacheTtlMs ?? process.env.TRAINTRACKER_CACHE_TTL_MS,
    DEFAULT_TRAINTRACKER_CACHE_TTL_MS,
    0,
    7_200_000
  );
  const fetchImpl = config.fetchImpl ?? fetch;
  const now = config.now ?? (() => Date.now());
  let bundleCache: BundleCacheEntry | null = null;

  async function requestTrainTracker(
    path: string,
    extraHeaders: Record<string, string> = {}
  ): Promise<{
    status: number;
    etag: string | null;
    retryAfter?: string;
    body: unknown;
  }> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetchImpl(`${baseUrl}${path}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...extraHeaders,
        },
        signal: controller.signal,
      });

      const etag = response.headers.get('etag');
      const retryAfter = response.headers.get('retry-after') ?? undefined;

      if (response.status === 304) {
        return { status: 304, etag, retryAfter, body: null };
      }

      const rawText = await response.text();
      let parsedBody: unknown = null;
      if (rawText) {
        try {
          parsedBody = JSON.parse(rawText);
        } catch {
          if (!response.ok) {
            throw new TrainTrackerUpstreamError(
              'http',
              `TrainTracker mengembalikan HTTP ${response.status}.`,
              { status: response.status, retryAfter }
            );
          }
          throw new TrainTrackerUpstreamError(
            'validation',
            'Respons TrainTracker bukan JSON yang valid.'
          );
        }
      }

      if (!response.ok) {
        const errorObj =
          parsedBody && typeof parsedBody === 'object'
            ? (parsedBody as { error?: unknown; message?: unknown })
            : undefined;
        const message =
          typeof errorObj?.message === 'string' && errorObj.message.trim()
            ? errorObj.message.trim()
            : typeof errorObj?.error === 'string' && errorObj.error.trim()
              ? errorObj.error.trim()
              : `TrainTracker mengembalikan HTTP ${response.status}.`;
        throw new TrainTrackerUpstreamError('http', message, {
          status: response.status,
          retryAfter,
        });
      }

      return { status: response.status, etag, retryAfter, body: parsedBody };
    } catch (error) {
      if (error instanceof TrainTrackerUpstreamError) throw error;
      if (timedOut) {
        throw new TrainTrackerUpstreamError(
          'timeout',
          `Server TrainTracker tidak merespons dalam ${Math.max(1, Math.round(timeoutMs / 1000))} detik.`
        );
      }
      throw new TrainTrackerUpstreamError(
        'network',
        error instanceof Error && error.message
          ? `Gagal menghubungi TrainTracker: ${error.message}`
          : 'Gagal menghubungi TrainTracker.'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async getCatalog(
      filters: TrainTrackerCatalogFilters = {}
    ): Promise<TrainTrackerCatalogResponse> {
      const currentMs = now();
      const cacheFresh =
        bundleCache !== null &&
        !filters.forceRefresh &&
        cacheTtlMs > 0 &&
        currentMs - bundleCache.cachedAtMs < cacheTtlMs;

      if (cacheFresh && bundleCache) {
        const filtered = filterExercises(bundleCache.exercises, filters);
        return {
          source: 'cache',
          stale: false,
          etag: bundleCache.etag,
          fetchedAt: bundleCache.fetchedAt,
          expiresAt: new Date(
            bundleCache.cachedAtMs + cacheTtlMs
          ).toISOString(),
          total: filtered.length,
          sports: bundleCache.sports,
          exercises: filtered,
          warnings: [],
        };
      }

      try {
        const headers: Record<string, string> = {};
        if (bundleCache?.etag) {
          headers['If-None-Match'] = bundleCache.etag;
        }
        const res = await requestTrainTracker('/catalog/bundle', headers);

        if (res.status === 304 && bundleCache) {
          const refreshedAt = new Date(currentMs).toISOString();
          bundleCache = {
            ...bundleCache,
            cachedAtMs: currentMs,
            fetchedAt: refreshedAt,
            etag: res.etag ?? bundleCache.etag,
          };
          const filtered = filterExercises(bundleCache.exercises, filters);
          return {
            source: 'live',
            stale: false,
            etag: bundleCache.etag,
            fetchedAt: bundleCache.fetchedAt,
            expiresAt: new Date(currentMs + cacheTtlMs).toISOString(),
            total: filtered.length,
            sports: bundleCache.sports,
            exercises: filtered,
            warnings: [],
          };
        }

        const exercises = parseBundleExercises(res.body);
        const sports = extractSports(exercises);
        const fetchedAt = new Date(currentMs).toISOString();
        bundleCache = {
          cachedAtMs: currentMs,
          fetchedAt,
          etag: res.etag ?? null,
          exercises,
          sports,
        };

        const filtered = filterExercises(exercises, filters);
        return {
          source: 'live',
          stale: false,
          etag: bundleCache.etag,
          fetchedAt,
          expiresAt: new Date(currentMs + cacheTtlMs).toISOString(),
          total: filtered.length,
          sports,
          exercises: filtered,
          warnings: [],
        };
      } catch (error) {
        if (bundleCache) {
          const filtered = filterExercises(bundleCache.exercises, filters);
          const reason =
            error instanceof Error ? error.message : 'kesalahan upstream.';
          return {
            source: 'cache',
            stale: true,
            etag: bundleCache.etag,
            fetchedAt: bundleCache.fetchedAt,
            expiresAt: new Date(
              bundleCache.cachedAtMs + cacheTtlMs
            ).toISOString(),
            total: filtered.length,
            sports: bundleCache.sports,
            exercises: filtered,
            warnings: [
              `Data mungkin kedaluwarsa — menampilkan cache katalog TrainTracker terakhir (${reason}).`,
            ],
          };
        }

        if (
          error instanceof TrainTrackerUpstreamError &&
          error.status === 429
        ) {
          throw new TrainTrackerHttpError(
            429,
            error.message || 'Batas permintaan TrainTracker tercapai.',
            error.retryAfter
          );
        }

        throw new HttpError(
          503,
          error instanceof Error
            ? error.message
            : 'Katalog TrainTracker sedang tidak tersedia.'
        );
      }
    },

    async getExerciseById(
      exerciseId: string
    ): Promise<TrainTrackerExerciseDetailResponse> {
      const currentMs = now();
      try {
        const res = await requestTrainTracker(
          `/catalog/exercises/${encodeURIComponent(exerciseId)}`
        );
        const wrapper = asObject(res.body, 'TrainTrackerExerciseDetail');
        const exercise = parseExercise(wrapper.exercise ?? wrapper);
        const fetchedAt = new Date(currentMs).toISOString();

        if (bundleCache) {
          const idx = bundleCache.exercises.findIndex(
            (item) => item.id === exercise.id
          );
          if (idx >= 0) {
            bundleCache.exercises[idx] = exercise;
          }
        }

        return {
          source: 'live',
          stale: false,
          fetchedAt,
          exercise,
          reference: buildTrainTrackerReference(exercise, fetchedAt, false),
          sessionPreset: buildTrainTrackerSessionPreset(exercise),
          warnings: [],
        };
      } catch (error) {
        if (
          error instanceof TrainTrackerUpstreamError &&
          error.status === 404
        ) {
          throw new HttpError(
            404,
            'Latihan tidak ditemukan di katalog TrainTracker.'
          );
        }

        const cachedExercise = bundleCache?.exercises.find(
          (item) => item.id === exerciseId
        );
        if (cachedExercise && bundleCache) {
          return {
            source: 'cache',
            stale: true,
            fetchedAt: bundleCache.fetchedAt,
            exercise: cachedExercise,
            reference: buildTrainTrackerReference(
              cachedExercise,
              bundleCache.fetchedAt,
              true
            ),
            sessionPreset: buildTrainTrackerSessionPreset(cachedExercise),
            warnings: [
              'Data mungkin kedaluwarsa — detail latihan diambil dari cache lokal TrainTracker.',
            ],
          };
        }

        if (
          error instanceof TrainTrackerUpstreamError &&
          error.status === 429
        ) {
          throw new TrainTrackerHttpError(
            429,
            error.message || 'Batas permintaan TrainTracker tercapai.',
            error.retryAfter
          );
        }

        throw new HttpError(
          503,
          error instanceof Error
            ? error.message
            : 'Detail latihan TrainTracker sedang tidak tersedia.'
        );
      }
    },
  };
}
