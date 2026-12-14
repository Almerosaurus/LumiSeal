import { randomUUID } from 'node:crypto';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildUsage,
  computeMisconceptionCodes,
  deliverSessionWebhook,
  extractApiKeyHeader,
  generateApiKeyRecord,
  getWibDateInfo,
  publicApiKey,
  publicPartnerSession,
  verifyAdminToken,
} from './apiKeys.ts';
import {
  createUser,
  hashPassword,
  hashToken,
  issueTokens,
  publicUser,
  verifyPassword,
} from './auth.ts';
import { getSwaggerHtml, OPENAPI_SPEC } from './openApiSpec.ts';
import { evaluateTranscript, generateStudentReply } from './personaEngine.ts';
import {
  createRuasClient,
  RUAS_CERTIFICATION_KEY_CONCEPTS,
  RuasHttpError,
  type RuasClientConfig,
  type RuasOutdoorConditions,
} from './ruasClient.ts';
import {
  createTrainTrackerClient,
  findIndoorAlternatives,
  TrainTrackerHttpError,
  type TrainTrackerClientConfig,
} from './trainTrackerClient.ts';
import { JsonStore } from './store.ts';
import type {
  ApiKeyRecord,
  AuthUser,
  ChatMessage,
  LearningSession,
  PartnerSessionRecord,
  PartnerSessionStatus,
  RuasCertificationPendingRecord,
  StoredRuasCertificationOutboxItem,
  Tokens,
  TrainTrackerOutdoorAdviceResponse,
  TrainTrackerOutdoorSafetyLevel,
  WebhookDeliveryResult,
} from './types.ts';
import {
  asRecord,
  HttpError,
  normalizeEmail,
  validateApiKeyCreate,
  validateLearningSession,
  validateLoginPassword,
  validateMessage,
  validateName,
  validatePartnerReplyInput,
  validatePartnerSessionCreate,
  validatePassword,
  validateProfilePatch,
  validateRuasCertificationInput,
  validateRuasCoordinates,
  validateRuasRetryInput,
  validateSessionContext,
  validateToken,
  validateTrainTrackerExerciseId,
} from './validation.ts';

const parsedPort = Number(process.env.PORT?.trim() || 80);
const PORT =
  Number.isInteger(parsedPort) && parsedPort >= 0 && parsedPort <= 65535
    ? parsedPort
    : 80;
const HOST = process.env.HOST?.trim() || '0.0.0.0';
const MAX_JSON_BYTES = 1_000_000;
const DEFAULT_PUBLIC_URL = 'https://navyseal.stei.site';

export interface ServerOptions {
  dataFile?: string;
  adminToken?: string;
  publicUrl?: string;
  webhookFetch?: typeof fetch;
  ruasFetch?: typeof fetch;
  ruasConfig?: Partial<RuasClientConfig>;
  trainTrackerFetch?: typeof fetch;
  trainTrackerConfig?: Partial<TrainTrackerClientConfig>;
  now?: () => number;
}

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, PATCH, DELETE, OPTIONS'
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-API-Key, X-Admin-Token'
  );
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  setCorsHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const contentType = req.headers['content-type']?.split(';', 1)[0].trim();
  if (contentType !== 'application/json') {
    req.resume();
    throw new HttpError(400, 'Content-Type must be application/json.');
  }

  const declaredLength = Number(req.headers['content-length'] ?? 0);
  if (declaredLength > MAX_JSON_BYTES) {
    req.resume();
    throw new HttpError(413, 'JSON body is too large.');
  }

  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        tooLarge = true;
        chunks.length = 0;
      } else if (!tooLarge) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      if (tooLarge) {
        rejectBody(new HttpError(413, 'JSON body is too large.'));
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch {
        rejectBody(new HttpError(400, 'JSON tidak valid.'));
      }
    });
    req.on('error', rejectBody);
    req.on('aborted', () => rejectBody(new HttpError(400, 'Request aborted.')));
  });
}

function bearerToken(req: IncomingMessage): string {
  const match = /^Bearer\s+([A-Za-z0-9_-]{20,512})$/i.exec(
    req.headers.authorization ?? ''
  );
  if (!match) throw new HttpError(401, 'Unauthorized.');
  return match[1];
}

function normalizedPath(req: IncomingMessage): string {
  let path = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (path.startsWith('/api/')) path = path.slice(4);
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return path;
}

