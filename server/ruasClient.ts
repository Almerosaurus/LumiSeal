import type {
  Difficulty,
  RuasCertificationRecord,
  RuasCertificationTier,
  RuasDeveloperUsage,
  RuasGuideInfo,
  RuasIncidentSummary,
  RuasIncidentType,
  RuasRoadRiskSummary,
  RuasSeverity,
  RuasStatusResponse,
  RuasStudyCase,
  RuasStudyCasesResponse,
  RuasWeatherSummary,
} from './types.ts';
import { HttpError } from './validation.ts';

const DEFAULT_RUAS_BASE_URL = 'https://antislop.stei.fun/api';
const DEFAULT_RUAS_TIMEOUT_MS = 8000;
const DEFAULT_RUAS_CACHE_TTL_MS = 300_000;
const MAX_INCIDENT_CASES = 5;

export const RUAS_CERTIFICATION_KEY_CONCEPTS = ['incident_type', 'severity'];

const INCIDENT_TYPE_LABEL: Record<RuasIncidentType, string> = {
  flood: 'Banjir',
  traffic: 'Kemacetan',
  obstacle: 'Hambatan',
};

const SEVERITY_LABEL: Record<RuasSeverity, string> = {
  low: 'Ringan',
  medium: 'Sedang',
  high: 'Berat',
};

const SEVERITY_DIFFICULTY: Record<RuasSeverity, Difficulty> = {
  low: 'Beginner',
  medium: 'Intermediate',
  high: 'Advanced',
};

export interface RuasClientConfig {
  baseUrl?: string;
  integrationApiKey?: string;
  riskApiKey?: string;
  timeoutMs?: number;
  cacheTtlMs?: number;
  simulateUnavailable?: boolean;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export class RuasHttpError extends HttpError {
  readonly retryAfter?: string;
  readonly retryAfterSeconds?: number;
  readonly retryable: boolean;
  readonly conflict: boolean;

  constructor(
    status: number,
    message: string,
    options:
      | string
      | {
          retryAfter?: string;
          retryAfterSeconds?: number;
          retryable?: boolean;
          conflict?: boolean;
        } = {}
  ) {
    super(status, message);
    const normalized =
      typeof options === 'string' ? { retryAfter: options } : options;
    this.retryAfter = normalized.retryAfter;
    this.retryAfterSeconds = normalized.retryAfterSeconds;
    this.retryable = Boolean(normalized.retryable);
    this.conflict = Boolean(normalized.conflict);
  }
}

export function parseRetryAfterSeconds(
  rawHeader: string | undefined,
  nowMs = Date.now()
): number | undefined {
  if (!rawHeader) return undefined;
  const trimmed = rawHeader.trim();
  if (!trimmed) return undefined;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.max(1, Math.ceil(seconds));
  }
  const timestampMs = Date.parse(trimmed);
  if (Number.isFinite(timestampMs)) {
    return Math.max(1, Math.ceil((timestampMs - nowMs) / 1000));
  }
  return undefined;
}

class RuasUpstreamError extends Error {
  readonly kind: 'timeout' | 'network' | 'http' | 'validation';
  readonly status?: number;
  readonly code?: string;
  readonly retryAfter?: string;

  constructor(
    kind: 'timeout' | 'network' | 'http' | 'validation',
    message: string,
    details: { status?: number; code?: string; retryAfter?: string } = {}
  ) {
    super(message);
    this.kind = kind;
    this.status = details.status;
    this.code = details.code;
    this.retryAfter = details.retryAfter;
  }
}

interface CacheEntry {
  cachedAtMs: number;
  data: RuasStudyCasesResponse;
}

export interface RuasOutdoorConditions {
  area: {
    lat: number;
    lon: number;
    radius: number;
  };
  source: 'live' | 'cache' | 'degraded';
  stale: boolean;
  fetchedAt: string;
  riskApiAvailable: boolean;
  weather: RuasWeatherSummary | null;
  roadRisk: RuasRoadRiskSummary | null;
  warnings: string[];
}

