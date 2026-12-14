import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, test } from 'node:test';
import { createServer } from '../index.ts';
import { compactDatabase, JsonStore } from '../store.ts';
import type {
  AuthUser,
  Database,
  LearningSession,
  PartnerSessionRecord,
  StoredRuasCertificationOutboxItem,
  StoredSession,
  Tokens,
} from '../types.ts';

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
  tempDir = await mkdtemp(join(tempRoot, 'optimization-test-'));
  dataFile = join(tempDir, 'lumiseal.json');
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

async function restartServer(): Promise<void> {
  await stopServer();
  await startServer();
}

async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
  } = {}
): Promise<TestResponse> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let body: any = text;
  if (response.headers.get('content-type')?.includes('application/json')) {
    body = text ? JSON.parse(text) : undefined;
  }
  return { status: response.status, body, headers: response.headers };
}

async function register(email: string): Promise<AuthResult> {
  const response = await request('/auth/register', {
    body: { name: 'Isolated Test User', email, password: 'dummy-password-123' },
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body as AuthResult;
}

function emptyDatabase(): Database {
  return {
    version: 1,
    users: [],
    accessTokens: [],
    refreshTokens: [],
    sessions: [],
    apiKeys: [],
    partnerSessions: [],
    ruasCertificationOutbox: [],
  };
}

function learningSession(
  id: string,
  createdAt: string,
  messageCount = 1
): LearningSession {
  return {
    id,
    topic: `Dummy topic ${id}`,
    objectives: 'Exercise isolated backend retention behavior.',
    difficulty: 'Beginner',
    documents: [],
    messages: Array.from({ length: messageCount }, (_, index) => ({
      id: `message-${String(index).padStart(3, '0')}`,
      sender: 'user',
      text: `Dummy message ${index}`,
      createdAt,
    })),
    status: 'active',
    createdAt,
  };
}

function storedSession(
  userId: string,
  id: string,
  createdAt: string,
  messageCount = 1
): StoredSession {
  return { userId, session: learningSession(id, createdAt, messageCount) };
}

function partnerSession(
  id: string,
  status: PartnerSessionRecord['status'],
  updatedAt: string
): PartnerSessionRecord {
  return {
    id,
    partnerKeyId: 'dummy-partner-key',
    topic: `Dummy partner topic ${id}`,
    objectives: 'Exercise isolated partner retention behavior.',
    difficulty: 'Beginner',
    keyConcepts: [],
    status,
    expiresAt: updatedAt,
    createdAt: updatedAt,
    updatedAt,
    messages: [],
    misconceptionCodes: [],
  };
}

function outboxItem(
  index: number,
  updatedAt: string
): StoredRuasCertificationOutboxItem {
  return {
    userId: 'dummy-user',
    sessionId: `dummy-session-${index}`,
    ruasUserId: 'dummy-ruas-user',
    guideVersion: 'dummy-guide-v1',
    score: 80,
    misconceptionCodes: [],
    status: index % 2 === 0 ? 'pending_sync' : 'conflict',
    attempts: 1,
    lastError: 'Dummy isolated failure',
    createdAt: updatedAt,
    updatedAt,
  };
}

test('compactDatabase removes expired access tokens and expired or revoked refresh tokens', () => {
  const now = Date.now();
  const future = new Date(now + 60_000).toISOString();
  const past = new Date(now - 60_000).toISOString();
  const data = emptyDatabase();
  data.accessTokens = [
    { tokenHash: 'dummy-access-valid', userId: 'user-a', expiresAt: future },
    { tokenHash: 'dummy-access-expired', userId: 'user-a', expiresAt: past },
  ];
  data.refreshTokens = [
    { tokenHash: 'dummy-refresh-valid', userId: 'user-a', expiresAt: future },
    { tokenHash: 'dummy-refresh-expired', userId: 'user-a', expiresAt: past },
    {
      tokenHash: 'dummy-refresh-revoked',
      userId: 'user-a',
      expiresAt: future,
      revokedAt: past,
    },
  ];

  const compacted = compactDatabase(data);

  assert.deepEqual(
    compacted.accessTokens.map((record) => record.tokenHash),
    ['dummy-access-valid']
  );
  assert.deepEqual(
    compacted.refreshTokens.map((record) => record.tokenHash),
    ['dummy-refresh-valid']
  );
  assert.equal(data.accessTokens.length, 2, 'the input fixture must not be mutated');
  assert.equal(data.refreshTokens.length, 3, 'the input fixture must not be mutated');
});

test('compactDatabase keeps 50 newest sessions per user and the last 200 messages', () => {
  const now = Date.now();
  const data = emptyDatabase();
  const ownerSessions = Array.from({ length: 52 }, (_, index) =>
    storedSession(
      'owner',
      `owner-${String(index).padStart(2, '0')}`,
      new Date(now - (52 - index) * 60_000).toISOString(),
      index === 51 ? 205 : 1
    )
  );
  const otherSessions = [
    storedSession('other-user', 'other-old', new Date(now - 180_000).toISOString()),
    storedSession('other-user', 'other-new', new Date(now - 120_000).toISOString()),
  ];
  data.sessions = [ownerSessions[0], otherSessions[0], ...ownerSessions.slice(1), otherSessions[1]];

  const compacted = compactDatabase(data);
  const retainedOwner = compacted.sessions.filter((record) => record.userId === 'owner');
  const retainedOther = compacted.sessions.filter((record) => record.userId === 'other-user');

  assert.equal(retainedOwner.length, 50);
  assert.deepEqual(
    retainedOwner.map((record) => record.session.id),
    Array.from(
      { length: 50 },
      (_, index) => `owner-${String(51 - index).padStart(2, '0')}`
    )
  );
  assert.deepEqual(
    retainedOther.map((record) => record.session.id).sort(),
    ['other-new', 'other-old']
  );
  const newestOwnerSession = retainedOwner.find(
    (record) => record.session.id === 'owner-51'
  );
  assert(newestOwnerSession);
  assert.equal(newestOwnerSession.session.messages.length, 200);
  assert.equal(newestOwnerSession.session.messages[0].id, 'message-005');
  assert.equal(newestOwnerSession.session.messages[199].id, 'message-204');
  assert.equal(ownerSessions[51].session.messages.length, 205);
});

test('compactDatabase expires old terminal partner sessions and caps the outbox at 100 newest', () => {
  const now = Date.now();
  const old = new Date(now - 31 * 24 * 60 * 60 * 1000).toISOString();
  const recent = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const data = emptyDatabase();
  data.partnerSessions = [
    partnerSession('completed-old', 'completed', old),
    partnerSession('cancelled-old', 'cancelled', old),
    partnerSession('completed-recent', 'completed', recent),
    partnerSession('cancelled-recent', 'cancelled', recent),
    partnerSession('pending-old', 'pending', old),
  ];
  data.ruasCertificationOutbox = Array.from({ length: 105 }, (_, index) =>
    outboxItem(index, new Date(now - (105 - index) * 1000).toISOString())
  );

  const compacted = compactDatabase(data);

  assert.deepEqual(
    compacted.partnerSessions.map((record) => record.id).sort(),
    ['cancelled-recent', 'completed-recent', 'pending-old']
  );
  assert.equal(compacted.ruasCertificationOutbox.length, 100);
  assert.deepEqual(
    compacted.ruasCertificationOutbox.map((item) => item.sessionId),
    Array.from({ length: 100 }, (_, index) => `dummy-session-${104 - index}`)
  );
  assert.deepEqual(
    [...new Set(compacted.ruasCertificationOutbox.map((item) => item.status))].sort(),
    ['conflict', 'pending_sync']
  );
  assert.equal(data.ruasCertificationOutbox.length, 105);
});

test('JsonStore persists minified JSON and reloads only the isolated temp fixture', async () => {
  const now = Date.now();
  const fixture = emptyDatabase();
  fixture.sessions.push(
    storedSession('dummy-user', 'existing', new Date(now - 60_000).toISOString())
  );
  await writeFile(dataFile, JSON.stringify(fixture, null, 2), 'utf8');

  const store = new JsonStore(dataFile);
  await store.read((data) => data.sessions.length);
  const startupRaw = await readFile(dataFile, 'utf8');
  assert.equal(startupRaw.includes('\n'), false, 'startup must minify legacy JSON');

  await store.mutate((data) => {
    data.sessions.push(storedSession('dummy-user', 'added', new Date(now).toISOString(), 2));
  });

  const raw = await readFile(dataFile, 'utf8');
  assert.equal(raw, JSON.stringify(JSON.parse(raw)), 'durable JSON must be minified');
  assert.equal(raw.includes('\n'), false);

  const reloaded = new JsonStore(dataFile);
  const persistedIds = await reloaded.read((data) =>
    data.sessions.map((record) => record.session.id).sort()
  );
  assert.deepEqual(persistedIds, ['added', 'existing']);
});

test('session summary pagination, full detail, and deletion enforce ownership durably', async () => {
  await startServer();
  const owner = await register('owner@example.com');
  const stranger = await register('stranger@example.com');
  const sessions = [
    learningSession('session-old', '2026-01-01T00:00:00.000Z', 1),
    learningSession('session-middle', '2026-02-01T00:00:00.000Z', 2),
    learningSession('session-new', '2026-03-01T00:00:00.000Z', 3),
  ];
  for (const session of sessions) {
    const created = await request(`/sessions/${session.id}`, {
      method: 'PUT',
      token: owner.tokens.accessToken,
      body: { session },
    });
    assert.equal(created.status, 200, JSON.stringify(created.body));
  }

  const unauthenticatedList = await request('/sessions?summary=true');
  const unauthenticatedDelete = await request('/sessions/session-middle', {
    method: 'DELETE',
  });
  assert.equal(unauthenticatedList.status, 401);
  assert.equal(unauthenticatedDelete.status, 401);

  const summary = await request('/api/sessions?summary=true&limit=1&offset=1', {
    token: owner.tokens.accessToken,
  });
  assert.equal(summary.status, 200);
  assert.deepEqual(summary.body.meta, { limit: 1, offset: 1, total: 3 });
  assert.equal(summary.body.sessions.length, 1);
  assert.equal(summary.body.sessions[0].id, 'session-middle');
  assert.deepEqual(summary.body.sessions[0].messages, []);
  assert.equal(summary.body.sessions[0].messageCount, 2);

  const fullPage = await request('/sessions?limit=2&offset=0', {
    token: owner.tokens.accessToken,
  });
  assert.equal(fullPage.status, 200);
  assert.deepEqual(
    fullPage.body.sessions.map((session: LearningSession) => session.id),
    ['session-new', 'session-middle']
  );
  assert.deepEqual(
    fullPage.body.sessions.map((session: LearningSession) => session.messages.length),
    [3, 2]
  );
  assert.equal(fullPage.body.sessions[0].messageCount, undefined);

  const fullDetail = await request('/sessions/session-middle', {
    token: owner.tokens.accessToken,
  });
  assert.equal(fullDetail.status, 200);
  assert.equal(fullDetail.body.session.messages.length, 2);
  assert.equal(fullDetail.body.session.messageCount, undefined);

  const strangerDelete = await request('/sessions/session-middle', {
    method: 'DELETE',
    token: stranger.tokens.accessToken,
  });
  assert.equal(strangerDelete.status, 404);
  const stillOwned = await request('/sessions/session-middle', {
    token: owner.tokens.accessToken,
  });
  assert.equal(stillOwned.status, 200, 'a stranger delete must not remove the session');

  const ownerDelete = await request('/api/sessions/session-middle', {
    method: 'DELETE',
    token: owner.tokens.accessToken,
  });
  assert.equal(ownerDelete.status, 200);
  assert.deepEqual(ownerDelete.body, { ok: true });
  const deleted = await request('/sessions/session-middle', {
    token: owner.tokens.accessToken,
  });
  assert.equal(deleted.status, 404);

  await restartServer();
  const deletedAfterRestart = await request('/sessions/session-middle', {
    token: owner.tokens.accessToken,
  });
  const remainingAfterRestart = await request('/sessions', {
    token: owner.tokens.accessToken,
  });
  assert.equal(deletedAfterRestart.status, 404);
  assert.equal(remainingAfterRestart.status, 200);
  assert.equal(remainingAfterRestart.body.meta.total, 2);
  assert.deepEqual(
    remainingAfterRestart.body.sessions.map((session: LearningSession) => session.id),
    ['session-new', 'session-old']
  );
});