export function createServer(options: ServerOptions = {}): http.Server {
  const store = new JsonStore(options.dataFile);
  const now = options.now ?? (() => Date.now());
  const webhookFetch = options.webhookFetch ?? fetch;
  const ruasClient = createRuasClient({
    ...options.ruasConfig,
    fetchImpl: options.ruasFetch ?? fetch,
    now,
  });
  const trainTrackerClient = createTrainTrackerClient({
    ...options.trainTrackerConfig,
    fetchImpl: options.trainTrackerFetch ?? fetch,
    now,
  });
  const publicUrl = (
    options.publicUrl ??
    process.env.LUMISEAL_PUBLIC_URL?.trim() ??
    DEFAULT_PUBLIC_URL
  ).replace(/\/+$/, '');

  function assertAdmin(req: IncomingMessage): void {
    const configuredToken =
      options.adminToken?.trim() ?? process.env.LUMISEAL_ADMIN_TOKEN?.trim();
    if (!configuredToken) {
      throw new HttpError(
        503,
        'Admin API is not configured. Use npm run api-key CLI or set LUMISEAL_ADMIN_TOKEN.'
      );
    }

    const headerRaw = req.headers['x-admin-token'];
    const headerToken = Array.isArray(headerRaw) ? headerRaw[0] : headerRaw;
    let provided = typeof headerToken === 'string' ? headerToken.trim() : '';

    if (!provided && typeof req.headers.authorization === 'string') {
      const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.authorization.trim());
      if (bearer) provided = bearer[1].trim();
    }

    if (!verifyAdminToken(provided, configuredToken)) {
      throw new HttpError(401, 'Unauthorized admin token.');
    }
  }

  function applyRateLimitHeaders(
    res: ServerResponse,
    limit: number,
    remaining: number,
    resetsAt: string
  ): void {
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, remaining)));
    res.setHeader('X-RateLimit-Reset', resetsAt);
  }

  async function authenticateApiKey(
    req: IncomingMessage,
    res: ServerResponse,
    consumeQuota: boolean
  ): Promise<ApiKeyRecord> {
    const rawKey = extractApiKeyHeader(req.headers);
    const keyHash = hashToken(rawKey);
    const currentMs = now();
    const wib = getWibDateInfo(currentMs);

    if (!consumeQuota) {
      const record = await store.read((data) =>
        data.apiKeys.find((candidate) => candidate.keyHash === keyHash)
      );
      if (!record || record.revokedAt) {
        throw new HttpError(401, 'Invalid or revoked API key.');
      }
      const usage = buildUsage(record, currentMs);
      applyRateLimitHeaders(res, usage.dailyQuota, usage.remainingToday, wib.resetsAt);
      return record;
    }

    return store.mutate((data) => {
      const record = data.apiKeys.find(
        (candidate) => candidate.keyHash === keyHash
      );
      if (!record || record.revokedAt) {
        throw new HttpError(401, 'Invalid or revoked API key.');
      }
      if (record.usageDate !== wib.quotaDate) {
        record.usageDate = wib.quotaDate;
        record.usageCount = 0;
      }
      if (record.usageCount >= record.dailyQuota) {
        applyRateLimitHeaders(res, record.dailyQuota, 0, wib.resetsAt);
        res.setHeader('Retry-After', String(wib.retryAfterSeconds));
        throw new HttpError(429, 'Daily API key quota exceeded.');
      }

      record.usageCount += 1;
      record.totalRequests += 1;
      record.lastUsedAt = new Date(currentMs).toISOString();

      const remaining = Math.max(0, record.dailyQuota - record.usageCount);
      applyRateLimitHeaders(res, record.dailyQuota, remaining, wib.resetsAt);
      return record;
    });
  }

  async function authenticatedUser(req: IncomingMessage): Promise<AuthUser> {
    const tokenHash = hashToken(bearerToken(req));
    return store.read((data) => {
      const access = data.accessTokens.find(
        (record) =>
          record.tokenHash === tokenHash && Date.parse(record.expiresAt) > Date.now()
      );
      const user = access
        ? data.users.find((candidate) => candidate.id === access.userId)
        : undefined;
      if (!user) throw new HttpError(401, 'Unauthorized.');
      return publicUser(user);
    });
  }

  async function handleRequest(req: IncomingMessage, res: ServerResponse) {
    const method = req.method ?? 'GET';

    try {
      if (method === 'OPTIONS') {
        setCorsHeaders(res);
        res.writeHead(204);
        res.end();
        return;
      }

      const path = normalizedPath(req);

      if (method === 'GET' && path === '/health') {
        sendJson(res, 200, {
          ok: true,
          service: 'lumiseal-api',
          port: PORT,
          mode: process.env.GEMINI_API_KEY ? 'gemini+fallback' : 'persona',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (method === 'GET' && path === '/openapi.json') {
        sendJson(res, 200, OPENAPI_SPEC);
        return;
      }

      if (method === 'GET' && path === '/docs') {
        setCorsHeaders(res);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(getSwaggerHtml());
        return;
      }

      if (method === 'POST' && path === '/auth/register') {
        const body = asRecord(await readJsonBody(req));
        const name = validateName(body.name);
        const email = normalizeEmail(body.email);
        const password = validatePassword(body.password);
        const { salt, hash } = await hashPassword(password);
        const result = await store.mutate((data) => {
          if (data.users.some((user) => user.email === email)) {
            throw new HttpError(409, 'Email already registered.');
          }
          const user = createUser(name, email, salt, hash);
          const issued = issueTokens(user.id);
          data.users.push(user);
          data.accessTokens.push(issued.accessRecord);
          data.refreshTokens.push(issued.refreshRecord);
          return { user: publicUser(user), tokens: issued.tokens };
        });
        sendJson(res, 201, result);
        return;
      }

      if (method === 'POST' && path === '/auth/login') {
        const body = asRecord(await readJsonBody(req));
        const email = normalizeEmail(body.email);
        const password = validateLoginPassword(body.password);
        const user = await store.read((data) =>
          data.users.find((candidate) => candidate.email === email)
        );
        if (!user || !(await verifyPassword(password, user))) {
          throw new HttpError(401, 'Invalid email or password.');
        }
        const result = await store.mutate((data) => {
          const currentUser = data.users.find((candidate) => candidate.id === user.id);
          if (!currentUser) throw new HttpError(401, 'Invalid email or password.');
          const issued = issueTokens(currentUser.id);
          data.accessTokens.push(issued.accessRecord);
          data.refreshTokens.push(issued.refreshRecord);
          return { user: publicUser(currentUser), tokens: issued.tokens };
        });
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && path === '/auth/refresh') {
        const body = asRecord(await readJsonBody(req));
        const refreshToken = validateToken(body.refreshToken);
        const tokenHash = hashToken(refreshToken);
        const result = await store.mutate((data): { user: AuthUser; tokens: Tokens } => {
          const record = data.refreshTokens.find(
            (candidate) => candidate.tokenHash === tokenHash
          );
          const user = record
            ? data.users.find((candidate) => candidate.id === record.userId)
            : undefined;
          if (
            !record ||
            !user ||
            record.revokedAt ||
            Date.parse(record.expiresAt) <= Date.now()
          ) {
            throw new HttpError(401, 'Invalid refresh token.');
          }

          record.revokedAt = new Date().toISOString();
          const issued = issueTokens(user.id);
          data.accessTokens.push(issued.accessRecord);
          data.refreshTokens.push(issued.refreshRecord);
          return { user: publicUser(user), tokens: issued.tokens };
        });
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && path === '/auth/logout') {
        const body = asRecord(await readJsonBody(req));
        const refreshToken = validateToken(body.refreshToken);
        const tokenHash = hashToken(refreshToken);
        await store.mutate((data) => {
          const record = data.refreshTokens.find(
            (candidate) => candidate.tokenHash === tokenHash
          );
          if (record) {
            if (!record.revokedAt) {
              record.revokedAt = new Date().toISOString();
            }
            data.accessTokens = data.accessTokens.filter(
              (access) => access.userId !== record.userId
            );
          }
        });
        sendJson(res, 200, { ok: true });
        return;
      }

      if (method === 'GET' && path === '/auth/me') {
        sendJson(res, 200, { user: await authenticatedUser(req) });
        return;
      }

      if (method === 'GET' && path === '/profile') {
        sendJson(res, 200, { profile: await authenticatedUser(req) });
        return;
      }

      if (method === 'PATCH' && path === '/profile') {
        const user = await authenticatedUser(req);
        const patch = validateProfilePatch(await readJsonBody(req));
        const profile = await store.mutate((data) => {
          const storedUser = data.users.find((candidate) => candidate.id === user.id);
          if (!storedUser) throw new HttpError(401, 'Unauthorized.');
          if (patch.name !== undefined) storedUser.name = patch.name;
          if (patch.role !== undefined) storedUser.role = patch.role;
          if (patch.bio !== undefined) storedUser.bio = patch.bio;
          if (patch.ruasUserId === null) {
            delete storedUser.ruasUserId;
          } else if (patch.ruasUserId !== undefined) {
            storedUser.ruasUserId = patch.ruasUserId;
          }
          return publicUser(storedUser);
        });
        sendJson(res, 200, { profile });
        return;
      }

      if (method === 'GET' && path === '/sessions') {
        const user = await authenticatedUser(req);
        const requestUrl = new URL(req.url ?? '/', 'http://localhost');
        const parsedLimit = Number(requestUrl.searchParams.get('limit') ?? 50);
        const limit = Number.isInteger(parsedLimit)
          ? Math.min(100, Math.max(1, parsedLimit))
          : 50;
        const parsedOffset = Number(requestUrl.searchParams.get('offset') ?? 0);
        const offset = Number.isInteger(parsedOffset)
          ? Math.max(0, parsedOffset)
          : 0;
        const summary = ['1', 'true'].includes(
          requestUrl.searchParams.get('summary') ?? ''
        );
        const allSessions = await store.read((data) =>
          data.sessions
            .filter((record) => record.userId === user.id)
            .map((record) => record.session)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
        const total = allSessions.length;
        const page = allSessions.slice(offset, offset + limit);
        const sessions = summary
          ? page.map((session) => ({
              ...session,
              messages: [],
              messageCount: session.messages.length,
            }))
          : page;
        sendJson(res, 200, {
          sessions,
          meta: { limit, offset, total },
        });
        return;
      }

      const sessionMatch = /^\/sessions\/([^/]+)$/.exec(path);
      if (sessionMatch && (method === 'GET' || method === 'PUT' || method === 'DELETE')) {
        const user = await authenticatedUser(req);
        let sessionId: string;
        try {
          sessionId = decodeURIComponent(sessionMatch[1]);
        } catch {
          throw new HttpError(400, 'Invalid session id.');
        }
        if (!sessionId || sessionId.length > 128) {
          throw new HttpError(400, 'Invalid session id.');
        }

        if (method === 'GET') {
          const session = await store.read((data) => {
            const record = data.sessions.find(
              (candidate) =>
                candidate.session.id === sessionId && candidate.userId === user.id
            );
            if (!record) throw new HttpError(404, 'Session not found.');
            return record.session;
          });
          sendJson(res, 200, { session });
          return;
        }

        if (method === 'DELETE') {
          const result = await store.mutate((data) => {
            const index = data.sessions.findIndex(
              (record) =>
                record.session.id === sessionId && record.userId === user.id
            );
            if (index < 0) throw new HttpError(404, 'Session not found.');
            data.sessions.splice(index, 1);
            data.ruasCertificationOutbox = data.ruasCertificationOutbox.filter(
              (item) => !(item.userId === user.id && item.sessionId === sessionId)
            );
            return { ok: true };
          });
          sendJson(res, 200, result);
          return;
        }

        const body = asRecord(await readJsonBody(req));
        const session = validateLearningSession(body.session);
        if (session.id !== sessionId) throw new HttpError(400, 'Session id mismatch.');
        session.updatedAt = new Date().toISOString();
        const saved = await store.mutate((data) => {
          const index = data.sessions.findIndex(
            (record) => record.session.id === sessionId
          );
          if (index >= 0 && data.sessions[index].userId !== user.id) {
            throw new HttpError(404, 'Session not found.');
          }
          const existingRecord = index >= 0 ? data.sessions[index].session : undefined;
          const nextSession: LearningSession = {
            ...session,
            ...(existingRecord?.ruasCertification
              ? { ruasCertification: existingRecord.ruasCertification }
              : {}),
            ...(existingRecord?.ruasCertificationPending
              ? { ruasCertificationPending: existingRecord.ruasCertificationPending }
              : {}),
          };
          const record = { userId: user.id, session: nextSession };
          if (index >= 0) data.sessions[index] = record;
          else data.sessions.push(record);
          return nextSession;
        });
        sendJson(res, 200, { session: saved });
        return;
      }

      if (method === 'POST' && path === '/student/reply') {
        const body = asRecord(await readJsonBody(req));
        if (!body.session || !Array.isArray(body.messages)) {
          throw new HttpError(400, 'Payload session dan messages wajib diisi.');
        }
        if (body.messages.length > 1000) throw new HttpError(400, 'Invalid request.');
        const session = validateSessionContext(body.session);
        const messages = body.messages.map(validateMessage);
        const reply = await generateStudentReply(session, messages);
        sendJson(res, 200, reply);
        return;
      }

      if (method === 'POST' && path === '/assessment/evaluate') {
        const body = asRecord(await readJsonBody(req));
        if (!body.session || !Array.isArray(body.messages)) {
          throw new HttpError(400, 'Payload session dan messages wajib diisi.');
        }
        if (body.messages.length > 1000) throw new HttpError(400, 'Invalid request.');
        const session = validateSessionContext(body.session);
        const messages = body.messages.map(validateMessage);
        const assessment = await evaluateTranscript(session, messages);
        sendJson(res, 200, assessment);
        return;
      }

      if (method === 'POST' && path === '/admin/api-keys') {
        assertAdmin(req);
        const input = validateApiKeyCreate(await readJsonBody(req));
        const { record, created } = generateApiKeyRecord({
          name: input.name,
          dailyQuota: input.dailyQuota,
          nowMs: now(),
        });
        await store.mutate((data) => {
          data.apiKeys.push(record);
        });
        sendJson(res, 201, { apiKey: created });
        return;
      }

      if (method === 'GET' && path === '/admin/api-keys') {
        assertAdmin(req);
        const apiKeys = await store.read((data) =>
          data.apiKeys.map((record) => publicApiKey(record))
        );
        sendJson(res, 200, { apiKeys });
        return;
      }

      const adminKeyMatch = /^\/admin\/api-keys\/([^/]+)$/.exec(path);
      if (adminKeyMatch && method === 'DELETE') {
        assertAdmin(req);
        let keyId: string;
        try {
          keyId = decodeURIComponent(adminKeyMatch[1]);
        } catch {
          throw new HttpError(400, 'Invalid API key id.');
        }
        if (!keyId || keyId.length > 128) {
          throw new HttpError(400, 'Invalid API key id.');
        }
        const revoked = await store.mutate((data) => {
          const record = data.apiKeys.find((candidate) => candidate.id === keyId);
          if (!record) throw new HttpError(404, 'API key not found.');
          if (!record.revokedAt) {
            record.revokedAt = new Date(now()).toISOString();
          }
          return publicApiKey(record);
        });
        sendJson(res, 200, { apiKey: revoked });
        return;
      }

      if (method === 'GET' && path === '/v1/usage') {
        const keyRecord = await authenticateApiKey(req, res, false);
        sendJson(res, 200, { usage: buildUsage(keyRecord, now()) });
        return;
      }

      if (method === 'POST' && path === '/v1/student/reply') {
        await authenticateApiKey(req, res, true);
        const body = asRecord(await readJsonBody(req));
        if (!body.session || !Array.isArray(body.messages)) {
          throw new HttpError(400, 'Payload session dan messages wajib diisi.');
        }
        if (body.messages.length > 1000) throw new HttpError(400, 'Invalid request.');
        const session = validateSessionContext(body.session);
        const messages = body.messages.map(validateMessage);
        const reply = await generateStudentReply(session, messages);
        sendJson(res, 200, reply);
        return;
      }

      if (method === 'POST' && path === '/v1/assessment/evaluate') {
        await authenticateApiKey(req, res, true);
        const body = asRecord(await readJsonBody(req));
        if (!body.session || !Array.isArray(body.messages)) {
          throw new HttpError(400, 'Payload session dan messages wajib diisi.');
        }
        if (body.messages.length > 1000) throw new HttpError(400, 'Invalid request.');
        const session = validateSessionContext(body.session);
        const messages = body.messages.map(validateMessage);
        const assessment = await evaluateTranscript(session, messages);
        sendJson(res, 200, assessment);
        return;
      }

      if (method === 'POST' && path === '/v1/sessions') {
        const keyRecord = await authenticateApiKey(req, res, true);
        const input = validatePartnerSessionCreate(await readJsonBody(req));
        const currentMs = now();
        const nowIso = new Date(currentMs).toISOString();
        const expiresAt = new Date(
          currentMs + input.expiresInMinutes * 60_000
        ).toISOString();
        const sessionRecord: PartnerSessionRecord = {
          id: `psess_${randomUUID()}`,
          partnerKeyId: keyRecord.id,
          ...(input.participantRef ? { participantRef: input.participantRef } : {}),
          topic: input.topic,
          objectives: input.objectives,
          difficulty: input.difficulty,
          ...(input.guideVersion ? { guideVersion: input.guideVersion } : {}),
          ...(input.guidePdfUrl ? { guidePdfUrl: input.guidePdfUrl } : {}),
          keyConcepts: input.keyConcepts,
          ...(input.callbackUrl ? { callbackUrl: input.callbackUrl } : {}),
          status: 'pending',
          expiresAt,
          createdAt: nowIso,
          updatedAt: nowIso,
          messages: [],
          misconceptionCodes: [],
        };
        await store.mutate((data) => {
          data.partnerSessions.push(sessionRecord);
        });
        sendJson(res, 201, {
          session: publicPartnerSession(sessionRecord, publicUrl, currentMs),
        });
        return;
      }

      if (method === 'GET' && path === '/v1/sessions') {
        const keyRecord = await authenticateApiKey(req, res, true);
        const url = new URL(req.url ?? '/', 'http://localhost');
        const participantRef = url.searchParams.get('participantRef')?.trim();
        const statusParam = url.searchParams.get('status')?.trim();
        if (
          statusParam &&
          statusParam !== 'pending' &&
          statusParam !== 'completed' &&
          statusParam !== 'cancelled'
        ) {
          throw new HttpError(400, 'Invalid status filter.');
        }
        const statusFilter = statusParam as PartnerSessionStatus | undefined;
        const currentMs = now();
        const sessions = await store.read((data) =>
          data.partnerSessions
            .filter((record) => {
              if (record.partnerKeyId !== keyRecord.id) return false;
              if (participantRef && record.participantRef !== participantRef) {
                return false;
              }
              if (statusFilter && record.status !== statusFilter) return false;
              return true;
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((record) => publicPartnerSession(record, publicUrl, currentMs))
        );
        sendJson(res, 200, { sessions });
        return;
      }

      const partnerSessionMatch = /^\/v1\/sessions\/([^/]+)$/.exec(path);
      if (partnerSessionMatch && method === 'GET') {
        const keyRecord = await authenticateApiKey(req, res, true);
        let sessionId: string;
        try {
          sessionId = decodeURIComponent(partnerSessionMatch[1]);
        } catch {
          throw new HttpError(400, 'Invalid session id.');
        }
        if (!sessionId || sessionId.length > 128) {
          throw new HttpError(400, 'Invalid session id.');
        }
        const currentMs = now();
        const session = await store.read((data) => {
          const record = data.partnerSessions.find(
            (candidate) =>
              candidate.id === sessionId && candidate.partnerKeyId === keyRecord.id
          );
          if (!record) throw new HttpError(404, 'Partner session not found.');
          return publicPartnerSession(record, publicUrl, currentMs);
        });
        sendJson(res, 200, { session });
        return;
      }

      const partnerActionMatch =
        /^\/v1\/sessions\/([^/]+)\/(reply|complete|cancel)$/.exec(path);
      if (partnerActionMatch && method === 'POST') {
        const keyRecord = await authenticateApiKey(req, res, true);
        let sessionId: string;
        try {
          sessionId = decodeURIComponent(partnerActionMatch[1]);
        } catch {
          throw new HttpError(400, 'Invalid session id.');
        }
        if (!sessionId || sessionId.length > 128) {
          throw new HttpError(400, 'Invalid session id.');
        }
        const action = partnerActionMatch[2];
        const currentMs = now();

        if (action === 'reply') {
          const input = validatePartnerReplyInput(await readJsonBody(req));
          const existing = await store.read((data) => {
            const record = data.partnerSessions.find(
              (candidate) =>
                candidate.id === sessionId &&
                candidate.partnerKeyId === keyRecord.id
            );
            if (!record) throw new HttpError(404, 'Partner session not found.');
            if (record.status !== 'pending') {
              throw new HttpError(409, 'Partner session is no longer pending.');
            }
            if (Date.parse(record.expiresAt) <= currentMs) {
              throw new HttpError(409, 'Partner session has expired.');
            }
            if (record.messages.length >= 998) {
              throw new HttpError(409, 'Partner session message limit reached.');
            }
            return record;
          });

          const userMessage: ChatMessage = {
            id: `msg_${randomUUID()}`,
            sender: 'user',
            text: input.text,
            createdAt: new Date(currentMs).toISOString(),
          };
          const nextMessages = [...existing.messages, userMessage];
          const reply = await generateStudentReply(
            {
              topic: existing.topic,
              objectives: existing.objectives,
              difficulty: existing.difficulty,
            },
            nextMessages
          );
          const studentMessage: ChatMessage = {
            id: `msg_${randomUUID()}`,
            sender: 'student',
            text: reply.text,
            replyType: reply.replyType,
            createdAt: new Date(now()).toISOString(),
          };

          const updatedSession = await store.mutate((data) => {
            const target = data.partnerSessions.find(
              (candidate) =>
                candidate.id === sessionId &&
                candidate.partnerKeyId === keyRecord.id
            );
            if (!target) throw new HttpError(404, 'Partner session not found.');
            if (target.status !== 'pending') {
              throw new HttpError(409, 'Partner session is no longer pending.');
            }
            if (Date.parse(target.expiresAt) <= currentMs) {
              throw new HttpError(409, 'Partner session has expired.');
            }
            target.messages.push(userMessage, studentMessage);
            target.updatedAt = studentMessage.createdAt;
            return publicPartnerSession(target, publicUrl, now());
          });

          sendJson(res, 200, { reply, session: updatedSession });
          return;
        }

        if (action === 'complete') {
          const snapshot = await store.read((data) => {
            const record = data.partnerSessions.find(
              (candidate) =>
                candidate.id === sessionId &&
                candidate.partnerKeyId === keyRecord.id
            );
            if (!record) throw new HttpError(404, 'Partner session not found.');
            if (record.status === 'cancelled') {
              throw new HttpError(409, 'Cancelled session cannot be completed.');
            }
            if (
              record.status === 'pending' &&
              Date.parse(record.expiresAt) <= currentMs
            ) {
              throw new HttpError(409, 'Partner session has expired.');
            }
            return record;
          });

          if (snapshot.status === 'completed') {
            sendJson(res, 200, {
              session: publicPartnerSession(snapshot, publicUrl, currentMs),
              webhookDelivery: { attempted: false, ok: true } satisfies WebhookDeliveryResult,
            });
            return;
          }

          const assessment = await evaluateTranscript(
            {
              topic: snapshot.topic,
              objectives: snapshot.objectives,
              difficulty: snapshot.difficulty,
            },
            snapshot.messages
          );
          const misconceptionCodes = computeMisconceptionCodes(
            snapshot.keyConcepts,
            snapshot.messages,
            assessment
          );
          const completedAt = new Date(now()).toISOString();

          const result = await store.mutate((data) => {
            const target = data.partnerSessions.find(
              (candidate) =>
                candidate.id === sessionId &&
                candidate.partnerKeyId === keyRecord.id
            );
            if (!target) throw new HttpError(404, 'Partner session not found.');
            if (target.status === 'cancelled') {
              throw new HttpError(409, 'Cancelled session cannot be completed.');
            }
            if (target.status === 'completed') {
              return {
                alreadyCompleted: true,
                callbackUrl: target.callbackUrl,
                session: publicPartnerSession(target, publicUrl, currentMs),
              };
            }
            target.status = 'completed';
            target.assessment = assessment;
            target.score = assessment.overall;
            target.misconceptionCodes = misconceptionCodes;
            target.completedAt = completedAt;
            target.updatedAt = completedAt;
            return {
              alreadyCompleted: false,
              callbackUrl: target.callbackUrl,
              session: publicPartnerSession(target, publicUrl, now()),
            };
          });

          let webhookDelivery: WebhookDeliveryResult = {
            attempted: false,
            ok: true,
          };
          if (!result.alreadyCompleted && result.callbackUrl) {
            webhookDelivery = await deliverSessionWebhook(
              result.callbackUrl,
              keyRecord.webhookSecret,
              {
                event: 'session.completed',
                sessionId: result.session.id,
                participantRef: result.session.participantRef ?? null,
                guideVersion: result.session.guideVersion ?? null,
                status: result.session.status,
                score: result.session.score,
                misconceptionCodes: result.session.misconceptionCodes,
                completedAt: result.session.completedAt,
                session: result.session,
              },
              webhookFetch
            );
          }

          sendJson(res, 200, {
            session: result.session,
            webhookDelivery,
          });
          return;
        }

        // action === 'cancel'
        const cancelled = await store.mutate((data) => {
          const target = data.partnerSessions.find(
            (candidate) =>
              candidate.id === sessionId &&
              candidate.partnerKeyId === keyRecord.id
          );
          if (!target) throw new HttpError(404, 'Partner session not found.');
          if (target.status === 'completed') {
            throw new HttpError(409, 'Completed session cannot be cancelled.');
          }
          if (target.status !== 'cancelled') {
            target.status = 'cancelled';
            target.updatedAt = new Date(currentMs).toISOString();
          }
          return publicPartnerSession(target, publicUrl, currentMs);
        });
        sendJson(res, 200, { session: cancelled });
        return;
      }

      if (method === 'GET' && path === '/integrations/traintracker/exercises') {
        await authenticatedUser(req);
        const url = new URL(req.url ?? '/', 'http://localhost');
        const refreshParam = url.searchParams.get('refresh')?.trim().toLowerCase();
        const catalog = await trainTrackerClient.getCatalog({
          sport: url.searchParams.get('sport') ?? undefined,
          q: url.searchParams.get('q') ?? undefined,
          level: url.searchParams.get('level') ?? undefined,
          location: url.searchParams.get('location') ?? undefined,
          forceRefresh: refreshParam === '1' || refreshParam === 'true',
        });
        sendJson(res, 200, catalog);
        return;
      }

      if (method === 'GET' && path === '/integrations/traintracker/outdoor-advice') {
        await authenticatedUser(req);
        const url = new URL(req.url ?? '/', 'http://localhost');
        const rawExerciseId = url.searchParams.get('exerciseId') ?? '';
        const exerciseId = validateTrainTrackerExerciseId(rawExerciseId);
        if (!url.searchParams.has('radius')) {
          url.searchParams.set('radius', '2000');
        }
        const coords = validateRuasCoordinates(url.searchParams);

        const [detail, catalog, conditions] = await Promise.all([
          trainTrackerClient.getExerciseById(exerciseId),
          trainTrackerClient.getCatalog(),
          ruasClient.getOutdoorConditions(coords),
        ]);

        const advice = buildOutdoorAdviceResponse(
          detail.exercise,
          catalog.exercises,
          conditions
        );
        sendJson(res, 200, advice);
        return;
      }

      const ttExerciseMatch =
        /^\/integrations\/traintracker\/exercises\/([^/]+)$/.exec(path);
      if (ttExerciseMatch && method === 'GET') {
        await authenticatedUser(req);
        let rawId: string;
        try {
          rawId = decodeURIComponent(ttExerciseMatch[1]);
        } catch {
          throw new HttpError(400, 'ID latihan TrainTracker tidak valid.');
        }
        const exerciseId = validateTrainTrackerExerciseId(rawId);
        const detail = await trainTrackerClient.getExerciseById(exerciseId);
        sendJson(res, 200, detail);
        return;
      }

      if (method === 'GET' && path === '/integrations/ruas/status') {
        await authenticatedUser(req);
        const status = await ruasClient.getStatus();
        sendJson(res, 200, status);
        return;
      }

      if (method === 'GET' && path === '/integrations/ruas/study-cases') {
        await authenticatedUser(req);
        const url = new URL(req.url ?? '/', 'http://localhost');
        const coords = validateRuasCoordinates(url.searchParams);
        const studyCases = await ruasClient.getStudyCases(coords);
        sendJson(res, 200, studyCases);
        return;
      }

      if (method === 'POST' && path === '/integrations/ruas/certifications') {
        const user = await authenticatedUser(req);
        const input = validateRuasCertificationInput(await readJsonBody(req));
        const { session, existingPending } = await store.read((data) => {
          const record = data.sessions.find(
            (candidate) =>
              candidate.session.id === input.sessionId &&
              candidate.userId === user.id
          );
          if (!record) throw new HttpError(404, 'Session not found.');
          const outboxItem = data.ruasCertificationOutbox.find(
            (item) =>
              item.userId === user.id && item.sessionId === input.sessionId
          );
          return { session: record.session, existingPending: outboxItem };
        });

        if (session.status !== 'completed' || !session.assessment) {
          throw new HttpError(
            409,
            'Selesaikan sesi dan dapatkan penilaian terlebih dahulu sebelum mengirim sertifikasi ke RUAS.'
          );
        }

        if (session.ruasCertification) {
          if (session.ruasCertification.ruasUserId === input.ruasUserId) {
            sendJson(res, 200, {
              status: 'synced',
              certification: session.ruasCertification,
              session,
            });
            return;
          }
          throw new HttpError(
            409,
            'Sesi ini sudah tersertifikasi untuk akun RUAS yang berbeda.'
          );
        }

        const currentMs = now();
        if (
          existingPending?.status === 'pending_sync' &&
          existingPending.retryAfterAt &&
          Date.parse(existingPending.retryAfterAt) > currentMs
        ) {
          const waitSeconds = Math.max(
            1,
            Math.ceil((Date.parse(existingPending.retryAfterAt) - currentMs) / 1000)
          );
          res.setHeader('Retry-After', String(waitSeconds));
          throw new HttpError(
            429,
            `Batas permintaan RUAS masih berlaku. Coba lagi setelah ${waitSeconds} detik.`
          );
        }

        let resolvedGuideVersion = input.guideVersion?.trim();
        if (!resolvedGuideVersion) {
          const guideInfo = await ruasClient.getGuideInfo();
          resolvedGuideVersion =
            guideInfo.configured && guideInfo.version ? guideInfo.version : '1.0';
        }

        const misconceptionCodes = computeMisconceptionCodes(
          RUAS_CERTIFICATION_KEY_CONCEPTS,
          session.messages,
          session.assessment
        );

        const outcome = await submitOrQueueRuasCertification({
          userId: user.id,
          session,
          ruasUserId: input.ruasUserId,
          guideVersion: resolvedGuideVersion,
          misconceptionCodes,
        });

        if (outcome.status === 'synced') {
          sendJson(res, 200, {
            status: 'synced',
            certification: outcome.certification,
            session: outcome.session,
          });
          return;
        }

        if (outcome.retryAfterSeconds !== undefined) {
          res.setHeader('Retry-After', String(outcome.retryAfterSeconds));
        }
        sendJson(res, 202, {
          status: 'pending_sync',
          pending: outcome.pending,
          session: outcome.session,
          ...(outcome.retryAfterSeconds === undefined
            ? {}
            : { retryAfterSeconds: outcome.retryAfterSeconds }),
        });
        return;
      }

      if (method === 'POST' && path === '/integrations/ruas/certifications/retry') {
        const user = await authenticatedUser(req);
        const rawBody =
          req.headers['content-type']?.includes('application/json')
            ? await readJsonBody(req)
            : {};
        const { sessionId } = validateRuasRetryInput(rawBody);
        const currentMs = now();

        const candidates = await store.read((data) =>
          data.ruasCertificationOutbox.filter((item) => {
            if (item.userId !== user.id) return false;
            if (item.status !== 'pending_sync') return false;
            if (sessionId && item.sessionId !== sessionId) return false;
            return true;
          })
        );

        let processed = 0;
        let synced = 0;
        let pending = 0;
        let conflicts = 0;
        const updatedSessions: LearningSession[] = [];

        for (const item of candidates) {
          if (item.retryAfterAt && Date.parse(item.retryAfterAt) > currentMs) {
            pending += 1;
            continue;
          }

          const session = await store.read((data) => {
            const found = data.sessions.find(
              (record) =>
                record.userId === user.id &&
                record.session.id === item.sessionId
            );
            return found?.session;
          });

          if (!session || session.status !== 'completed' || !session.assessment) {
            continue;
          }

          processed += 1;
          try {
            const outcome = await submitOrQueueRuasCertification({
              userId: user.id,
              session,
              ruasUserId: item.ruasUserId,
              guideVersion: item.guideVersion,
              misconceptionCodes: item.misconceptionCodes,
            });
            updatedSessions.push(outcome.session);
            if (outcome.status === 'synced') synced += 1;
            else pending += 1;
          } catch (err) {
            if (err instanceof RuasHttpError && err.status === 409) {
              conflicts += 1;
              const latestSession = await store.read((data) =>
                data.sessions.find(
                  (record) =>
                    record.userId === user.id &&
                    record.session.id === item.sessionId
                )?.session
              );
              if (latestSession) updatedSessions.push(latestSession);
            } else {
              pending += 1;
            }
          }
        }

        sendJson(res, 200, {
          processed,
          synced,
          pending,
          conflicts,
          sessions: updatedSessions,
        });
        return;
      }

      sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
    } catch (error) {
      if (
        (error instanceof RuasHttpError ||
          error instanceof TrainTrackerHttpError) &&
        error.retryAfter
      ) {
        res.setHeader('Retry-After', error.retryAfter);
      }
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }
      console.error('[LumiSeal API] Request error:', error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Internal server error.' });
      else res.destroy();
    }
  }

  async function submitOrQueueRuasCertification(params: {
    userId: string;
    session: LearningSession;
    ruasUserId: string;
    guideVersion: string;
    misconceptionCodes: string[];
  }): Promise<
    | {
        status: 'synced';
        certification: NonNullable<LearningSession['ruasCertification']>;
        session: LearningSession;
      }
    | {
        status: 'pending_sync';
        pending: RuasCertificationPendingRecord;
        session: LearningSession;
        retryAfterSeconds?: number;
      }
  > {
    const score = params.session.assessment?.overall ?? 0;
    try {
      const certification = await ruasClient.submitCertification({
        sessionId: params.session.id,
        ruasUserId: params.ruasUserId,
        guideVersion: params.guideVersion,
        score,
        misconceptionCodes: params.misconceptionCodes,
      });

      const updatedSession = await store.mutate((data) => {
        const record = data.sessions.find(
          (candidate) =>
            candidate.session.id === params.session.id &&
            candidate.userId === params.userId
        );
        if (!record) throw new HttpError(404, 'Session not found.');
        record.session.ruasCertification = certification;
        delete record.session.ruasCertificationPending;
        record.session.updatedAt = new Date(now()).toISOString();
        data.ruasCertificationOutbox = data.ruasCertificationOutbox.filter(
          (item) =>
            !(
              item.userId === params.userId &&
              item.sessionId === params.session.id
            )
        );
        return record.session;
      });

      return {
        status: 'synced',
        certification,
        session: updatedSession,
      };
    } catch (error) {
      if (error instanceof RuasHttpError && error.retryable) {
        const currentMs = now();
        const timestamp = new Date(currentMs).toISOString();
        const retryAfterAt =
          error.retryAfterSeconds !== undefined
            ? new Date(currentMs + error.retryAfterSeconds * 1000).toISOString()
            : undefined;

        const { pending, updatedSession } = await store.mutate((data) => {
          const record = data.sessions.find(
            (candidate) =>
              candidate.session.id === params.session.id &&
              candidate.userId === params.userId
          );
          if (!record) throw new HttpError(404, 'Session not found.');

          const existingIdx = data.ruasCertificationOutbox.findIndex(
            (item) =>
              item.userId === params.userId &&
              item.sessionId === params.session.id
          );
          const existing =
            existingIdx >= 0 ? data.ruasCertificationOutbox[existingIdx] : undefined;

          const pendingRecord: RuasCertificationPendingRecord = {
            sessionId: params.session.id,
            ruasUserId: params.ruasUserId,
            guideVersion: params.guideVersion,
            score,
            misconceptionCodes: params.misconceptionCodes,
            status: 'pending_sync',
            attempts: (existing?.attempts ?? 0) + 1,
            lastError: error.message,
            ...(retryAfterAt ? { retryAfterAt } : {}),
            createdAt: existing?.createdAt ?? timestamp,
            updatedAt: timestamp,
          };

          const storedItem: StoredRuasCertificationOutboxItem = {
            ...pendingRecord,
            userId: params.userId,
          };

          if (existingIdx >= 0) {
            data.ruasCertificationOutbox[existingIdx] = storedItem;
          } else {
            data.ruasCertificationOutbox.push(storedItem);
          }

          record.session.ruasCertificationPending = pendingRecord;
          record.session.updatedAt = timestamp;
          return { pending: pendingRecord, updatedSession: record.session };
        });

        return {
          status: 'pending_sync',
          pending,
          session: updatedSession,
          retryAfterSeconds: error.retryAfterSeconds,
        };
      }

      if (error instanceof RuasHttpError && error.conflict) {
        const timestamp = new Date(now()).toISOString();
        await store.mutate((data) => {
          const existingIdx = data.ruasCertificationOutbox.findIndex(
            (item) =>
              item.userId === params.userId &&
              item.sessionId === params.session.id
          );
          const record = data.sessions.find(
            (candidate) =>
              candidate.session.id === params.session.id &&
              candidate.userId === params.userId
          );
          const prev =
            existingIdx >= 0
              ? data.ruasCertificationOutbox[existingIdx]
              : record?.session.ruasCertificationPending;
          const conflictRecord: RuasCertificationPendingRecord = {
            sessionId: params.session.id,
            ruasUserId: params.ruasUserId,
            guideVersion: params.guideVersion,
            score,
            misconceptionCodes: params.misconceptionCodes,
            status: 'conflict',
            attempts: (prev?.attempts ?? 0) + 1,
            lastError: error.message,
            createdAt: prev?.createdAt ?? timestamp,
            updatedAt: timestamp,
          };
          if (existingIdx >= 0) {
            data.ruasCertificationOutbox[existingIdx] = {
              ...conflictRecord,
              userId: params.userId,
            };
          }
          if (record) {
            record.session.ruasCertificationPending = conflictRecord;
            record.session.updatedAt = timestamp;
          }
        });
      }

      throw error;
    }
  }

  function buildOutdoorAdviceResponse(
    exercise: Awaited<ReturnType<typeof trainTrackerClient.getExerciseById>>['exercise'],
    catalog: Awaited<ReturnType<typeof trainTrackerClient.getCatalog>>['exercises'],
    conditions: RuasOutdoorConditions
  ): TrainTrackerOutdoorAdviceResponse {
    const isOutdoor =
      exercise.sport === 'running' || exercise.locations.includes('outdoor');
    const { weather, roadRisk } = conditions;
    const reasons: string[] = [];

    const basedOn: TrainTrackerOutdoorAdviceResponse['basedOn'] = roadRisk
      ? 'weather+road-risk'
      : weather
        ? 'weather-only'
        : 'unavailable';

    let safetyLevel: TrainTrackerOutdoorSafetyLevel = 'aman';
    let summary = 'Kondisi cuaca mendukung latihan di luar ruangan.';
    let bestTimeSuggestion =
      'Pagi (06.00–08.00) atau sore (16.30–18.00) saat suhu lebih sejuk.';

    if (!weather && !roadRisk) {
      safetyLevel = 'tidak_diketahui';
      summary =
        'Data cuaca dan risiko jalan RUAS sedang tidak tersedia. Pertimbangkan kondisi sekitar atau alternatif latihan indoor.';
      bestTimeSuggestion =
        'Periksa kondisi cuaca lokal terlebih dahulu sebelum berolahraga di luar ruangan.';
    } else {
      const rainMm = weather?.precipitationMm ?? 0;
      const rainProb = weather?.precipitationProbability ?? 0;
      const windKmh = weather?.windSpeedKmh ?? 0;
      const tempC = weather?.temperatureC ?? 25;

      if (weather) {
        if (rainMm > 0) reasons.push(`Curah hujan ${rainMm} mm`);
        if (rainProb >= 40) reasons.push(`Peluang hujan ${rainProb}%`);
        if (windKmh >= 25) reasons.push(`Kecepatan angin ${windKmh} km/jam`);
        if (tempC >= 33) reasons.push(`Suhu panas ${tempC}°C`);
      }
      if (roadRisk) {
        reasons.push(
          `Risiko jalan RUAS: ${roadRisk.riskLevel} (skor ${roadRisk.riskScore.toFixed(1)})`
        );
        for (const r of roadRisk.reasons.slice(0, 2)) {
          reasons.push(r);
        }
      }

      if (
        roadRisk?.riskLevel === 'Tinggi' ||
        rainMm >= 5 ||
        rainProb >= 70 ||
        windKmh >= 35
      ) {
        safetyLevel = 'disarankan_indoor';
        summary =
          'Kondisi luar ruangan berisiko tinggi (hujan/risiko jalan). Disarankan beralih ke alternatif indoor dari TrainTracker.';
        bestTimeSuggestion =
          'Tunda latihan outdoor hingga hujan mereda atau lakukan alternatif indoor hari ini.';
      } else if (
        roadRisk?.riskLevel === 'Sedang' ||
        rainMm > 0 ||
        rainProb >= 40 ||
        tempC >= 33
      ) {
        safetyLevel = 'waspada';
        summary =
          'Kondisi luar ruangan memerlukan kewaspadaan ekstra. Pilih rute aman atau pertimbangkan alternatif indoor.';
        bestTimeSuggestion =
          tempC >= 33
            ? 'Pindahkan sesi ke pagi hari sebelum pukul 08.00 atau sore setelah pukul 17.00.'
            : 'Pilih jendela waktu kering atau sesi singkat di area dengan penerangan baik.';
      } else if (reasons.length === 0 && weather) {
        reasons.push(
          `Cuaca cerah/berawan (${weather.temperatureC ?? '-'}°C, hujan ${rainMm} mm)`
        );
      }
    }

    return {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      isOutdoor,
      area: conditions.area,
      safetyLevel,
      basedOn,
      summary,
      reasons,
      bestTimeSuggestion,
      weather,
      roadRisk,
      indoorAlternatives: findIndoorAlternatives(exercise, catalog, 3),
      warnings: conditions.warnings,
      fetchedAt: conditions.fetchedAt,
      stale: conditions.stale,
    };
  }

  return http.createServer((req, res) => {
    void handleRequest(req, res);
  });
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const server = createServer();
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EACCES') {
      console.error(
        `[LumiSeal API] Izin ditolak pada port ${PORT}. Jalankan terminal sebagai Administrator di Windows.`
      );
    } else if (err.code === 'EADDRINUSE') {
      console.error(
        `[LumiSeal API] Port ${PORT} sedang dipakai aplikasi lain (mis. IIS/Apache/nginx). Hentikan proses tersebut atau ubah PORT.`
      );
    } else {
      console.error('[LumiSeal API] Server error:', err);
    }
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`[LumiSeal API] Berjalan di http://${HOST}:${PORT}`);
    console.log(`[LumiSeal API] Health check: http://localhost:${PORT}/api/health`);
    console.log(`[LumiSeal API] Docs: http://localhost:${PORT}/api/docs`);
  });

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[LumiSeal API] Menerima ${signal}, menutup server dengan aman...`);
    const forceTimer = setTimeout(() => {
      console.error('[LumiSeal API] Timeout penutupan server, keluar paksa.');
      process.exit(1);
    }, 5000);
    forceTimer.unref();

    server.close((err) => {
      clearTimeout(forceTimer);
      if (err) {
        console.error('[LumiSeal API] Gagal menutup server:', err);
        process.exit(1);
      }
      process.exit(0);
    });
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}