interface OutdoorCacheEntry {
  cachedAtMs: number;
  data: RuasOutdoorConditions;
}

export interface RuasClient {
  getStatus(): Promise<RuasStatusResponse>;
  getGuideInfo(): Promise<RuasGuideInfo>;
  getStudyCases(coords: {
    lat: number;
    lon: number;
    radius: number;
  }): Promise<RuasStudyCasesResponse>;
  getOutdoorConditions(coords: {
    lat: number;
    lon: number;
    radius: number;
  }): Promise<RuasOutdoorConditions>;
  submitCertification(input: {
    sessionId: string;
    ruasUserId: string;
    guideVersion?: string;
    score: number;
    misconceptionCodes: string[];
  }): Promise<RuasCertificationRecord>;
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
    throw new RuasUpstreamError('validation', `${label} tidak valid.`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new RuasUpstreamError('validation', `${label} harus berupa string.`);
  }
  return value;
}

function optionalNullableString(value: unknown, label: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new RuasUpstreamError('validation', `${label} tidak valid.`);
  }
  return value;
}

function requireFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RuasUpstreamError('validation', `${label} harus berupa angka.`);
  }
  return value;
}

function optionalNullableNumber(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  return requireFiniteNumber(value, label);
}

function parseIncidentType(value: unknown): RuasIncidentType {
  if (value === 'flood' || value === 'traffic' || value === 'obstacle') {
    return value;
  }
  throw new RuasUpstreamError('validation', 'incident_type RUAS tidak valid.');
}

function parseSeverity(value: unknown): RuasSeverity {
  if (value === 'low' || value === 'medium' || value === 'high') {
    return value;
  }
  throw new RuasUpstreamError('validation', 'severity RUAS tidak valid.');
}

function parseDeveloperUsage(raw: unknown): RuasDeveloperUsage {
  const obj = asObject(raw, 'DeveloperUsage');
  if (
    obj.kind !== 'mitra' &&
    obj.kind !== 'bisnis' &&
    obj.kind !== 'integrasi'
  ) {
    throw new RuasUpstreamError('validation', 'kind API key RUAS tidak valid.');
  }
  if (!Array.isArray(obj.scopes) || !obj.scopes.every((s) => typeof s === 'string')) {
    throw new RuasUpstreamError('validation', 'scopes API key RUAS tidak valid.');
  }
  return {
    name: requireString(obj.name, 'usage.name'),
    kind: obj.kind,
    scopes: obj.scopes,
    dailyQuota: requireFiniteNumber(obj.daily_quota, 'usage.daily_quota'),
    requestsToday: requireFiniteNumber(obj.requests_today, 'usage.requests_today'),
    remainingToday: requireFiniteNumber(obj.remaining_today, 'usage.remaining_today'),
    totalRequests: requireFiniteNumber(obj.total_requests, 'usage.total_requests'),
    lastUsedAt: optionalNullableString(obj.last_used_at, 'usage.last_used_at'),
    resetsAt: requireString(obj.resets_at, 'usage.resets_at'),
  };
}

function parseGuideResponse(raw: unknown): { version: string; pdfUrl: string } {
  const obj = asObject(raw, 'Guide');
  return {
    version: requireString(obj.version, 'guide.version'),
    pdfUrl: requireString(obj.pdf_url, 'guide.pdf_url'),
  };
}

function parseIncidents(raw: unknown): RuasIncidentSummary[] {
  const obj = asObject(raw, 'IncidentPage');
  if (!Array.isArray(obj.items)) {
    throw new RuasUpstreamError('validation', 'incidents.items harus berupa array.');
  }
  return obj.items.map((item, idx) => {
    const rec = asObject(item, `incidents.items[${idx}]`);
    return {
      id: requireString(rec.id, 'incident.id'),
      incidentType: parseIncidentType(rec.incident_type),
      severity: parseSeverity(rec.severity),
      latitude: requireFiniteNumber(rec.latitude, 'incident.latitude'),
      longitude: requireFiniteNumber(rec.longitude, 'incident.longitude'),
      locationLabel: optionalNullableString(
        rec.location_label,
        'incident.location_label'
      ),
      status: requireString(rec.status, 'incident.status'),
      reportCount: requireFiniteNumber(rec.report_count, 'incident.report_count'),
      ongoingAccounts: requireFiniteNumber(
        rec.ongoing_accounts,
        'incident.ongoing_accounts'
      ),
      createdAt: requireString(rec.created_at, 'incident.created_at'),
      distanceMeters: optionalNullableNumber(
        rec.distance_meters,
        'incident.distance_meters'
      ),
    };
  });
}

