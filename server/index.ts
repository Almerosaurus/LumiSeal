import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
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
import { JsonStore } from './store.ts';
import type { AuthUser, Tokens } from './types.ts';
import {
  asRecord,
  HttpError,
  normalizeEmail,
  validateLearningSession,
  validateLoginPassword,
  validateMessage,
  validateName,
  validatePassword,
  validateProfilePatch,
  validateSessionContext,
  validateToken,
} from './validation.ts';

const parsedPort = Number(process.env.PORT?.trim() || 80);
const PORT =
  Number.isInteger(parsedPort) && parsedPort >= 0 && parsedPort <= 65535
    ? parsedPort
    : 80;
const HOST = process.env.HOST?.trim() || '0.0.0.0';
const MAX_JSON_BYTES = 1_000_000;

export interface ServerOptions {
  dataFile?: string;
}

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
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
          Object.assign(storedUser, patch);
          return publicUser(storedUser);
        });
        sendJson(res, 200, { profile });
        return;
      }

      if (method === 'GET' && path === '/sessions') {
        const user = await authenticatedUser(req);
        const sessions = await store.read((data) =>
          data.sessions
            .filter((record) => record.userId === user.id)
            .map((record) => record.session)
        );
        sendJson(res, 200, { sessions });
        return;
      }

      const sessionMatch = /^\/sessions\/([^/]+)$/.exec(path);
      if (sessionMatch && (method === 'GET' || method === 'PUT')) {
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
          const record = { userId: user.id, session };
          if (index >= 0) data.sessions[index] = record;
          else data.sessions.push(record);
          return session;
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

      sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }
      console.error('[LumiSeal API] Request error:', error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Internal server error.' });
      else res.destroy();
    }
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
