import assert from 'node:assert/strict';
import { timingSafeEqual } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, test } from 'node:test';
import { signWebhookPayload } from '../apiKeys.ts';
import { runApiKeysCli } from '../apiKeysCli.ts';
import { createServer, type ServerOptions } from '../index.ts';
import { resolveDataFilePath } from '../store.ts';
import type { AuthUser, LearningSession, Tokens } from '../types.ts';

interface AuthResult {
  user: AuthUser;
  tokens: Tokens;
}

interface TestResponse {
  status: number;
  body: any;
  headers: Headers;
}

const tempRoot = fileURLToPath(new URL('../../.tmp/', import.meta.url));
let tempDir: string;
let dataFile: string;
let server: Server | undefined;
let baseUrl: string;

beforeEach(async () => {
  await mkdir(tempRoot, { recursive: true });
  tempDir = await mkdtemp(join(tempRoot, 'server-test-'));
  dataFile = join(tempDir, 'lumiseal.json');
  await startServer();
});

afterEach(async () => {
  await stopServer();
  await rm(tempDir, { recursive: true, force: true });
});

async function startServer(options: Omit<ServerOptions, 'dataFile'> = {}): Promise<void> {
  server = createServer({ dataFile, ...options });
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server?.once('listening', resolve);
    server?.once('error', reject);
  });
  const address = server.address();
  assert(address && typeof address === 'object');
  baseUrl = `http://127.0.0.1:${address.port}`;
}

async function restartServer(options: Omit<ServerOptions, 'dataFile'> = {}): Promise<void> {
  await stopServer();
  await startServer(options);
}

async function stopServer(): Promise<void> {
  if (!server) return;
  const current = server;
  server = undefined;
  await new Promise<void>((resolve, reject) => {
    current.close((error) => (error ? reject(error) : resolve()));
  });
}

async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    rawBody?: string;
    token?: string;
    contentType?: string | null;
    headers?: Record<string, string>;
  } = {}
): Promise<TestResponse> {
  const headers: Record<string, string> = { ...options.headers };
  const hasBody = options.body !== undefined || options.rawBody !== undefined;
  if (hasBody && options.contentType !== null) {
    headers['Content-Type'] = options.contentType ?? 'application/json';
  }
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? (hasBody ? 'POST' : 'GET'),
    headers,
    body: options.rawBody ?? (hasBody ? JSON.stringify(options.body) : undefined),
  });
  const text = await response.text();
  let body: any = text;
  if (response.headers.get('content-type')?.includes('application/json')) {
    body = text ? JSON.parse(text) : undefined;
  }
  return { status: response.status, body, headers: response.headers };
}