function parseWeather(raw: unknown): RuasWeatherSummary {
  const obj = asObject(raw, 'WeatherReport');
  return {
    latitude: requireFiniteNumber(obj.latitude, 'weather.latitude'),
    longitude: requireFiniteNumber(obj.longitude, 'weather.longitude'),
    at: requireString(obj.at, 'weather.at'),
    temperatureC: optionalNullableNumber(obj.temperature_c, 'weather.temperature_c'),
    precipitationMm: optionalNullableNumber(
      obj.precipitation_mm,
      'weather.precipitation_mm'
    ),
    precipitationProbability: optionalNullableNumber(
      obj.precipitation_probability,
      'weather.precipitation_probability'
    ),
    windSpeedKmh: optionalNullableNumber(obj.wind_speed_kmh, 'weather.wind_speed_kmh'),
    source: requireString(obj.source, 'weather.source'),
    fetchedAt: requireString(obj.fetched_at, 'weather.fetched_at'),
    stale: Boolean(obj.stale),
  };
}

function parseRoadRisk(raw: unknown): RuasRoadRiskSummary {
  const obj = asObject(raw, 'RoadRisk');
  if (
    obj.risk_level !== 'Rendah' &&
    obj.risk_level !== 'Sedang' &&
    obj.risk_level !== 'Tinggi'
  ) {
    throw new RuasUpstreamError('validation', 'roadRisk.risk_level tidak valid.');
  }
  if (!Array.isArray(obj.reasons) || !obj.reasons.every((r) => typeof r === 'string')) {
    throw new RuasUpstreamError('validation', 'roadRisk.reasons tidak valid.');
  }
  return {
    latitude: requireFiniteNumber(obj.latitude, 'roadRisk.latitude'),
    longitude: requireFiniteNumber(obj.longitude, 'roadRisk.longitude'),
    radiusMeters: requireFiniteNumber(obj.radius_meters, 'roadRisk.radius_meters'),
    at: requireString(obj.at, 'roadRisk.at'),
    riskScore: requireFiniteNumber(obj.risk_score, 'roadRisk.risk_score'),
    riskLevel: obj.risk_level,
    incidentRisk: requireFiniteNumber(obj.incident_risk, 'roadRisk.incident_risk'),
    weatherRisk: requireFiniteNumber(obj.weather_risk, 'roadRisk.weather_risk'),
    reasons: obj.reasons,
  };
}

function parseCertificationResult(raw: unknown): {
  sessionId: string;
  userId: string;
  guideVersion: string;
  score: number;
  passed: boolean;
  completedAt: string;
  tier: RuasCertificationTier;
} {
  const obj = asObject(raw, 'CertificationResult');
  if (
    obj.tier !== 'baru' &&
    obj.tier !== 'tersertifikasi' &&
    obj.tier !== 'terpercaya'
  ) {
    throw new RuasUpstreamError('validation', 'tier sertifikasi RUAS tidak valid.');
  }
  if (typeof obj.passed !== 'boolean') {
    throw new RuasUpstreamError('validation', 'passed sertifikasi RUAS harus boolean.');
  }
  return {
    sessionId: requireString(obj.session_id, 'certification.session_id'),
    userId: requireString(obj.user_id, 'certification.user_id'),
    guideVersion: requireString(obj.guide_version, 'certification.guide_version'),
    score: requireFiniteNumber(obj.score, 'certification.score'),
    passed: obj.passed,
    completedAt: requireString(obj.completed_at, 'certification.completed_at'),
    tier: obj.tier,
  };
}

