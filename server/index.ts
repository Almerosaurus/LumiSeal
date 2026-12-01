import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import type { ChatMessage, LearningSession } from '../src/types/index.ts';
import { getSwaggerHtml, OPENAPI_SPEC } from './openApiSpec.ts';
import { evaluateTranscript, generateStudentReply } from './personaEngine.ts';

const PORT = Number(process.env.PORT ?? 80);
const HOST = process.env.HOST ?? '0.0.0.0';

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  setCorsHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve((raw ? JSON.parse(raw) : {}) as T);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

interface SessionPayload {
  session?: LearningSession;
  messages?: ChatMessage[];
}

const server = http.createServer(async (req, res) => {
  const method = req.method ?? 'GET';
  const urlPath = (req.url ?? '/').split('?')[0];

  if (method === 'OPTIONS') {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (method === 'GET' && (urlPath === '/api/health' || urlPath === '/health')) {
    sendJson(res, 200, {
      ok: true,
      service: 'lumiseal-api',
      port: PORT,
      mode: process.env.GEMINI_API_KEY ? 'gemini+fallback' : 'persona',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  if (
    method === 'GET' &&
    (urlPath === '/api/openapi.json' || urlPath === '/openapi.json')
  ) {
    sendJson(res, 200, OPENAPI_SPEC);
    return;
  }

  if (method === 'GET' && (urlPath === '/api/docs' || urlPath === '/docs')) {
    setCorsHeaders(res);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(getSwaggerHtml());
    return;
  }

  if (
    method === 'POST' &&
    (urlPath === '/api/student/reply' || urlPath === '/student/reply')
  ) {
    try {
      const body = await readJsonBody<SessionPayload>(req);
      if (!body.session || !Array.isArray(body.messages)) {
        sendJson(res, 400, { error: 'Payload session dan messages wajib diisi.' });
        return;
      }
      const reply = await generateStudentReply(body.session, body.messages);
      sendJson(res, 200, reply);
    } catch {
      sendJson(res, 400, { error: 'JSON tidak valid.' });
    }
    return;
  }

  if (
    method === 'POST' &&
    (urlPath === '/api/assessment/evaluate' || urlPath === '/assessment/evaluate')
  ) {
    try {
      const body = await readJsonBody<SessionPayload>(req);
      if (!body.session || !Array.isArray(body.messages)) {
        sendJson(res, 400, { error: 'Payload session dan messages wajib diisi.' });
        return;
      }
      const assessment = await evaluateTranscript(body.session, body.messages);
      sendJson(res, 200, assessment);
    } catch {
      sendJson(res, 400, { error: 'JSON tidak valid.' });
    }
    return;
  }

  sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
});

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