async function register(
  email = 'student@example.com',
  password = 'password123',
  name = 'Test Student'
): Promise<AuthResult> {
  const response = await request('/auth/register', {
    body: { name, email, password },
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body as AuthResult;
}

function sessionFixture(id = 'offline-session-1'): LearningSession {
  return {
    id,
    topic: 'Photosynthesis',
    objectives: 'Explain how plants use light, water, and carbon dioxide.',
    difficulty: 'Beginner',
    documents: [
      {
        id: 'document-1',
        name: 'notes.pdf',
        size: 1234,
        uri: 'file:///device-only/notes.pdf',
      },
    ],
    messages: [
      {
        id: 'message-1',
        sender: 'user',
        text: 'Plants use light to make food.',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ],
    status: 'active',
    createdAt: '2026-12-01T09:55:00.000Z',
  };
}

test('register, normalized login, validation, and duplicate email', async () => {
  const registered = await register('  Student@Example.COM  ');
  assert.match(registered.user.id, /^[0-9a-f-]{36}$/);
  assert.equal(registered.user.email, 'student@example.com');
  assert.equal(registered.user.name, 'Test Student');
  assert.deepEqual(Object.keys(registered.user).sort(), [
    'bio',
    'email',
    'id',
    'name',
    'role',
  ]);
  assert.ok(registered.tokens.accessToken.length >= 40);
  assert.ok(registered.tokens.refreshToken.length >= 40);
  assert.equal('passwordHash' in registered.user, false);
  assert.equal('passwordSalt' in registered.user, false);

  const login = await request('/api/auth/login', {
    body: { email: 'STUDENT@example.com', password: 'password123' },
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.id, registered.user.id);
  assert.notEqual(login.body.tokens.refreshToken, registered.tokens.refreshToken);

  const duplicate = await request('/auth/register', {
    body: {
      name: 'Another Student',
      email: 'student@example.com',
      password: 'different-password',
    },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(typeof duplicate.body.error, 'string');

  const invalidPayloads = [
    { name: '', email: 'new@example.com', password: 'password123' },
    { name: 'New User', email: 'not-an-email', password: 'password123' },
    { name: 'New User', email: 'new@example.com', password: 'short' },
    { name: 'New User', email: 'new@example.com' },
  ];
  for (const body of invalidPayloads) {
    const response = await request('/auth/register', { body });
    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(response.body), ['error']);
  }

  const wrongPassword = await request('/auth/login', {
    body: { email: 'student@example.com', password: 'wrong' },
  });
  const unknownUser = await request('/auth/login', {
    body: { email: 'unknown@example.com', password: 'wrong' },
  });
  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownUser.status, 401);
  assert.equal(wrongPassword.body.error, unknownUser.body.error);
});

test('auth me requires a valid bearer access token', async () => {
  const registered = await register();
  const unauthenticated = await request('/auth/me');
  const invalid = await request('/auth/me', {
    headers: { Authorization: 'Bearer definitely-not-a-real-token' },
  });
  const valid = await request('/api/auth/me', {
    token: registered.tokens.accessToken,
  });

  assert.equal(unauthenticated.status, 401);
  assert.equal(invalid.status, 401);
  assert.equal(valid.status, 200);
  assert.deepEqual(valid.body, { user: registered.user });
});

test('refresh rotates both tokens atomically and rejects reuse and expiry', async () => {
  const registered = await register();
  const rotated = await request('/auth/refresh', {
    body: { refreshToken: registered.tokens.refreshToken },
  });
  assert.equal(rotated.status, 200);
  assert.notEqual(rotated.body.tokens.accessToken, registered.tokens.accessToken);
  assert.notEqual(rotated.body.tokens.refreshToken, registered.tokens.refreshToken);

  const reused = await request('/auth/refresh', {
    body: { refreshToken: registered.tokens.refreshToken },
  });
  assert.equal(reused.status, 401);

  const me = await request('/auth/me', {
    token: rotated.body.tokens.accessToken,
  });
  assert.equal(me.status, 200);

  const concurrent = await Promise.all([
    request('/auth/refresh', {
      body: { refreshToken: rotated.body.tokens.refreshToken },
    }),
    request('/api/auth/refresh', {
      body: { refreshToken: rotated.body.tokens.refreshToken },
    }),
  ]);
  assert.deepEqual(concurrent.map((response) => response.status).sort(), [200, 401]);
  const latest = concurrent.find((response) => response.status === 200) as TestResponse;

  await stopServer();
  const stored = JSON.parse(await readFile(dataFile, 'utf8'));
  const latestHash = (await import('node:crypto'))
    .createHash('sha256')
    .update(latest.body.tokens.refreshToken)
    .digest('hex');
  const record = stored.refreshTokens.find(
    (candidate: { tokenHash: string }) => candidate.tokenHash === latestHash
  );
  assert(record);
  record.expiresAt = '2020-01-01T00:00:00.000Z';
  await writeFile(dataFile, JSON.stringify(stored));
  await startServer();
  const expired = await request('/auth/refresh', {
    body: { refreshToken: latest.body.tokens.refreshToken },
  });
  assert.equal(expired.status, 401);
});

test('logout revokes access and refresh tokens and is idempotent', async () => {
  const registered = await register();
  const first = await request('/auth/logout', {
    body: { refreshToken: registered.tokens.refreshToken },
  });
  const second = await request('/api/auth/logout', {
    body: { refreshToken: registered.tokens.refreshToken },
  });
  const refresh = await request('/auth/refresh', {
    body: { refreshToken: registered.tokens.refreshToken },
  });
  const unknown = await request('/auth/logout', {
    body: { refreshToken: 'unknown-token-that-is-long-enough' },
  });
  const meAfterLogout = await request('/auth/me', {
    token: registered.tokens.accessToken,
  });

  assert.deepEqual(first.body, { ok: true });
  assert.equal(first.status, 200);
  assert.deepEqual(second.body, { ok: true });
  assert.equal(second.status, 200);
  assert.equal(refresh.status, 401);
  assert.equal(meAfterLogout.status, 401);
  assert.deepEqual(unknown.body, { ok: true });
});

test('profile read and patch are scoped to the authenticated user', async () => {
  const first = await register();
  const second = await register('second@example.com');
  const initial = await request('/profile', { token: first.tokens.accessToken });
  assert.equal(initial.status, 200);
  assert.equal(initial.body.profile.name, 'Test Student');
  assert.equal(initial.body.profile.role, 'Pelajar');
  assert.equal(initial.body.profile.bio, '');

  const patched = await request('/api/profile', {
    method: 'PATCH',
    token: first.tokens.accessToken,
    body: { name: '  Updated Name  ', role: 'Teacher', bio: 'Learning by teaching.' },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.profile.name, 'Updated Name');
  assert.equal(patched.body.profile.role, 'Teacher');
  assert.equal(patched.body.profile.bio, 'Learning by teaching.');
  assert.equal(patched.body.profile.email, 'student@example.com');

  const other = await request('/profile', { token: second.tokens.accessToken });
  assert.equal(other.body.profile.name, 'Test Student');
  const invalid = await request('/profile', {
    method: 'PATCH',
    token: first.tokens.accessToken,
    body: { name: '' },
  });
  assert.equal(invalid.status, 400);
});

test('session CRUD accepts offline IDs, strips document URI, and enforces ownership', async () => {
  const owner = await register();
  const stranger = await register('stranger@example.com');
  const session = sessionFixture();

  const created = await request(`/sessions/${session.id}`, {
    method: 'PUT',
    token: owner.tokens.accessToken,
    body: { session },
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal(created.body.session.id, session.id);
  assert.equal(created.body.session.topic, session.topic);
  assert.equal(typeof created.body.session.updatedAt, 'string');
  assert.equal('uri' in created.body.session.documents[0], false);

  const listed = await request('/api/sessions', { token: owner.tokens.accessToken });
  assert.equal(listed.status, 200);
  assert.equal(listed.body.sessions.length, 1);
  assert.deepEqual(listed.body.sessions[0], created.body.session);

  const fetched = await request(`/sessions/${session.id}`, {
    token: owner.tokens.accessToken,
  });
  assert.equal(fetched.status, 200);
  assert.deepEqual(fetched.body.session, created.body.session);

  const replacement = {
    ...created.body.session,
    topic: 'Advanced photosynthesis',
    status: 'completed',
    completedAt: '2026-12-01T11:00:00.000Z',
    assessment: {
      overall: 90,
      conceptualAccuracy: 91,
      completeness: 89,
      clarity: 92,
      useOfExamples: 88,
      misconceptions: [],
      conceptsToImprove: ['Light-independent reactions'],
      recommendations: ['Add another example'],
    },
  };
  const replaced = await request(`/api/sessions/${session.id}`, {
    method: 'PUT',
    token: owner.tokens.accessToken,
    body: { session: replacement },
  });
  assert.equal(replaced.status, 200);
  assert.equal(replaced.body.session.topic, 'Advanced photosynthesis');
  assert.equal(replaced.body.session.assessment.overall, 90);

  const strangerGet = await request(`/sessions/${session.id}`, {
    token: stranger.tokens.accessToken,
  });
  const strangerPut = await request(`/sessions/${session.id}`, {
    method: 'PUT',
    token: stranger.tokens.accessToken,
    body: { session },
  });
  const strangerList = await request('/sessions', {
    token: stranger.tokens.accessToken,
  });
  assert.equal(strangerGet.status, 404);
  assert.equal(strangerPut.status, 404);
  assert.deepEqual(strangerList.body.sessions, []);

  const mismatch = await request('/sessions/another-id', {
    method: 'PUT',
    token: owner.tokens.accessToken,
    body: { session },
  });
  const invalid = await request(`/sessions/${session.id}`, {
    method: 'PUT',
    token: owner.tokens.accessToken,
    body: { session: { ...session, difficulty: 'Expert' } },
  });
  assert.equal(mismatch.status, 400);
  assert.equal(invalid.status, 400);
});

test('malformed JSON, unsupported content type, oversized body, and CORS are handled', async () => {
  const malformed = await request('/auth/register', { rawBody: '{"name":' });
  const wrongType = await request('/auth/register', {
    rawBody: '{}',
    contentType: 'text/plain',
  });
  const oversized = await request('/auth/register', {
    rawBody: JSON.stringify({
      name: 'x'.repeat(1_000_001),
      email: 'large@example.com',
      password: 'password123',
    }),
  });
  const missing = await request('/does-not-exist');
  const options = await request('/auth/register', { method: 'OPTIONS' });

  assert.equal(malformed.status, 400);
  assert.equal(typeof malformed.body.error, 'string');
  assert.equal(wrongType.status, 400);
  assert.equal(oversized.status, 413);
  assert.equal(typeof oversized.body.error, 'string');
  assert.equal(missing.status, 404);
  assert.equal(options.status, 204);
  assert.equal(options.headers.get('access-control-allow-origin'), '*');
  assert.equal(
    options.headers.get('access-control-allow-methods'),
    'GET, POST, PUT, PATCH, DELETE, OPTIONS'
  );
  assert.equal(
    options.headers.get('access-control-allow-headers'),
    'Content-Type, Authorization, X-API-Key, X-Admin-Token'
  );
});

test('persistent users, tokens, profiles, and sessions survive a server restart', async () => {
  const registered = await register();
  await request('/profile', {
    method: 'PATCH',
    token: registered.tokens.accessToken,
    body: { role: 'Researcher', bio: 'Persistent bio' },
  });
  const session = sessionFixture('persistent-session');
  await request(`/sessions/${session.id}`, {
    method: 'PUT',
    token: registered.tokens.accessToken,
    body: { session },
  });

  await stopServer();
  const persistedRaw = await readFile(dataFile, 'utf8');
  assert.equal(persistedRaw.includes('password123'), false);
  assert.equal(persistedRaw.includes(registered.tokens.accessToken), false);
  assert.equal(persistedRaw.includes(registered.tokens.refreshToken), false);
  assert.equal(persistedRaw.includes('file:///device-only/notes.pdf'), false);

  await startServer();
  const me = await request('/auth/me', { token: registered.tokens.accessToken });
  const profile = await request('/profile', { token: registered.tokens.accessToken });
  const sessions = await request('/sessions', { token: registered.tokens.accessToken });
  const login = await request('/auth/login', {
    body: { email: 'student@example.com', password: 'password123' },
  });

  assert.equal(me.status, 200);
  assert.equal(profile.body.profile.role, 'Researcher');
  assert.equal(profile.body.profile.bio, 'Persistent bio');
  assert.equal(sessions.body.sessions[0].id, session.id);
  assert.equal(login.status, 200);
});

test('existing health, docs, student, assessment, and OpenAPI routes remain available', async () => {
  const health = await request('/health');
  const aliasedHealth = await request('/api/health');
  const docs = await request('/api/docs');
  const openapi = await request('/openapi.json');
  const context = {
    id: 'context-1',
    topic: 'Gravity',
    objectives: 'Explain why objects fall toward Earth.',
    difficulty: 'Beginner',
  };
  const reply = await request('/student/reply', {
    body: { session: context, messages: [] },
  });
  const assessment = await request('/api/assessment/evaluate', {
    body: {
      session: context,
      messages: [
        {
          id: 'message-1',
          sender: 'user',
          text: 'Gravity attracts objects toward Earth, for example a dropped ball falls down.',
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
    },
  });

  assert.equal(health.status, 200);
  assert.equal(health.body.ok, true);
  assert.equal(aliasedHealth.status, 200);
  assert.equal(docs.status, 200);
  assert.match(docs.body, /SwaggerUIBundle/);
  assert.equal(openapi.status, 200);
  assert.equal(openapi.body.info.version, '0.6.1');
  assert.equal(openapi.body.components.securitySchemes.bearerAuth.scheme, 'bearer');
  assert.equal(openapi.body.components.securitySchemes.apiKeyAuth.name, 'X-API-Key');
  assert.equal(
    openapi.body.components.securitySchemes.adminTokenAuth.name,
    'X-Admin-Token'
  );
  for (const path of [
    '/auth/register',
    '/auth/login',
    '/auth/refresh',
    '/auth/logout',
    '/auth/me',
    '/profile',
    '/sessions',
    '/sessions/{id}',
    '/student/reply',
    '/assessment/evaluate',
    '/admin/api-keys',
    '/admin/api-keys/{id}',
    '/v1/usage',
    '/v1/sessions',
    '/v1/sessions/{id}',
    '/v1/sessions/{id}/reply',
    '/integrations/ruas/status',
    '/integrations/ruas/study-cases',
    '/integrations/ruas/certifications',
    '/integrations/ruas/certifications/retry',
    '/integrations/traintracker/exercises',
    '/integrations/traintracker/exercises/{exerciseId}',
    '/integrations/traintracker/outdoor-advice',
    '/v1/sessions/{id}/complete',
    '/v1/sessions/{id}/cancel',
    '/v1/student/reply',
    '/v1/assessment/evaluate',
  ]) {
    assert(openapi.body.paths[path], `Missing OpenAPI path ${path}`);
  }
  assert.deepEqual(
    openapi.body.paths['/sessions'].get.parameters.map((parameter: { name: string }) => parameter.name).sort(),
    ['limit', 'offset', 'summary']
  );
  assert(openapi.body.paths['/sessions/{id}'].delete.responses['200']);
  assert(openapi.body.paths['/sessions/{id}'].delete.responses['401']);
  assert(openapi.body.paths['/sessions/{id}'].delete.responses['404']);
  assert.equal(reply.status, 200);
  assert.equal(typeof reply.body.text, 'string');
  assert.equal(reply.body.replyType, 'clarify');
  assert.equal(assessment.status, 200);
  for (const key of [
    'overall',
    'conceptualAccuracy',
    'completeness',
    'clarity',
    'useOfExamples',
  ]) {
    assert.equal(Number.isFinite(assessment.body[key]), true);
  }
});

test('profile and session routes reject unauthenticated or invalid bearer requests', async () => {
  const session = sessionFixture('auth-guard-session');
  const checks = [
    request('/profile'),
    request('/api/profile'),
    request('/profile', {
      method: 'PATCH',
      body: { name: 'No Auth' },
    }),
    request('/profile', {
      headers: { Authorization: 'Bearer short' },
    }),
    request('/profile', {
      headers: { Authorization: 'Bearer not-a-valid-access-token-123456' },
    }),
    request('/sessions'),
    request('/api/sessions'),
    request(`/sessions/${session.id}`),
    request(`/sessions/${session.id}`, {
      method: 'PUT',
      body: { session },
    }),
  ];

  const responses = await Promise.all(checks);
  for (const response of responses) {
    assert.equal(response.status, 401);
    assert.equal(typeof response.body.error, 'string');
  }
});

test('student reply and assessment endpoints reject invalid payloads with 400', async () => {
  const validContext = {
    id: 'ctx-invalid-check',
    topic: 'Fotosintesis',
    objectives: 'Menjelaskan peran cahaya dan klorofil.',
    difficulty: 'Beginner',
  };

  const invalidRequests = [
    request('/student/reply', { body: {} }),
    request('/student/reply', { body: { session: validContext } }),
    request('/student/reply', {
      body: {
        session: { ...validContext, difficulty: 'Expert' },
        messages: [],
      },
    }),
    request('/student/reply', {
      body: {
        session: validContext,
        messages: [{ id: 'm1', sender: 'bot', text: 'hi', createdAt: '2026-12-01T10:00:00.000Z' }],
      },
    }),
    request('/assessment/evaluate', { body: {} }),
    request('/assessment/evaluate', {
      body: {
        session: { ...validContext, topic: '   ' },
        messages: [],
      },
    }),
    request('/assessment/evaluate', {
      body: {
        session: validContext,
        messages: [{ id: 'm1', sender: 'user', text: 'test', createdAt: 'invalid-date' }],
      },
    }),
  ];

  const responses = await Promise.all(invalidRequests);
  for (const response of responses) {
    assert.equal(response.status, 400);
    assert.equal(typeof response.body.error, 'string');
  }
});

test('resolveDataFilePath ignores blank env values and preserves explicit paths', () => {
  const defaultResolved = resolveDataFilePath(undefined, '');
  const whitespaceResolved = resolveDataFilePath(undefined, '   ');
  const explicitResolved = resolveDataFilePath(dataFile, '');

  assert.match(defaultResolved, /[\\/]server[\\/]data[\\/]lumiseal\.json$/);
  assert.equal(whitespaceResolved, defaultResolved);
  assert.equal(explicitResolved, dataFile);
});

test('admin api-key routes require configured admin token and enforce lifecycle', async () => {
  const unconfigured = await request('/admin/api-keys', {
    headers: { 'X-Admin-Token': 'anything' },
  });
  assert.equal(unconfigured.status, 503);

  await restartServer({ adminToken: 'super-secret-admin-token-12345' });

  const missingToken = await request('/admin/api-keys');
  const wrongToken = await request('/admin/api-keys', {
    headers: { 'X-Admin-Token': 'wrong-token' },
  });
  assert.equal(missingToken.status, 401);
  assert.equal(wrongToken.status, 401);

  const created = await request('/api/admin/api-keys', {
    method: 'POST',
    headers: { 'X-Admin-Token': 'super-secret-admin-token-12345' },
    body: { name: 'RUAS Integration', dailyQuota: 50 },
  });
  assert.equal(created.status, 201);
  const keyId = created.body.apiKey.id as string;
  const rawKey = created.body.apiKey.apiKey as string;
  const webhookSecret = created.body.apiKey.webhookSecret as string;
  assert.match(rawKey, /^ls_live_/);
  assert.match(webhookSecret, /^lsws_/);
  assert.equal(created.body.apiKey.active, true);

  const listed = await request('/admin/api-keys', {
    headers: { 'X-Admin-Token': 'super-secret-admin-token-12345' },
  });
  assert.equal(listed.status, 200);
  assert.equal(listed.body.apiKeys.length, 1);
  assert.equal(listed.body.apiKeys[0].id, keyId);
  assert.equal(listed.body.apiKeys[0].apiKey, undefined);
  assert.equal(listed.body.apiKeys[0].keyHash, undefined);
  assert.equal(listed.body.apiKeys[0].webhookSecret, undefined);

  const usageBeforeRevoke = await request('/v1/usage', {
    headers: { 'X-API-Key': rawKey },
  });
  assert.equal(usageBeforeRevoke.status, 200);

  const revoked = await request(`/admin/api-keys/${encodeURIComponent(keyId)}`, {
    method: 'DELETE',
    headers: { 'X-Admin-Token': 'super-secret-admin-token-12345' },
  });
  assert.equal(revoked.status, 200);
  assert.equal(revoked.body.apiKey.active, false);

  const usageAfterRevoke = await request('/v1/usage', {
    headers: { 'X-API-Key': rawKey },
  });
  assert.equal(usageAfterRevoke.status, 401);
});

test('partner v1 endpoints enforce X-API-Key, daily quota, and WIB midnight reset', async () => {
  let currentNowMs = Date.parse('2026-12-09T16:50:00.000Z'); // 23:50 WIB
  await restartServer({
    adminToken: 'admin-token-quota-test',
    now: () => currentNowMs,
  });

  const missingKey = await request('/v1/usage');
  const badKey = await request('/v1/usage', {
    headers: { 'X-API-Key': 'ls_live_invalid_key_1234567890' },
  });
  assert.equal(missingKey.status, 401);
  assert.equal(badKey.status, 401);

  const created = await request('/admin/api-keys', {
    method: 'POST',
    headers: { 'X-Admin-Token': 'admin-token-quota-test' },
    body: { name: 'Quota Partner', dailyQuota: 2 },
  });
  const apiKey = created.body.apiKey.apiKey as string;

  const usage1 = await request('/v1/usage', {
    headers: { 'X-API-Key': apiKey },
  });
  assert.equal(usage1.status, 200);
  assert.equal(usage1.body.usage.usedToday, 0);
  assert.equal(usage1.body.usage.remainingToday, 2);
  assert.equal(usage1.body.usage.quotaDate, '2026-12-09');

  const reply1 = await request('/api/v1/student/reply', {
    headers: { 'X-API-Key': apiKey },
    body: {
      session: {
        id: 'stateless-1',
        topic: 'Banjir Perkotaan',
        objectives: 'Menjelaskan penyebab banjir dan drainase.',
        difficulty: 'Beginner',
      },
      messages: [],
    },
  });
  assert.equal(reply1.status, 200);
  assert.equal(reply1.headers.get('x-ratelimit-limit'), '2');
  assert.equal(reply1.headers.get('x-ratelimit-remaining'), '1');

  const eval1 = await request('/v1/assessment/evaluate', {
    headers: { 'X-API-Key': apiKey },
    body: {
      session: {
        id: 'stateless-1',
        topic: 'Banjir Perkotaan',
        objectives: 'Menjelaskan penyebab banjir dan drainase.',
        difficulty: 'Beginner',
      },
      messages: [
        {
          id: 'm1',
          sender: 'user',
          text: 'Banjir terjadi karena curah hujan tinggi dan drainase tersumbat, contohnya selokan penuh sampah.',
          createdAt: '2026-12-09T16:50:00.000Z',
        },
      ],
    },
  });
  assert.equal(eval1.status, 200);
  assert.equal(eval1.headers.get('x-ratelimit-remaining'), '0');

  // Usage check never consumes quota, even when remaining is 0
  const usageEmpty = await request('/v1/usage', {
    headers: { 'X-API-Key': apiKey },
  });
  assert.equal(usageEmpty.status, 200);
  assert.equal(usageEmpty.body.usage.remainingToday, 0);

  const exceeded = await request('/v1/sessions', {
    headers: { 'X-API-Key': apiKey },
    body: { topic: 'Topik Over Quota', objectives: 'Harus ditolak 429' },
  });
  assert.equal(exceeded.status, 429);
  assert.equal(exceeded.headers.get('x-ratelimit-remaining'), '0');
  assert(Number(exceeded.headers.get('retry-after')) >= 1);

  // Advance across midnight WIB (17:05 UTC = 00:05 WIB next day)
  currentNowMs = Date.parse('2026-12-09T17:05:00.000Z');
  const afterResetUsage = await request('/v1/usage', {
    headers: { 'X-API-Key': apiKey },
  });
  assert.equal(afterResetUsage.status, 200);
  assert.equal(afterResetUsage.body.usage.quotaDate, '2026-12-10');
  assert.equal(afterResetUsage.body.usage.usedToday, 0);
  assert.equal(afterResetUsage.body.usage.remainingToday, 2);

  const afterResetCreate = await request('/v1/sessions', {
    headers: { 'X-API-Key': apiKey },
    body: { topic: 'Topik Hari Baru', objectives: 'Berhasil setelah reset WIB' },
  });
  assert.equal(afterResetCreate.status, 201);
});

test('partner managed session lifecycle, RUAS misconception codes, isolation, and HMAC webhook', async () => {
  let currentNowMs = Date.parse('2026-12-09T10:00:00.000Z');
  const deliveries: { url: string; headers: Record<string, string>; rawBody: string }[] = [];

  await restartServer({
    adminToken: 'admin-token-sessions',
    publicUrl: 'https://navyseal.stei.site',
    now: () => currentNowMs,
    webhookFetch: async (input, init) => {
      const headersRecord: Record<string, string> = {};
      if (init?.headers && typeof init.headers === 'object') {
        for (const [k, v] of Object.entries(init.headers as Record<string, string>)) {
          headersRecord[k.toLowerCase()] = String(v);
        }
      }
      deliveries.push({
        url: String(input),
        headers: headersRecord,
        rawBody: String(init?.body ?? ''),
      });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });

  const keyARes = await request('/admin/api-keys', {
    method: 'POST',
    headers: { 'X-Admin-Token': 'admin-token-sessions' },
    body: { name: 'RUAS' },
  });
  const keyBRes = await request('/admin/api-keys', {
    method: 'POST',
    headers: { 'X-Admin-Token': 'admin-token-sessions' },
    body: { name: 'Other Group' },
  });
  const keyA = keyARes.body.apiKey.apiKey as string;
  const webhookSecretA = keyARes.body.apiKey.webhookSecret as string;
  const keyB = keyBRes.body.apiKey.apiKey as string;

  const created = await request('/api/v1/sessions', {
    headers: { 'X-API-Key': keyA },
    body: {
      participantRef: 'ruas-user-42',
      guideVersion: 'v1.0',
      guidePdfUrl: 'https://antislop.stei.fun/panduan.pdf',
      keyConcepts: ['incident_type', 'severity'],
      callbackUrl: 'https://antislop-int.stei.fun/api/webhooks/lumiseal',
      expiresInMinutes: 30,
    },
  });
  assert.equal(created.status, 201);
  const sessionId = created.body.session.id as string;
  assert.equal(created.body.session.status, 'pending');
  assert.equal(created.body.session.score, null);
  assert.deepEqual(created.body.session.misconceptionCodes, []);
  assert.equal(created.body.session.hasCallback, true);
  assert.match(created.body.session.sessionUrl, /^https:\/\/navyseal\.stei\.site\/partner-session\/psess_/);

  // Key B cannot see or mutate Key A's session
  const isolatedGet = await request(`/v1/sessions/${sessionId}`, {
    headers: { 'X-API-Key': keyB },
  });
  const isolatedList = await request('/v1/sessions', {
    headers: { 'X-API-Key': keyB },
  });
  assert.equal(isolatedGet.status, 404);
  assert.equal(isolatedList.status, 200);
  assert.equal(isolatedList.body.sessions.length, 0);

  // Explain incident_type only, omit severity so severity stays in misconceptionCodes
  const replyRes = await request(`/v1/sessions/${sessionId}/reply`, {
    headers: { 'X-API-Key': keyA },
    body: {
      text: 'Dalam panduan RUAS, jenis kejadian dibagi menjadi flood, traffic, dan obstacle misalnya genangan air di jalan.',
    },
  });
  assert.equal(replyRes.status, 200);
  assert.equal(replyRes.body.session.messages.length, 2);
  assert.equal(replyRes.body.reply.replyType.length > 0, true);

  const completed = await request(`/v1/sessions/${sessionId}/complete`, {
    method: 'POST',
    headers: { 'X-API-Key': keyA },
  });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.session.status, 'completed');
  assert.equal(typeof completed.body.session.score, 'number');
  assert.deepEqual(completed.body.session.misconceptionCodes, ['severity']);
  assert.equal(completed.body.webhookDelivery.attempted, true);
  assert.equal(completed.body.webhookDelivery.ok, true);
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].url, 'https://antislop-int.stei.fun/api/webhooks/lumiseal');
  assert.equal(deliveries[0].headers['x-lumiseal-event'], 'session.completed');

  const expectedSig = signWebhookPayload(deliveries[0].rawBody, webhookSecretA);
  const actualSig = deliveries[0].headers['x-lumiseal-signature'];
  assert.equal(
    timingSafeEqual(Buffer.from(actualSig), Buffer.from(expectedSig)),
    true
  );

  // Idempotent second complete does not send duplicate webhook
  const completedAgain = await request(`/v1/sessions/${sessionId}/complete`, {
    method: 'POST',
    headers: { 'X-API-Key': keyA },
  });
  assert.equal(completedAgain.status, 200);
  assert.equal(deliveries.length, 1);

  // Completed session rejects reply and cancel
  const replyAfterDone = await request(`/v1/sessions/${sessionId}/reply`, {
    headers: { 'X-API-Key': keyA },
    body: { text: 'Tambahan terlambat' },
  });
  const cancelAfterDone = await request(`/v1/sessions/${sessionId}/cancel`, {
    method: 'POST',
    headers: { 'X-API-Key': keyA },
  });
  assert.equal(replyAfterDone.status, 409);
  assert.equal(cancelAfterDone.status, 409);

  // Create a second session to verify cancel + expiry behavior
  const session2 = await request('/v1/sessions', {
    headers: { 'X-API-Key': keyA },
    body: { topic: 'Uji Cancel', objectives: 'Uji pembatalan', expiresInMinutes: 10 },
  });
  const s2Id = session2.body.session.id as string;
  const cancelled = await request(`/v1/sessions/${s2Id}/cancel`, {
    method: 'POST',
    headers: { 'X-API-Key': keyA },
  });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.session.status, 'cancelled');

  const replyCancelled = await request(`/v1/sessions/${s2Id}/reply`, {
    headers: { 'X-API-Key': keyA },
    body: { text: 'Halo' },
  });
  assert.equal(replyCancelled.status, 409);

  // Create a third session and advance clock past expiry
  const session3 = await request('/v1/sessions', {
    headers: { 'X-API-Key': keyA },
    body: { topic: 'Uji Expired', objectives: 'Uji kedaluwarsa', expiresInMinutes: 5 },
  });
  const s3Id = session3.body.session.id as string;
  currentNowMs += 6 * 60_000;
  const replyExpired = await request(`/v1/sessions/${s3Id}/reply`, {
    headers: { 'X-API-Key': keyA },
    body: { text: 'Terlambat' },
  });
  const completeExpired = await request(`/v1/sessions/${s3Id}/complete`, {
    method: 'POST',
    headers: { 'X-API-Key': keyA },
  });
  assert.equal(replyExpired.status, 409);
  assert.equal(completeExpired.status, 409);
});

test('JsonStore loads legacy v0.3.0 data without apiKeys/partnerSessions and supports CLI key management', async () => {
  await stopServer();
  await writeFile(
    dataFile,
    JSON.stringify({
      version: 1,
      users: [],
      accessTokens: [],
      refreshTokens: [],
      sessions: [],
    }),
    'utf8'
  );

  const stdout: string[] = [];
  const stderr: string[] = [];
  const io = {
    stdout: (line: string) => stdout.push(line),
    stderr: (line: string) => stderr.push(line),
  };

  const createExit = await runApiKeysCli(
    ['create', '--name', 'CLI Partner', '--quota', '250', '--data-file', dataFile],
    io
  );
  assert.equal(createExit, 0, stderr.join('\n'));
  const apiKeyLine = stdout.find((line) => line.startsWith('API Key:'));
  const idLine = stdout.find((line) => line.startsWith('ID:'));
  assert(apiKeyLine && idLine);
  const rawKey = apiKeyLine.replace('API Key:', '').trim();
  const keyId = idLine.replace('ID:', '').trim();

  const listStdout: string[] = [];
  const listExit = await runApiKeysCli(
    ['list', '--data-file', dataFile],
    { stdout: (line) => listStdout.push(line), stderr: (line) => stderr.push(line) }
  );
  assert.equal(listExit, 0);
  assert.match(listStdout.join('\n'), /CLI Partner/);

  await startServer();
  const usageRes = await request('/v1/usage', {
    headers: { 'X-API-Key': rawKey },
  });
  assert.equal(usageRes.status, 200);
  assert.equal(usageRes.body.usage.dailyQuota, 250);

  const revokeExit = await runApiKeysCli(
    ['revoke', keyId, '--data-file', dataFile],
    io
  );
  assert.equal(revokeExit, 0);

  await restartServer();
  const afterRevoke = await request('/v1/usage', {
    headers: { 'X-API-Key': rawKey },
  });
  assert.equal(afterRevoke.status, 401);

  const stored = JSON.parse(await readFile(dataFile, 'utf8'));
  assert.equal(stored.apiKeys.length, 1);
  assert.equal(Array.isArray(stored.partnerSessions), true);
});

test('RUAS integration: status, study-cases caching/stale/degraded, and scope mismatch handling', async () => {
  await stopServer();
  let currentNowMs = Date.parse('2026-12-10T03:00:00.000Z');
  let mode: 'live' | 'fail' = 'live';
  const calls: string[] = [];

  const mockRuasFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    calls.push(url);
    const headers = (init?.headers ?? {}) as Record<string, string>;

    if (url.endsWith('/developer/usage')) {
      assert.equal(headers['X-API-Key'], 'ruas_test_integration_key');
      return new Response(
        JSON.stringify({
          name: 'NavySeal',
          kind: 'integrasi',
          scopes: ['certifications:write'],
          daily_quota: 10000,
          requests_today: 0,
          remaining_today: 10000,
          total_requests: 0,
          last_used_at: null,
          resets_at: '2026-12-11T00:00:00+07:00',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.endsWith('/credibility/guide')) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'CONTRACT_UNAVAILABLE',
            message: 'The certification guide is not configured yet.',
          },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (mode === 'fail') {
      return new Response(
        JSON.stringify({ error: { code: 'internal', message: 'Upstream down' } }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/incidents')) {
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 'inc-1',
              incident_type: 'flood',
              severity: 'medium',
              latitude: -6.8929,
              longitude: 107.6306,
              location_label: 'Jalan Batik Ayu No. 30, Bandung',
              status: 'confirmed',
              report_count: 2,
              ongoing_accounts: 3,
              created_at: '2026-12-09T11:40:32Z',
              distance_meters: 1200,
            },
          ],
          limit: 10,
          offset: 0,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/environment/weather')) {
      return new Response(
        JSON.stringify({
          latitude: -6.9,
          longitude: 107.6,
          at: '2026-12-10T03:00:00Z',
          temperature_c: 24.5,
          precipitation_mm: 1.2,
          precipitation_probability: 40,
          weather_code: 3,
          wind_speed_kmh: 5.0,
          source: 'Open-Meteo',
          fetched_at: '2026-12-10T03:00:00Z',
          stale: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/road-risks')) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'forbidden',
            message: 'This API key does not include the required scope.',
          },
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response('{}', { status: 404 });
  };

  await startServer({
    now: () => currentNowMs,
    ruasFetch: mockRuasFetch,
    ruasConfig: {
      baseUrl: 'https://antislop.stei.fun/api',
      integrationApiKey: 'ruas_test_integration_key',
      riskApiKey: 'ruas_test_integration_key',
      cacheTtlMs: 300_000,
      timeoutMs: 2000,
    },
  });

  // 1. Requires Bearer token
  const unauthStatus = await request('/integrations/ruas/status');
  assert.equal(unauthStatus.status, 401);

  const auth = await register('ruas-tester@example.com');

  // 2. Status parses usage + handles 503 CONTRACT_UNAVAILABLE on guide cleanly
  const statusRes = await request('/integrations/ruas/status', {
    token: auth.tokens.accessToken,
  });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.integrationUsage.name, 'NavySeal');
  assert.deepEqual(statusRes.body.integrationUsage.scopes, ['certifications:write']);
  assert.equal(statusRes.body.guide.configured, false);

  // 3. Live study cases with 403 risk scope warning handled gracefully
  const liveRes = await request('/integrations/ruas/study-cases?lat=-6.9147&lon=107.6098&radius=5000', {
    token: auth.tokens.accessToken,
  });
  assert.equal(liveRes.status, 200);
  assert.equal(liveRes.body.source, 'live');
  assert.equal(liveRes.body.stale, false);
  assert.equal(liveRes.body.riskApiAvailable, false);
  assert.equal(liveRes.body.incidents.length, 1);
  assert.equal(liveRes.body.studyCases.length, 2);
  assert.equal(liveRes.body.weather.temperatureC, 24.5);
  assert(
    liveRes.body.warnings.some((w: string) => w.includes('risk:read')),
    JSON.stringify(liveRes.body.warnings)
  );

  // 4. Second call within TTL hits cache without calling upstream again
  const callsAfterLive = calls.length;
  const cachedRes = await request('/integrations/ruas/study-cases?lat=-6.9147&lon=107.6098&radius=5000', {
    token: auth.tokens.accessToken,
  });
  assert.equal(cachedRes.status, 200);
  assert.equal(cachedRes.body.source, 'cache');
  assert.equal(cachedRes.body.stale, false);
  assert.equal(calls.length, callsAfterLive);

  // 5. After TTL expires and upstream fails, serves stale cache
  currentNowMs += 301_000;
  mode = 'fail';
  const staleRes = await request('/integrations/ruas/study-cases?lat=-6.9147&lon=107.6098&radius=5000', {
    token: auth.tokens.accessToken,
  });
  assert.equal(staleRes.status, 200);
  assert.equal(staleRes.body.source, 'cache');
  assert.equal(staleRes.body.stale, true);
  assert.equal(staleRes.body.incidents.length, 1);

  // 6. New area without cache and upstream failing returns degraded without fake incidents
  const degradedRes = await request('/integrations/ruas/study-cases?lat=-6.9500&lon=107.6380&radius=5000', {
    token: auth.tokens.accessToken,
  });
  assert.equal(degradedRes.status, 200);
  assert.equal(degradedRes.body.source, 'degraded');
  assert.equal(degradedRes.body.stale, true);
  assert.equal(degradedRes.body.incidents.length, 0);
  assert.equal(degradedRes.body.weather, null);
  assert.equal(degradedRes.body.studyCases.length, 1);
  assert.equal(degradedRes.body.studyCases[0].isCertificationPreset, true);
});

test('RUAS certification submit uses authoritative server score, prevents client spoofing, and maps upstream errors', async () => {
  await stopServer();
  let upstreamStatus = 201;
  let capturedSubmitBody: any = null;
  let capturedApiKey = '';

  const mockRuasFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const headers = (init?.headers ?? {}) as Record<string, string>;

    if (url.endsWith('/credibility/guide')) {
      return new Response(
        JSON.stringify({ version: '2026-12', pdf_url: 'https://antislop.stei.fun/guide.pdf' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.endsWith('/credibility/certifications')) {
      capturedApiKey = headers['X-API-Key'] ?? '';
      capturedSubmitBody = JSON.parse(String(init?.body ?? '{}'));

      if (upstreamStatus === 409) {
        return new Response(
          JSON.stringify({ error: { code: 'conflict', message: 'Cooldown 24 jam masih berlaku.' } }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (upstreamStatus === 429) {
        return new Response(
          JSON.stringify({ error: { code: 'rate_limit', message: 'Daily quota exceeded' } }),
          {
            status: 429,
            headers: { 'Content-Type': 'application/json', 'Retry-After': '120' },
          }
        );
      }
      if (upstreamStatus === 401) {
        return new Response(
          JSON.stringify({ error: { code: 'unauthorized', message: 'Invalid key' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          session_id: capturedSubmitBody.session_id,
          user_id: capturedSubmitBody.user_id,
          guide_version: capturedSubmitBody.guide_version,
          score: capturedSubmitBody.score,
          passed: capturedSubmitBody.score >= 75,
          completed_at: '2026-12-10T04:00:00Z',
          tier: capturedSubmitBody.score >= 75 ? 'tersertifikasi' : 'baru',
        }),
        { status: upstreamStatus, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response('{}', { status: 404 });
  };

  await startServer({
    ruasFetch: mockRuasFetch,
    ruasConfig: {
      baseUrl: 'https://antislop.stei.fun/api',
      integrationApiKey: 'ruas_test_integration_key',
    },
  });

  const auth = await register('cert-tester@example.com');
  const activeSession = sessionFixture('ruas-cert-session-1');
  activeSession.topic = 'Panduan Pelaporan Kondisi Jalan RUAS';
  activeSession.messages = [
    {
      id: 'm-1',
      sender: 'user',
      text: 'Jenis kejadian ada flood, traffic, obstacle dengan severity low, medium, high.',
      createdAt: '2026-12-10T03:50:00.000Z',
    },
  ];
  await request(`/sessions/${activeSession.id}`, {
    method: 'PUT',
    token: auth.tokens.accessToken,
    body: { session: activeSession },
  });

  const validRuasUserId = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

  // Rejects invalid UUIDv4
  const badUuid = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: activeSession.id, ruasUserId: 'not-a-uuid' },
  });
  assert.equal(badUuid.status, 400);

  // Rejects active (not completed) session
  const notCompleted = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: activeSession.id, ruasUserId: validRuasUserId },
  });
  assert.equal(notCompleted.status, 409);

  // Complete session with authoritative score = 88
  const completedSession: LearningSession = {
    ...activeSession,
    status: 'completed',
    completedAt: '2026-12-10T03:55:00.000Z',
    assessment: {
      overall: 88,
      conceptualAccuracy: 90,
      completeness: 86,
      clarity: 88,
      useOfExamples: 85,
      misconceptions: [],
      conceptsToImprove: [],
      recommendations: ['Pertahankan contoh laporan.'],
    },
  };
  await request(`/sessions/${completedSession.id}`, {
    method: 'PUT',
    token: auth.tokens.accessToken,
    body: { session: completedSession },
  });

  // Submit certification: server sends stored score 88 (even if client passes extra fields)
  const submitOk = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: {
      sessionId: completedSession.id,
      ruasUserId: validRuasUserId,
      score: 100,
    },
  });
  assert.equal(submitOk.status, 200);
  assert.equal(submitOk.body.status, 'synced');
  assert.equal(capturedApiKey, 'ruas_test_integration_key');
  assert.equal(capturedSubmitBody.score, 88);
  assert.equal(capturedSubmitBody.guide_version, '2026-12');
  assert.deepEqual(capturedSubmitBody.misconceptions, []);
  assert.equal(submitOk.body.certification.passed, true);
  assert.equal(submitOk.body.certification.tier, 'tersertifikasi');
  assert.equal(submitOk.body.session.ruasCertification.score, 88);

  // Idempotent repeat submit returns existing certification without upstream failure
  const idempotentRepeat = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: completedSession.id, ruasUserId: validRuasUserId },
  });
  assert.equal(idempotentRepeat.status, 200);
  assert.equal(idempotentRepeat.body.status, 'synced');

  // PUT /sessions/:id cannot erase or spoof server-recorded ruasCertification
  const spoofAttempt = await request(`/sessions/${completedSession.id}`, {
    method: 'PUT',
    token: auth.tokens.accessToken,
    body: {
      session: {
        ...completedSession,
        ruasCertification: {
          ...submitOk.body.certification,
          score: 100,
        },
      },
    },
  });
  assert.equal(spoofAttempt.status, 200);
  assert.equal(spoofAttempt.body.session.ruasCertification.score, 88);

  // Helper to create additional completed sessions for error mapping tests
  async function createCompletedSession(id: string, userText: string) {
    const s: LearningSession = {
      ...completedSession,
      id,
      messages: [
        {
          id: `msg-${id}`,
          sender: 'user',
          text: userText,
          createdAt: '2026-12-10T03:50:00.000Z',
        },
      ],
    };
    await request(`/sessions/${id}`, {
      method: 'PUT',
      token: auth.tokens.accessToken,
      body: { session: s },
    });
  }

  await createCompletedSession(
    'ruas-cert-session-conflict',
    'Jenis kejadian ada flood, traffic, obstacle saja.'
  );
  upstreamStatus = 409;
  const conflictRes = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: 'ruas-cert-session-conflict', ruasUserId: validRuasUserId },
  });
  assert.equal(conflictRes.status, 409);
  assert.deepEqual(capturedSubmitBody.misconceptions, ['severity']);

  await createCompletedSession(
    'ruas-cert-session-429',
    'Jenis kejadian flood traffic obstacle dengan severity low medium high.'
  );
  upstreamStatus = 429;
  const rateLimitRes = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: 'ruas-cert-session-429', ruasUserId: validRuasUserId },
  });
  assert.equal(rateLimitRes.status, 202);
  assert.equal(rateLimitRes.body.status, 'pending_sync');
  assert.equal(rateLimitRes.headers.get('retry-after'), '120');

  await createCompletedSession(
    'ruas-cert-session-401',
    'Jenis kejadian flood traffic obstacle dengan severity low medium high.'
  );
  upstreamStatus = 401;
  const badCredRes = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: 'ruas-cert-session-401', ruasUserId: validRuasUserId },
  });
  assert.equal(badCredRes.status, 502);
});