export function buildGuidePresetStudyCase(guideVersion?: string): RuasStudyCase {
  const versionLabel = guideVersion ? ` (v${guideVersion})` : '';
  return {
    id: 'ruas-guide-certification',
    source: 'ruas-guide',
    title: `Panduan Pelaporan Kondisi Jalan RUAS${versionLabel}`,
    subtitle: 'Materi latihan resmi untuk Sertifikasi Pelapor RUAS (skor lulus ≥ 75)',
    topic: 'Panduan Pelaporan Kondisi Jalan RUAS',
    objectives:
      'Menjelaskan tiga jenis kejadian di RUAS (flood/banjir, traffic/kemacetan, obstacle/hambatan) serta tiga tingkat keparahan (low/ringan: masih bisa dilewati hati-hati; medium/sedang: sebagian lajur tertutup tetapi kendaraan masih lewat; high/berat: jalan tidak bisa dilewati) beserta contoh laporan yang baik.',
    difficulty: 'Beginner',
    keyConcepts: [...RUAS_CERTIFICATION_KEY_CONCEPTS],
    isCertificationPreset: true,
  };
}

function buildIncidentStudyCase(
  incident: RuasIncidentSummary,
  weather: RuasWeatherSummary | null,
  roadRisk: RuasRoadRiskSummary | null
): RuasStudyCase {
  const typeLabel = INCIDENT_TYPE_LABEL[incident.incidentType];
  const severityLabel = SEVERITY_LABEL[incident.severity];
  const locationText =
    incident.locationLabel?.trim() ||
    `Koordinat ${incident.latitude.toFixed(4)}, ${incident.longitude.toFixed(4)}`;

  const weatherContext =
    weather && weather.temperatureC !== null
      ? ` Kondisi cuaca sekitar: ${weather.temperatureC}°C, curah hujan ${weather.precipitationMm ?? 0} mm.`
      : '';
  const riskContext = roadRisk
    ? ` Tingkat risiko area RUAS: ${roadRisk.riskLevel} (skor ${roadRisk.riskScore.toFixed(1)}).`
    : '';

  return {
    id: `ruas-incident-${incident.id}`,
    source: 'ruas-incident',
    title: `${typeLabel} (${severityLabel}) — ${locationText}`,
    subtitle: `Status ${incident.status} • ${incident.reportCount} laporan • ${incident.ongoingAccounts} konfirmasi warga`,
    topic: `Analisis Risiko ${typeLabel}: ${locationText} (RUAS)`.slice(0, 200),
    objectives:
      `Menjelaskan klasifikasi incident_type (${incident.incidentType}/${typeLabel.toLowerCase()}) dan tingkat severity (${incident.severity}/${severityLabel.toLowerCase()}) pada kejadian di ${locationText} (status: ${incident.status}, ${incident.reportCount} laporan, ${incident.ongoingAccounts} konfirmasi).${weatherContext}${riskContext}`.slice(
        0,
        5000
      ),
    difficulty: SEVERITY_DIFFICULTY[incident.severity],
    keyConcepts: [...RUAS_CERTIFICATION_KEY_CONCEPTS],
    incidentType: incident.incidentType,
    severity: incident.severity,
    locationLabel: incident.locationLabel,
    status: incident.status,
  };
}

