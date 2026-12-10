import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  RuasCertificationRetryResponse,
  RuasCertificationSubmitInput,
  RuasCertificationSubmitResponse,
  RuasStudyCasesResponse,
} from '@/types';
import { postJson, requestJson, shouldUseLocalFallback } from './apiClient';
import {
  parseRuasCertificationRetryResponse,
  parseRuasCertificationSubmitResponse,
  parseRuasStudyCasesResponse,
} from './validators';

export interface RuasAreaPreset {
  id: 'bandung-pusat' | 'cibeunying' | 'buahbatu';
  label: string;
  lat: number;
  lon: number;
  radius: number;
}

export const RUAS_AREA_PRESETS: readonly RuasAreaPreset[] = [
  {
    id: 'bandung-pusat',
    label: 'Bandung Pusat',
    lat: -6.9147,
    lon: 107.6098,
    radius: 5000,
  },
  {
    id: 'cibeunying',
    label: 'Cibeunying',
    lat: -6.8929,
    lon: 107.6307,
    radius: 5000,
  },
  {
    id: 'buahbatu',
    label: 'Buahbatu',
    lat: -6.95,
    lon: 107.638,
    radius: 5000,
  },
];

const RUAS_CACHE_STORAGE_KEY = 'lumiseal-ruas-cache-v1';

type RuasCacheMap = Record<string, RuasStudyCasesResponse>;

function resolveAreaPreset(areaId?: string): RuasAreaPreset {
  return (
    RUAS_AREA_PRESETS.find((preset) => preset.id === areaId) ??
    RUAS_AREA_PRESETS[0]
  );
}

async function readCacheMap(): Promise<RuasCacheMap> {
  try {
    const raw = await AsyncStorage.getItem(RUAS_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: RuasCacheMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      try {
        result[key] = parseRuasStudyCasesResponse(value);
      } catch {
        // Ignore corrupted entries in device cache.
      }
    }
    return result;
  } catch {
    return {};
  }
}

async function saveAreaCache(
  areaId: string,
  payload: RuasStudyCasesResponse
): Promise<void> {
  try {
    const current = await readCacheMap();
    current[areaId] = payload;
    await AsyncStorage.setItem(RUAS_CACHE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Cache persistence failures must not break primary flows.
  }
}

export async function clearRuasCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RUAS_CACHE_STORAGE_KEY);
  } catch {
    // Best-effort cleanup during logout.
  }
}

export const RuasService = {
  async getStudyCases(
    areaId: RuasAreaPreset['id'] = 'bandung-pusat'
  ): Promise<RuasStudyCasesResponse> {
    const preset = resolveAreaPreset(areaId);
    const query = `?lat=${encodeURIComponent(String(preset.lat))}&lon=${encodeURIComponent(String(preset.lon))}&radius=${encodeURIComponent(String(preset.radius))}`;

    try {
      const response = await requestJson<RuasStudyCasesResponse>(
        `/integrations/ruas/study-cases${query}`,
        { validate: parseRuasStudyCasesResponse }
      );
      if (response.source !== 'degraded') {
        await saveAreaCache(preset.id, response);
      }
      return response;
    } catch (error) {
      if (!shouldUseLocalFallback(error)) throw error;
      const cacheMap = await readCacheMap();
      const cached = cacheMap[preset.id];
      if (!cached) throw error;

      return {
        ...cached,
        source: 'cache',
        stale: true,
        warnings: [
          ...cached.warnings,
          'Menampilkan cache studi kasus RUAS terakhir karena server tidak dapat dihubungi.',
        ],
      };
    }
  },

  async submitCertification(
    input: RuasCertificationSubmitInput
  ): Promise<RuasCertificationSubmitResponse> {
    return postJson<RuasCertificationSubmitResponse>(
      '/integrations/ruas/certifications',
      input,
      { validate: parseRuasCertificationSubmitResponse }
    );
  },

  async retryPendingCertifications(
    sessionId?: string
  ): Promise<RuasCertificationRetryResponse> {
    return postJson<RuasCertificationRetryResponse>(
      '/integrations/ruas/certifications/retry',
      sessionId ? { sessionId } : {},
      { validate: parseRuasCertificationRetryResponse }
    );
  },

  clearCache: clearRuasCache,
};
