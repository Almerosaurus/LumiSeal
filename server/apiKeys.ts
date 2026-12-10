import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { hashToken } from './auth.ts';
import type {
  ApiKeyRecord,
  ApiKeyUsage,
  Assessment,
  ChatMessage,
  CreatedApiKey,
  PartnerSessionRecord,
  PublicApiKey,
  PublicPartnerSession,
  WebhookDeliveryResult,
} from './types.ts';
import { HttpError } from './validation.ts';

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const API_KEY_PATTERN = /^[A-Za-z0-9_-]{16,256}$/;

const CONCEPT_SYNONYMS: Record<string, string[][]> = {
  incident_type: [
    ['jenis', 'kejadian'],
    ['tipe', 'kejadian'],
    ['jenis', 'laporan'],
    ['kategori', 'kejadian'],
    ['jenis', 'insiden'],
    ['tipe', 'insiden'],
    ['banjir', 'macet'],
    ['banjir', 'kemacetan'],
    ['banjir', 'hambatan'],
    ['kemacetan', 'hambatan'],
    ['flood', 'traffic'],
    ['flood', 'obstacle'],
    ['traffic', 'obstacle'],
  ],
  severity: [
    ['tingkat', 'keparahan'],
    ['skala', 'keparahan'],
    ['keparahan'],
    ['parah'],
    ['tingkat', 'bahaya'],
    ['rendah', 'sedang', 'tinggi'],
    ['ringan', 'sedang', 'berat'],
    ['ringan', 'berat'],
    ['low', 'medium', 'high'],
    ['low', 'high'],
  ],
};

/** Returns current WIB quota date (`YYYY-MM-DD`), next midnight reset timestamp, and seconds until reset. */
export function getWibDateInfo(nowMs = Date.now()): {
  quotaDate: string;
  resetsAt: string;
  retryAfterSeconds: number;
} {
  const shifted = new Date(nowMs + WIB_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const quotaDate = `${year}-${month}-${day}`;

  const nextMidnightShiftedMs =
    Math.floor((nowMs + WIB_OFFSET_MS) / DAY_MS) * DAY_MS + DAY_MS;
  const resetMs = nextMidnightShiftedMs - WIB_OFFSET_MS;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - nowMs) / 1000));

  const nextShifted = new Date(nextMidnightShiftedMs);
  const nextYear = nextShifted.getUTCFullYear();
  const nextMonth = String(nextShifted.getUTCMonth() + 1).padStart(2, '0');
  const nextDay = String(nextShifted.getUTCDate()).padStart(2, '0');
  const resetsAt = `${nextYear}-${nextMonth}-${nextDay}T00:00:00+07:00`;

  return { quotaDate, resetsAt, retryAfterSeconds };
}

/** Creates a new partner API key record with hashed storage and one-time plaintext credentials. */
export function generateApiKeyRecord(input: {
  name: string;
  dailyQuota: number;
  nowMs?: number;
}): { record: ApiKeyRecord; created: CreatedApiKey } {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const { quotaDate } = getWibDateInfo(nowMs);
  const apiKey = `ls_live_${randomBytes(24).toString('base64url')}`;
  const webhookSecret = `lsws_${randomBytes(24).toString('base64url')}`;

  const record: ApiKeyRecord = {
    id: `key_${randomUUID()}`,
    name: input.name,
    keyPrefix: apiKey.slice(0, 16),
    keyHash: hashToken(apiKey),
    webhookSecret,
    dailyQuota: input.dailyQuota,
    usageDate: quotaDate,
    usageCount: 0,
    totalRequests: 0,
    createdAt: nowIso,
  };

  return {
    record,
    created: {
      ...publicApiKey(record),
      apiKey,
      webhookSecret,
    },
  };
}

/** Strips sensitive hash and webhook secret fields from an API key record. */
export function publicApiKey(record: ApiKeyRecord): PublicApiKey {
  return {
    id: record.id,
    name: record.name,
    keyPrefix: record.keyPrefix,
    dailyQuota: record.dailyQuota,
    usageDate: record.usageDate,
    usageCount: record.usageCount,
    totalRequests: record.totalRequests,
    createdAt: record.createdAt,
    ...(record.lastUsedAt === undefined ? {} : { lastUsedAt: record.lastUsedAt }),
    ...(record.revokedAt === undefined ? {} : { revokedAt: record.revokedAt }),
    active: !record.revokedAt,
  };
}

/** Builds daily quota usage statistics for an API key in WIB. */
export function buildUsage(
  record: ApiKeyRecord,
  nowMs = Date.now()
): ApiKeyUsage {
  const { quotaDate, resetsAt } = getWibDateInfo(nowMs);
  const usedToday = record.usageDate === quotaDate ? record.usageCount : 0;
  return {
    keyId: record.id,
    name: record.name,
    keyPrefix: record.keyPrefix,
    dailyQuota: record.dailyQuota,
    usedToday,
    remainingToday: Math.max(0, record.dailyQuota - usedToday),
    totalRequests: record.totalRequests,
    quotaDate,
    resetsAt,
  };
}