export function createRuasClient(config: RuasClientConfig = {}): RuasClient {
  const baseUrl = (
    config.baseUrl ??
    process.env.RUAS_BASE_URL ??
    DEFAULT_RUAS_BASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const integrationApiKey = (
    config.integrationApiKey ??
    process.env.RUAS_INTEGRATION_API_KEY ??
    ''
  ).trim();
  const riskApiKey = (
    config.riskApiKey ??
    process.env.RUAS_RISK_API_KEY ??
    ''
  ).trim();
  const timeoutMs = parsePositiveInt(
    config.timeoutMs ?? process.env.RUAS_TIMEOUT_MS,
    DEFAULT_RUAS_TIMEOUT_MS,
    500,
    30_000
  );
  const cacheTtlMs = parsePositiveInt(
    config.cacheTtlMs ?? process.env.RUAS_CACHE_TTL_MS,
    DEFAULT_RUAS_CACHE_TTL_MS,
    0,
    3_600_000
  );
  const simulateUnavailable =
    config.simulateUnavailable ??
    process.env.RUAS_SIMULATE_UNAVAILABLE?.trim().toLowerCase() === 'true';
  const fetchImpl = config.fetchImpl ?? fetch;
  const now = config.now ?? (() => Date.now());
  const studyCaseCache = new Map<string, CacheEntry>();
  const outdoorCache = new Map<string, OutdoorCacheEntry>();

  async function fetchRuasJson<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST';
      apiKey?: string;
      body?: unknown;
      parse: (raw: unknown) => T;
    }
  ): Promise<T> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (options.apiKey) {
        headers['X-API-Key'] = options.apiKey;
      }
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      const response = await fetchImpl(`${baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });

      const retryAfter = response.headers.get('retry-after') ?? undefined;
      let parsedBody: unknown;
      const rawText = await response.text();
      if (rawText) {
        try {
          parsedBody = JSON.parse(rawText);
        } catch {
          if (!response.ok) {
            throw new RuasUpstreamError(
              'http',
              `RUAS mengembalikan HTTP ${response.status}.`,
              { status: response.status, retryAfter }
            );
          }
          throw new RuasUpstreamError(
            'validation',
            'Respons RUAS bukan JSON yang valid.'
          );
        }
      }

      if (!response.ok) {
        const errorRecord =
          parsedBody && typeof parsedBody === 'object'
            ? (parsedBody as { error?: { code?: unknown; message?: unknown } }).error
            : undefined;
        const code =
          typeof errorRecord?.code === 'string' ? errorRecord.code : undefined;
        const message =
          typeof errorRecord?.message === 'string' && errorRecord.message.trim()
            ? errorRecord.message
            : `RUAS mengembalikan HTTP ${response.status}.`;
        throw new RuasUpstreamError('http', message, {
          status: response.status,
          code,
          retryAfter,
        });
      }

      return options.parse(parsedBody);
    } catch (error) {
      if (error instanceof RuasUpstreamError) throw error;
      if (timedOut) {
        throw new RuasUpstreamError(
          'timeout',
          `Server RUAS tidak merespons dalam ${Math.max(1, Math.round(timeoutMs / 1000))} detik.`
        );
      }
      throw new RuasUpstreamError(
        'network',
        error instanceof Error && error.message
          ? `Gagal menghubungi server RUAS: ${error.message}`
          : 'Gagal menghubungi server RUAS.'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function resolveGuideInfo(): Promise<RuasGuideInfo> {
    try {
      const guide = await fetchRuasJson('/credibility/guide', {
        parse: parseGuideResponse,
      });
      return {
        configured: true,
        version: guide.version,
        pdfUrl: guide.pdfUrl,
      };
    } catch (error) {
      if (error instanceof RuasUpstreamError) {
        return {
          configured: false,
          reason: error.message,
        };
      }
      return {
        configured: false,
        reason: 'Panduan sertifikasi RUAS tidak dapat diperiksa.',
      };
    }
  }

  return {
    getGuideInfo: resolveGuideInfo,

    async getStatus(): Promise<RuasStatusResponse> {
      const warnings: string[] = [];
      let integrationUsage: RuasDeveloperUsage | null = null;
      let riskUsage: RuasDeveloperUsage | null = null;

      if (integrationApiKey) {
        try {
          integrationUsage = await fetchRuasJson('/developer/usage', {
            apiKey: integrationApiKey,
            parse: parseDeveloperUsage,
          });
        } catch (error) {
          warnings.push(
            error instanceof Error
              ? `Status API key integrasi RUAS gagal dimuat: ${error.message}`
              : 'Status API key integrasi RUAS gagal dimuat.'
          );
        }
      } else {
        warnings.push('RUAS_INTEGRATION_API_KEY belum dikonfigurasi di server.');
      }

      if (riskApiKey) {
        if (riskApiKey === integrationApiKey && integrationUsage) {
          riskUsage = integrationUsage;
        } else {
          try {
            riskUsage = await fetchRuasJson('/developer/usage', {
              apiKey: riskApiKey,
              parse: parseDeveloperUsage,
            });
          } catch (error) {
            warnings.push(
              error instanceof Error
                ? `Status API key Risk RUAS gagal dimuat: ${error.message}`
                : 'Status API key Risk RUAS gagal dimuat.'
            );
          }
        }
      }

      const guide = await resolveGuideInfo();
      if (!guide.configured && guide.reason) {
        warnings.push(`Panduan sertifikasi RUAS belum aktif: ${guide.reason}`);
      }

      return {
        configured: Boolean(baseUrl),
        baseUrl,
        integrationKeyConfigured: Boolean(integrationApiKey),
        riskKeyConfigured: Boolean(riskApiKey),
        integrationUsage,
        riskUsage,
        guide,
        warnings,
        checkedAt: new Date(now()).toISOString(),
      };
    },

    async getStudyCases({ lat, lon, radius }): Promise<RuasStudyCasesResponse> {
      const cacheKey = `${lat.toFixed(3)}:${lon.toFixed(3)}:${Math.round(radius)}`;
      const currentMs = now();
      const cached = studyCaseCache.get(cacheKey);
      if (cached && cacheTtlMs > 0 && currentMs - cached.cachedAtMs < cacheTtlMs) {
        return {
          ...cached.data,
          source: 'cache',
          stale: false,
        };
      }

      const warnings: string[] = [];
      const [incidentsRes, weatherRes, riskRes, guide] = await Promise.all([
        fetchRuasJson(
          `/incidents?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&radius=${encodeURIComponent(String(Math.round(radius)))}&limit=10`,
          { parse: parseIncidents }
        ).then(
          (value) => ({ ok: true as const, value }),
          (error: unknown) => ({ ok: false as const, error })
        ),
        fetchRuasJson(
          `/environment/weather?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`,
          { parse: parseWeather }
        ).then(
          (value) => ({ ok: true as const, value }),
          (error: unknown) => ({ ok: false as const, error })
        ),
        riskApiKey
          ? fetchRuasJson(
              `/road-risks?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&radius=${encodeURIComponent(String(Math.round(radius)))}`,
              { apiKey: riskApiKey, parse: parseRoadRisk }
            ).then(
              (value) => ({ ok: true as const, value }),
              (error: unknown) => ({ ok: false as const, error })
            )
          : Promise.resolve(null),
        resolveGuideInfo(),
      ]);

      const incidents = incidentsRes.ok ? incidentsRes.value : null;
      const weather = weatherRes.ok ? weatherRes.value : null;
      const roadRisk = riskRes && riskRes.ok ? riskRes.value : null;

      if (!incidentsRes.ok) {
        warnings.push(
          `Daftar kejadian RUAS gagal diambil: ${
            incidentsRes.error instanceof Error
              ? incidentsRes.error.message
              : 'kesalahan upstream.'
          }`
        );
      }
      if (!weatherRes.ok) {
        warnings.push(
          `Cuaca RUAS gagal diambil: ${
            weatherRes.error instanceof Error
              ? weatherRes.error.message
              : 'kesalahan upstream.'
          }`
        );
      }

      if (!riskApiKey) {
        warnings.push(
          'RUAS Risk API (/road-risks) memerlukan API key jenis mitra (scope risk:read); saat ini menampilkan data insiden dan cuaca publik RUAS.'
        );
      } else if (riskRes && !riskRes.ok) {
        const err = riskRes.error;
        if (err instanceof RuasUpstreamError && err.status === 403) {
          warnings.push(
            'API key RUAS yang terpasang tidak memiliki scope risk:read untuk /road-risks.'
          );
        } else {
          warnings.push(
            `Risk API RUAS tidak tersedia: ${
              err instanceof Error ? err.message : 'kesalahan upstream.'
            }`
          );
        }
      }

      const guidePreset = buildGuidePresetStudyCase(
        guide.configured ? guide.version : undefined
      );
      const anySuccess = Boolean(incidents || weather || roadRisk);
      if (!anySuccess) {
        if (cached) {
          return {
            ...cached.data,
            guide,
            source: 'cache',
            stale: true,
            warnings: [
              ...warnings,
              'Menampilkan cache studi kasus RUAS terakhir karena server RUAS sedang tidak terjangkau.',
            ],
          };
        }

        return {
          area: { lat, lon, radius },
          source: 'degraded',
          stale: true,
          fetchedAt: new Date(currentMs).toISOString(),
          riskApiAvailable: false,
          warnings,
          guide,
          weather: null,
          roadRisk: null,
          incidents: [],
          studyCases: [guidePreset],
        };
      }

      const incidentList = incidents ?? [];
      const studyCases: RuasStudyCase[] = [
        guidePreset,
        ...incidentList
          .slice(0, MAX_INCIDENT_CASES)
          .map((item) => buildIncidentStudyCase(item, weather, roadRisk)),
      ];

      const payload: RuasStudyCasesResponse = {
        area: { lat, lon, radius },
        source: 'live',
        stale: false,
        fetchedAt: new Date(currentMs).toISOString(),
        riskApiAvailable: Boolean(roadRisk),
        warnings,
        guide,
        weather,
        roadRisk,
        incidents: incidentList,
        studyCases,
      };

      studyCaseCache.set(cacheKey, {
        cachedAtMs: currentMs,
        data: payload,
      });

      return payload;
    },

    async getOutdoorConditions({
      lat,
      lon,
      radius,
    }): Promise<RuasOutdoorConditions> {
      const cacheKey = `${lat.toFixed(3)}:${lon.toFixed(3)}:${Math.round(radius)}`;
      const currentMs = now();
      const cached = outdoorCache.get(cacheKey);
      if (cached && cacheTtlMs > 0 && currentMs - cached.cachedAtMs < cacheTtlMs) {
        return {
          ...cached.data,
          source: 'cache',
          stale: false,
        };
      }

      const warnings: string[] = [];
      const [weatherRes, riskRes] = await Promise.all([
        fetchRuasJson(
          `/environment/weather?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`,
          { parse: parseWeather }
        ).then(
          (value) => ({ ok: true as const, value }),
          (error: unknown) => ({ ok: false as const, error })
        ),
        riskApiKey
          ? fetchRuasJson(
              `/road-risks?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&radius=${encodeURIComponent(String(Math.round(radius)))}`,
              { apiKey: riskApiKey, parse: parseRoadRisk }
            ).then(
              (value) => ({ ok: true as const, value }),
              (error: unknown) => ({ ok: false as const, error })
            )
          : Promise.resolve(null),
      ]);

      const weather = weatherRes.ok ? weatherRes.value : null;
      const roadRisk = riskRes && riskRes.ok ? riskRes.value : null;

      if (!weatherRes.ok) {
        warnings.push(
          `Cuaca RUAS gagal diambil: ${
            weatherRes.error instanceof Error
              ? weatherRes.error.message
              : 'kesalahan upstream.'
          }`
        );
      }

      if (!riskApiKey) {
        warnings.push(
          'RUAS Risk API (/road-risks) memerlukan API key dengan scope risk:read; penilaian menggunakan basis cuaca RUAS.'
        );
      } else if (riskRes && !riskRes.ok) {
        warnings.push(
          `Risk API RUAS tidak tersedia: ${
            riskRes.error instanceof Error
              ? riskRes.error.message
              : 'kesalahan upstream.'
          }`
        );
      }

      if (!weather && !roadRisk) {
        if (cached) {
          return {
            ...cached.data,
            source: 'cache',
            stale: true,
            warnings: [
              ...warnings,
              'Data cuaca/risiko RUAS mungkin kedaluwarsa — menampilkan cache terakhir.',
            ],
          };
        }
        return {
          area: { lat, lon, radius },
          source: 'degraded',
          stale: true,
          fetchedAt: new Date(currentMs).toISOString(),
          riskApiAvailable: false,
          weather: null,
          roadRisk: null,
          warnings,
        };
      }

      const payload: RuasOutdoorConditions = {
        area: { lat, lon, radius },
        source: 'live',
        stale: false,
        fetchedAt: new Date(currentMs).toISOString(),
        riskApiAvailable: Boolean(roadRisk),
        weather,
        roadRisk,
        warnings,
      };
      outdoorCache.set(cacheKey, {
        cachedAtMs: currentMs,
        data: payload,
      });
      return payload;
    },

    async submitCertification({
      sessionId,
      ruasUserId,
      guideVersion,
      score,
      misconceptionCodes,
    }): Promise<RuasCertificationRecord> {
      if (!integrationApiKey) {
        throw new RuasHttpError(
          503,
          'Integrasi sertifikasi RUAS belum dikonfigurasi (RUAS_INTEGRATION_API_KEY kosong).',
          { retryable: true }
        );
      }
      if (simulateUnavailable) {
        throw new RuasHttpError(
          503,
          'Simulasi: Layanan RUAS sedang tidak tersedia. Hasil disimpan di antrean sinkronisasi.',
          { retryable: true }
        );
      }

      let resolvedVersion = guideVersion?.trim();
      if (!resolvedVersion) {
        const guideInfo = await resolveGuideInfo();
        resolvedVersion = guideInfo.configured && guideInfo.version ? guideInfo.version : '1.0';
      }

      try {
        const result = await fetchRuasJson('/credibility/certifications', {
          method: 'POST',
          apiKey: integrationApiKey,
          body: {
            session_id: sessionId,
            user_id: ruasUserId,
            guide_version: resolvedVersion,
            score,
            misconceptions: misconceptionCodes,
          },
          parse: parseCertificationResult,
        });

        return {
          sessionId: result.sessionId,
          ruasUserId: result.userId,
          guideVersion: result.guideVersion,
          score: result.score,
          passed: result.passed,
          tier: result.tier,
          completedAt: result.completedAt,
          submittedAt: new Date(now()).toISOString(),
          misconceptionCodes,
        };
      } catch (error) {
        if (error instanceof RuasUpstreamError) {
          if (error.status === 401 || error.status === 403) {
            throw new RuasHttpError(
              502,
              'API key integrasi RUAS ditolak atau tidak memiliki scope certifications:write.',
              { retryable: false }
            );
          }
          if (error.status === 404) {
            throw new RuasHttpError(
              404,
              error.message || 'Akun RUAS (user_id) tidak ditemukan.',
              { retryable: false }
            );
          }
          if (error.status === 409) {
            throw new RuasHttpError(
              409,
              error.message ||
                'Konflik sertifikasi di RUAS (session sama dengan hasil berbeda, sudah lulus, atau jeda 24 jam).',
              { retryable: false, conflict: true }
            );
          }
          if (error.status === 422) {
            throw new RuasHttpError(
              400,
              error.message || 'Data sertifikasi tidak valid menurut RUAS.',
              { retryable: false }
            );
          }
          if (error.status === 429) {
            const retryAfterSeconds = parseRetryAfterSeconds(
              error.retryAfter,
              now()
            );
            throw new RuasHttpError(
              429,
              error.message || 'Kuota atau batas permintaan RUAS tercapai.',
              {
                retryAfter: error.retryAfter,
                retryAfterSeconds,
                retryable: true,
              }
            );
          }
          throw new RuasHttpError(
            503,
            error.message || 'Layanan RUAS sedang tidak tersedia. Coba lagi nanti.',
            { retryable: true }
          );
        }
        throw error;
      }
    },
  };
}