test('RUAS account mapping (PATCH /profile) and pending certification outbox survive restart and retry idempotently', async () => {
  await stopServer();
  let currentNowMs = Date.parse('2026-12-10T05:00:00.000Z');
  let upstreamMode: 'down' | 'rate_limit' | 'ok' = 'down';
  let ruasCalls = 0;

  const mockRuasFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/credibility/guide')) {
      return new Response(
        JSON.stringify({ version: '1.0', pdf_url: 'https://antislop.stei.fun/api/credibility/guide/pdf' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/credibility/certifications')) {
      ruasCalls += 1;
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (upstreamMode === 'down') {
        return new Response(
          JSON.stringify({ error: { code: 'unavailable', message: 'Service down' } }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (upstreamMode === 'rate_limit') {
        return new Response(
          JSON.stringify({ error: { code: 'rate_limit', message: 'Too many requests' } }),
          { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '60' } }
        );
      }
      return new Response(
        JSON.stringify({
          session_id: body.session_id,
          user_id: body.user_id,
          guide_version: body.guide_version,
          score: body.score,
          passed: body.score >= 75 && body.misconceptions.length === 0,
          completed_at: '2026-12-10T05:05:00Z',
          tier: body.score >= 75 ? 'tersertifikasi' : 'baru',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('{}', { status: 404 });
  };

  await startServer({
    now: () => currentNowMs,
    ruasFetch: mockRuasFetch,
    ruasConfig: {
      baseUrl: 'https://antislop.stei.fun/api',
      integrationApiKey: 'ruas_test_key',
    },
  });

  const auth = await register('outbox-tester@example.com');
  const ruasUuid = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

  // Invalid UUIDv4 rejected
  const badPatch = await request('/profile', {
    method: 'PATCH',
    token: auth.tokens.accessToken,
    body: { ruasUserId: 'invalid' },
  });
  assert.equal(badPatch.status, 400);

  // Valid UUIDv4 persisted on profile
  const okPatch = await request('/profile', {
    method: 'PATCH',
    token: auth.tokens.accessToken,
    body: { ruasUserId: ruasUuid },
  });
  assert.equal(okPatch.status, 200);
  assert.equal(okPatch.body.profile.ruasUserId, ruasUuid);

  const session: LearningSession = {
    ...sessionFixture('outbox-session-1'),
    topic: 'Panduan Pelaporan Kondisi Jalan RUAS',
    status: 'completed',
    completedAt: '2026-12-10T05:01:00.000Z',
    messages: [
      {
        id: 'm1',
        sender: 'user',
        text: 'Jenis kejadian flood, traffic, obstacle dan tingkat keparahan low, medium, high.',
        createdAt: '2026-12-10T05:00:30.000Z',
      },
    ],
    assessment: {
      overall: 84,
      conceptualAccuracy: 86,
      completeness: 84,
      clarity: 84,
      useOfExamples: 82,
      misconceptions: [],
      conceptsToImprove: [],
      recommendations: ['Bagus.'],
    },
  };
  await request(`/sessions/${session.id}`, {
    method: 'PUT',
    token: auth.tokens.accessToken,
    body: { session },
  });

  // 1. RUAS down -> 202 pending_sync, NOT certified
  const queued = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: session.id, ruasUserId: ruasUuid },
  });
  assert.equal(queued.status, 202);
  assert.equal(queued.body.status, 'pending_sync');
  assert.equal(queued.body.pending.status, 'pending_sync');
  assert.equal(queued.body.pending.attempts, 1);
  assert.equal(queued.body.session.ruasCertification, undefined);
  assert.equal(queued.body.session.ruasCertificationPending.status, 'pending_sync');

  // Restart server and verify profile mapping + pending outbox survive restart
  await restartServer({
    now: () => currentNowMs,
    ruasFetch: mockRuasFetch,
    ruasConfig: {
      baseUrl: 'https://antislop.stei.fun/api',
      integrationApiKey: 'ruas_test_key',
    },
  });

  const meRes = await request('/profile', { token: auth.tokens.accessToken });
  assert.equal(meRes.body.profile.ruasUserId, ruasUuid);

  // 2. Hit 429 -> Retry-After cooldown enforced
  upstreamMode = 'rate_limit';
  const rateRes = await request('/integrations/ruas/certifications/retry', {
    token: auth.tokens.accessToken,
    body: { sessionId: session.id },
  });
  assert.equal(rateRes.status, 200);
  assert.equal(rateRes.body.pending, 1);
  assert.equal(rateRes.body.synced, 0);

  const callsDuringCooldown = ruasCalls;
  const blockedSubmit = await request('/integrations/ruas/certifications', {
    token: auth.tokens.accessToken,
    body: { sessionId: session.id, ruasUserId: ruasUuid },
  });
  assert.equal(blockedSubmit.status, 429);
  assert.equal(ruasCalls, callsDuringCooldown);

  // 3. Advance clock past Retry-After and recover RUAS -> retry succeeds
  currentNowMs += 61_000;
  upstreamMode = 'ok';
  const recovered = await request('/integrations/ruas/certifications/retry', {
    token: auth.tokens.accessToken,
    body: { sessionId: session.id },
  });
  assert.equal(recovered.status, 200);
  assert.equal(recovered.body.synced, 1);
  assert.equal(recovered.body.sessions[0].ruasCertification.passed, true);
  assert.equal(recovered.body.sessions[0].ruasCertification.tier, 'tersertifikasi');
  assert.equal(recovered.body.sessions[0].ruasCertificationPending, undefined);

  // 4. Unlink ruasUserId via PATCH /profile
  const unlinkRes = await request('/profile', {
    method: 'PATCH',
    token: auth.tokens.accessToken,
    body: { ruasUserId: null },
  });
  assert.equal(unlinkRes.status, 200);
  assert.equal(unlinkRes.body.profile.ruasUserId, undefined);
});

test('TrainTracker catalog ETag/304/stale cache, exercise detail normalization, and outdoor advice', async () => {
  await stopServer();
  let currentNowMs = Date.parse('2026-12-10T06:00:00.000Z');
  let ttMode: 'live' | 'not_modified' | 'down' | 'rate_limit' = 'live';
  let ruasMode: 'live' | 'down' = 'live';
  let bundleCalls = 0;
  let lastIfNoneMatch = '';

  const benchPress = {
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
        'Berbaring, mata tepat di bawah bar.',
        'Dorong bar ke atas tanpa mengangkat pinggul.',
      ],
      mistakes: ['Bar dipantulkan dari dada.'],
      easier: 'Dumbbell Floor Press',
      harder: 'Paused Bench Press',
    },
  };

  const runWalk = {
    id: 'run_walk',
    sport: 'running',
    focus: 'aerobic',
    name: 'Run-Walk (lari-jalan)',
    kind: 'run',
    equipment: 'none',
    locations: ['outdoor', 'gym'],
    level: 'beginner',
    stress: ['knee'],
    dose: '1 menit lari / 2 menit jalan',
    cue: 'Cara paling aman memulai lari.',
    pattern: 'run',
    metric: 'run',
    guide: {
      muscles: 'Jantung-paru',
      steps: ['Jalan cepat 5 menit.', 'Lari pelan 1 menit.'],
      mistakes: ['Lari terlalu cepat.'],
      easier: '30 detik lari',
      harder: '3 menit lari',
    },
  };

  const homeJump = {
    id: 'home_shadow_box',
    sport: 'gym',
    focus: 'aerobic',
    name: 'Indoor Marching & Shadow Box',
    kind: 'conditioning',
    equipment: 'none',
    locations: ['home', 'gym'],
    level: 'beginner',
    stress: [],
    dose: '3x2 menit',
    cue: 'Jaga ritme napas tetap stabil.',
    pattern: 'cardio',
    metric: 'duration',
    guide: {
      muscles: 'Jantung-paru, bahu',
      steps: ['Berdiri selebar bahu, gerak ritmis 2 menit.'],
      mistakes: ['Menahan napas.'],
      easier: 'Marching di tempat',
      harder: 'Tambah tempo 20%',
    },
  };

  const mockTtFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const headers = (init?.headers ?? {}) as Record<string, string>;

    if (ttMode === 'rate_limit') {
      return new Response(
        JSON.stringify({ message: 'Too many requests' }),
        { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '45' } }
      );
    }
    if (ttMode === 'down') {
      return new Response('Upstream unavailable', { status: 503 });
    }

    if (url.endsWith('/catalog/bundle')) {
      bundleCalls += 1;
      lastIfNoneMatch = headers['If-None-Match'] ?? '';
      if (ttMode === 'not_modified' && lastIfNoneMatch === '"tt-etag-v1"') {
        return new Response(null, { status: 304, headers: { ETag: '"tt-etag-v1"' } });
      }
      return new Response(
        JSON.stringify({ exercises: [benchPress, runWalk, homeJump], articles: [] }),
        { status: 200, headers: { 'Content-Type': 'application/json', ETag: '"tt-etag-v1"' } }
      );
    }

    if (url.endsWith('/catalog/exercises/gym_bench_press')) {
      return new Response(JSON.stringify({ exercise: benchPress }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/catalog/exercises/run_walk')) {
      return new Response(JSON.stringify({ exercise: runWalk }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
  };

  const mockRuasFetch: typeof fetch = async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (ruasMode === 'down') {
      return new Response('{}', { status: 503 });
    }
    if (url.includes('/environment/weather')) {
      return new Response(
        JSON.stringify({
          latitude: -6.9147,
          longitude: 107.6098,
          at: '2026-12-10T06:00:00Z',
          temperature_c: 22.0,
          precipitation_mm: 8.5,
          precipitation_probability: 85,
          wind_speed_kmh: 18,
          source: 'Open-Meteo',
          fetched_at: '2026-12-10T06:00:00Z',
          stale: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('/road-risks')) {
      return new Response(
        JSON.stringify({
          latitude: -6.9147,
          longitude: 107.6098,
          radius_meters: 2000,
          at: '2026-12-10T06:00:00Z',
          risk_score: 7.8,
          risk_level: 'Tinggi',
          incident_risk: 6.5,
          weather_risk: 8.2,
          reasons: ['Hujan deras dan genangan air terdeteksi'],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('{}', { status: 404 });
  };

  await startServer({
    now: () => currentNowMs,
    trainTrackerFetch: mockTtFetch,
    trainTrackerConfig: { cacheTtlMs: 2_700_000, timeoutMs: 2000 },
    ruasFetch: mockRuasFetch,
    ruasConfig: { riskApiKey: 'ruas_mitra_key', cacheTtlMs: 300_000 },
  });

  const auth = await register('tt-tester@example.com');

  // 1. Live fetch populates ETag + cache
  const catalog1 = await request('/integrations/traintracker/exercises', {
    token: auth.tokens.accessToken,
  });
  assert.equal(catalog1.status, 200);
  assert.equal(catalog1.body.source, 'live');
  assert.equal(catalog1.body.stale, false);
  assert.equal(catalog1.body.etag, '"tt-etag-v1"');
  assert.equal(catalog1.body.exercises.length, 3);
  assert.equal(bundleCalls, 1);

  // 2. Within TTL uses memory cache
  const catalog2 = await request('/integrations/traintracker/exercises?sport=gym&q=bench', {
    token: auth.tokens.accessToken,
  });
  assert.equal(catalog2.status, 200);
  assert.equal(catalog2.body.source, 'cache');
  assert.equal(catalog2.body.exercises.length, 1);
  assert.equal(bundleCalls, 1);

  // 3. After TTL expires, sends If-None-Match and refreshes on 304 Not Modified
  currentNowMs += 2_701_000;
  ttMode = 'not_modified';
  const catalog3 = await request('/integrations/traintracker/exercises', {
    token: auth.tokens.accessToken,
  });
  assert.equal(catalog3.status, 200);
  assert.equal(catalog3.body.source, 'live');
  assert.equal(lastIfNoneMatch, '"tt-etag-v1"');

  // 4. Exercise detail maps preset & reference fields
  const detailRes = await request('/integrations/traintracker/exercises/gym_bench_press', {
    token: auth.tokens.accessToken,
  });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.sessionPreset.topic, 'Teknik Barbell Bench Press');
  assert.equal(detailRes.body.sessionPreset.difficulty, 'Beginner');
  assert.deepEqual(detailRes.body.reference.keyPoints, benchPress.guide.steps);
  assert.deepEqual(detailRes.body.reference.commonMistakes, benchPress.guide.mistakes);
  assert.equal(detailRes.body.reference.easier, 'Dumbbell Floor Press');
  assert.equal(detailRes.body.reference.harder, 'Paused Bench Press');

  // 5. Unknown ID returns 404
  const notFoundRes = await request('/integrations/traintracker/exercises/unknown_move', {
    token: auth.tokens.accessToken,
  });
  assert.equal(notFoundRes.status, 404);

  // 6. Priority 3 Outdoor Advice: heavy rain + high road risk -> disarankan_indoor + indoor alternatives
  const outdoorRes = await request(
    '/integrations/traintracker/outdoor-advice?exerciseId=run_walk&lat=-6.9147&lon=107.6098&radius=2000',
    { token: auth.tokens.accessToken }
  );
  assert.equal(outdoorRes.status, 200);
  assert.equal(outdoorRes.body.isOutdoor, true);
  assert.equal(outdoorRes.body.safetyLevel, 'disarankan_indoor');
  assert.equal(outdoorRes.body.basedOn, 'weather+road-risk');
  assert.equal(outdoorRes.body.indoorAlternatives.length >= 1, true);
  assert.equal(outdoorRes.body.indoorAlternatives[0].id, 'home_shadow_box');

  // 6b. Outdoor advice when RUAS is unavailable -> tidak_diketahui without fabricating weather
  ruasMode = 'down';
  const outdoorDownRes = await request(
    '/integrations/traintracker/outdoor-advice?exerciseId=run_walk&lat=-6.9500&lon=107.6380&radius=2000',
    { token: auth.tokens.accessToken }
  );
  assert.equal(outdoorDownRes.status, 200);
  assert.equal(outdoorDownRes.body.safetyLevel, 'tidak_diketahui');
  assert.equal(outdoorDownRes.body.basedOn, 'unavailable');
  assert.equal(outdoorDownRes.body.weather, null);
  assert.equal(outdoorDownRes.body.indoorAlternatives.length >= 1, true);

  // 7. After TTL expires and TrainTracker goes down, returns stale cache with warning
  currentNowMs += 2_701_000;
  ttMode = 'down';
  const staleRes = await request('/integrations/traintracker/exercises', {
    token: auth.tokens.accessToken,
  });
  assert.equal(staleRes.status, 200);
  assert.equal(staleRes.body.source, 'cache');
  assert.equal(staleRes.body.stale, true);
  assert.match(staleRes.body.warnings[0], /Data mungkin kedaluwarsa/);

  // 8. Detail falls back to cached bundle when upstream down
  const staleDetail = await request('/integrations/traintracker/exercises/gym_bench_press', {
    token: auth.tokens.accessToken,
  });
  assert.equal(staleDetail.status, 200);
  assert.equal(staleDetail.body.stale, true);

  // 9. Fresh server with empty cache & 429 forwards Retry-After (never fabricates exercises)
  await stopServer();
  ttMode = 'rate_limit';
  await startServer({
    now: () => currentNowMs,
    trainTrackerFetch: mockTtFetch,
    trainTrackerConfig: { cacheTtlMs: 2_700_000, timeoutMs: 2000 },
  });
  const auth2 = await register('tt-rate@example.com');
  const rateLimitTt = await request('/integrations/traintracker/exercises', {
    token: auth2.tokens.accessToken,
  });
  assert.equal(rateLimitTt.status, 429);
  assert.equal(rateLimitTt.headers.get('retry-after'), '45');
});