/** Compares two admin tokens in constant time via SHA-256 digests. */
export function verifyAdminToken(
  provided: string | undefined,
  expected: string | undefined
): boolean {
  const cleanProvided = provided?.trim();
  const cleanExpected = expected?.trim();
  if (!cleanProvided || !cleanExpected) return false;
  const actualDigest = createHash('sha256').update(cleanProvided, 'utf8').digest();
  const expectedDigest = createHash('sha256')
    .update(cleanExpected, 'utf8')
    .digest();
  return timingSafeEqual(actualDigest, expectedDigest);
}

/** Extracts and validates the `X-API-Key` header from an incoming HTTP request. */
export function extractApiKeyHeader(
  headers: IncomingMessage['headers']
): string {
  const raw = headers['x-api-key'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!API_KEY_PATTERN.test(trimmed)) {
    throw new HttpError(401, 'Missing or invalid X-API-Key header.');
  }
  return trimmed;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function conceptMentioned(normalizedUserText: string, conceptCode: string): boolean {
  const normalizedCode = normalizeForMatch(conceptCode);
  if (!normalizedCode) return true;

  const codeTokens = normalizedCode.split(' ').filter(Boolean);
  if (
    codeTokens.length > 0 &&
    codeTokens.every((token) => normalizedUserText.includes(token))
  ) {
    return true;
  }

  const synonymGroups = CONCEPT_SYNONYMS[conceptCode.toLowerCase()] ?? [];
  return synonymGroups.some((group) =>
    group.every((token) => normalizedUserText.includes(token))
  );
}

/** Identifies requested key concepts that were not clearly explained by the participant. */
export function computeMisconceptionCodes(
  keyConcepts: string[],
  messages: ChatMessage[],
  _assessment: Assessment
): string[] {
  if (keyConcepts.length === 0) return [];

  const userMessages = messages.filter((message) => message.sender === 'user');
  const combinedNormalized = normalizeForMatch(
    userMessages.map((message) => message.text).join(' ')
  );

  const missed: string[] = [];
  const seen = new Set<string>();
  for (const concept of keyConcepts) {
    if (seen.has(concept)) continue;
    seen.add(concept);
    if (
      userMessages.length === 0 ||
      !conceptMentioned(combinedNormalized, concept)
    ) {
      missed.push(concept);
    }
  }
  return missed;
}

/** Computes `sha256=<hex>` HMAC-SHA256 signature for an outbound webhook body. */
export function signWebhookPayload(
  rawBody: string,
  webhookSecret: string
): string {
  const digest = createHmac('sha256', webhookSecret)
    .update(rawBody, 'utf8')
    .digest('hex');
  return `sha256=${digest}`;
}

/** Sends a signed `session.completed` webhook without throwing on delivery failures. */
export async function deliverSessionWebhook(
  callbackUrl: string,
  webhookSecret: string,
  payload: unknown,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000
): Promise<WebhookDeliveryResult> {
  const rawBody = JSON.stringify(payload);
  const signature = signWebhookPayload(rawBody, webhookSecret);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(callbackUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-LumiSeal-Event': 'session.completed',
        'X-LumiSeal-Signature': signature,
      },
      body: rawBody,
      signal: controller.signal,
    });
    return {
      attempted: true,
      ok: response.ok,
      status: response.status,
      ...(response.ok ? {} : { error: `HTTP ${response.status}` }),
    };
  } catch (error) {
    return {
      attempted: true,
      ok: false,
      error:
        error instanceof Error && error.message
          ? error.message
          : 'Webhook delivery failed.',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Maps a stored partner session into its safe public API representation. */
export function publicPartnerSession(
  record: PartnerSessionRecord,
  publicBaseUrl: string,
  nowMs = Date.now()
): PublicPartnerSession {
  const cleanBase = publicBaseUrl.replace(/\/+$/, '');
  const sessionUrl = `${cleanBase}/partner-session/${encodeURIComponent(record.id)}`;
  const isExpired =
    record.status === 'pending' && Date.parse(record.expiresAt) <= nowMs;

  return {
    id: record.id,
    partnerKeyId: record.partnerKeyId,
    ...(record.participantRef === undefined
      ? {}
      : { participantRef: record.participantRef }),
    topic: record.topic,
    objectives: record.objectives,
    difficulty: record.difficulty,
    ...(record.guideVersion === undefined
      ? {}
      : { guideVersion: record.guideVersion }),
    ...(record.guidePdfUrl === undefined
      ? {}
      : { guidePdfUrl: record.guidePdfUrl }),
    keyConcepts: record.keyConcepts,
    hasCallback: Boolean(record.callbackUrl),
    status: record.status,
    sessionUrl,
    isExpired,
    expiresAt: record.expiresAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    ...(record.completedAt === undefined
      ? {}
      : { completedAt: record.completedAt }),
    messages: record.messages,
    assessment: record.assessment ?? null,
    score: record.score ?? null,
    misconceptionCodes: record.misconceptionCodes,
  };
}
