import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, test } from 'node:test';
import { createServer } from '../index.ts';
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

async function startServer(): Promise<void> {
  server = createServer({ dataFile });
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server?.once('listening', resolve);
    server?.once('error', reject);
  });
  const address = server.address();
  assert(address && typeof address === 'object');
  baseUrl = `http://127.0.0.1:${address.port}`;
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
    'GET, POST, PUT, PATCH, OPTIONS'
  );
  assert.equal(
    options.headers.get('access-control-allow-headers'),
    'Content-Type, Authorization'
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
  assert.equal(openapi.body.info.version, '0.3.0');
  assert.equal(openapi.body.components.securitySchemes.bearerAuth.scheme, 'bearer');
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
  ]) {
    assert(openapi.body.paths[path], `Missing OpenAPI path ${path}`);
  }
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
