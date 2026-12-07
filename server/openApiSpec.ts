const JSON_BODY = (schema: object) => ({
  required: true,
  content: { 'application/json': { schema } },
});

const JSON_RESPONSE = (description: string, schema?: object) => ({
  description,
  ...(schema
    ? { content: { 'application/json': { schema } } }
    : {}),
});

const ERROR_RESPONSES = {
  '400': JSON_RESPONSE('Payload tidak valid', { $ref: '#/components/schemas/Error' }),
  '401': JSON_RESPONSE('Autentikasi tidak valid', { $ref: '#/components/schemas/Error' }),
  '500': JSON_RESPONSE('Kesalahan server', { $ref: '#/components/schemas/Error' }),
};

const AUTH_RESPONSE = {
  type: 'object',
  required: ['user', 'tokens'],
  properties: {
    user: { $ref: '#/components/schemas/AuthUser' },
    tokens: { $ref: '#/components/schemas/Tokens' },
  },
};

const BEARER = [{ bearerAuth: [] }];

export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'LumiSeal API',
    version: '0.3.0',
    description:
      'API untuk LumiSeal (Learning by Teaching): autentikasi, profil, sesi belajar, interaksi murid AI (Lumi), dan evaluasi penjelasan. Semua endpoint juga tersedia dengan prefix /api.',
  },
  servers: [
    {
      url: 'https://navyseal.stei.site/api',
      description: 'Production (Cloudflare Tunnel)',
    },
    {
      url: 'http://localhost:80/api',
      description: 'Local Server',
    },
  ],
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        responses: {
          '200': JSON_RESPONSE('Server berjalan normal', {
            type: 'object',
            properties: {
              ok: { type: 'boolean', example: true },
              service: { type: 'string', example: 'lumiseal-api' },
              port: { type: 'integer', example: 80 },
              mode: { type: 'string', example: 'persona' },
              timestamp: { type: 'string', format: 'date-time' },
            },
          }),
        },
      },
    },
    '/openapi.json': {
      get: {
        summary: 'Spesifikasi OpenAPI',
        responses: { '200': JSON_RESPONSE('Spesifikasi OpenAPI') },
      },
    },
    '/docs': {
      get: {
        summary: 'Dokumentasi Swagger UI',
        responses: { '200': JSON_RESPONSE('Halaman dokumentasi HTML') },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Daftar akun baru',
        requestBody: JSON_BODY({
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string', maxLength: 100 },
            email: { type: 'string', format: 'email', maxLength: 254 },
            password: { type: 'string', format: 'password', minLength: 8, maxLength: 128 },
          },
        }),
        responses: {
          '201': JSON_RESPONSE('Akun berhasil dibuat', AUTH_RESPONSE),
          '400': ERROR_RESPONSES['400'],
          '409': JSON_RESPONSE('Email sudah terdaftar', { $ref: '#/components/schemas/Error' }),
          '413': JSON_RESPONSE('Body melebihi batas', { $ref: '#/components/schemas/Error' }),
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Masuk ke akun',
        requestBody: JSON_BODY({
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', format: 'password' },
          },
        }),
        responses: {
          '200': JSON_RESPONSE('Login berhasil', AUTH_RESPONSE),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '413': JSON_RESPONSE('Body melebihi batas', { $ref: '#/components/schemas/Error' }),
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotasi access token dan refresh token',
        description: 'Refresh token lama langsung dicabut dan tidak dapat digunakan kembali.',
        requestBody: JSON_BODY({
          type: 'object',
          required: ['refreshToken'],
          properties: { refreshToken: { type: 'string' } },
        }),
        responses: {
          '200': JSON_RESPONSE('Token berhasil dirotasi', AUTH_RESPONSE),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Cabut sesi refresh token',
        description: 'Operasi idempoten; token yang sudah dicabut tetap menghasilkan ok=true.',
        requestBody: JSON_BODY({
          type: 'object',
          required: ['refreshToken'],
          properties: { refreshToken: { type: 'string' } },
        }),
        responses: {
          '200': JSON_RESPONSE('Logout berhasil', {
            type: 'object',
            required: ['ok'],
            properties: { ok: { type: 'boolean', example: true } },
          }),
          '400': ERROR_RESPONSES['400'],
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Pengguna yang sedang masuk',
        security: BEARER,
        responses: {
          '200': JSON_RESPONSE('Data pengguna', {
            type: 'object',
            required: ['user'],
            properties: { user: { $ref: '#/components/schemas/AuthUser' } },
          }),
          '401': ERROR_RESPONSES['401'],
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/profile': {
      get: {
        summary: 'Ambil profil pengguna',
        security: BEARER,
        responses: {
          '200': JSON_RESPONSE('Profil pengguna', { $ref: '#/components/schemas/ProfileResponse' }),
          '401': ERROR_RESPONSES['401'],
          '500': ERROR_RESPONSES['500'],
        },
      },
      patch: {
        summary: 'Perbarui profil pengguna',
        security: BEARER,
        requestBody: JSON_BODY({
          type: 'object',
          properties: {
            name: { type: 'string', maxLength: 100 },
            role: { type: 'string', maxLength: 100 },
            bio: { type: 'string', maxLength: 2000 },
          },
        }),
        responses: {
          '200': JSON_RESPONSE('Profil diperbarui', { $ref: '#/components/schemas/ProfileResponse' }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/sessions': {
      get: {
        summary: 'Daftar sesi milik pengguna',
        security: BEARER,
        responses: {
          '200': JSON_RESPONSE('Daftar sesi', {
            type: 'object',
            required: ['sessions'],
            properties: {
              sessions: {
                type: 'array',
                items: { $ref: '#/components/schemas/LearningSession' },
              },
            },
          }),
          '401': ERROR_RESPONSES['401'],
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/sessions/{id}': {
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', maxLength: 128 },
          description: 'ID dari klien juga diterima untuk sesi yang dibuat saat offline.',
        },
      ],
      get: {
        summary: 'Ambil satu sesi milik pengguna',
        security: BEARER,
        responses: {
          '200': JSON_RESPONSE('Detail sesi', { $ref: '#/components/schemas/SessionResponse' }),
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '500': ERROR_RESPONSES['500'],
        },
      },
      put: {
        summary: 'Buat atau ganti sesi milik pengguna',
        description: 'URI dokumen lokal perangkat diterima tetapi tidak disimpan atau dikembalikan. updatedAt bersifat opsional pada input dan diperbarui server.',
        security: BEARER,
        requestBody: JSON_BODY({
          type: 'object',
          required: ['session'],
          properties: { session: { $ref: '#/components/schemas/LearningSession' } },
        }),
        responses: {
          '200': JSON_RESPONSE('Sesi disimpan', { $ref: '#/components/schemas/SessionResponse' }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi tidak ditemukan atau bukan milik pengguna', { $ref: '#/components/schemas/Error' }),
          '413': JSON_RESPONSE('Body melebihi batas', { $ref: '#/components/schemas/Error' }),
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/student/reply': {
      post: {
        summary: 'Dapatkan balasan murid AI (Lumi)',
        requestBody: JSON_BODY({ $ref: '#/components/schemas/SessionRequest' }),
        responses: {
          '200': JSON_RESPONSE('Balasan Lumi berhasil dibuat', { $ref: '#/components/schemas/StudentReply' }),
          '400': ERROR_RESPONSES['400'],
          '413': JSON_RESPONSE('Body melebihi batas', { $ref: '#/components/schemas/Error' }),
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/assessment/evaluate': {
      post: {
        summary: 'Evaluasi penjelasan pengajar',
        requestBody: JSON_BODY({ $ref: '#/components/schemas/SessionRequest' }),
        responses: {
          '200': JSON_RESPONSE('Hasil penilaian', { $ref: '#/components/schemas/Assessment' }),
          '400': ERROR_RESPONSES['400'],
          '413': JSON_RESPONSE('Body melebihi batas', { $ref: '#/components/schemas/Error' }),
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'Opaque' },
    },
    schemas: {
      Error: {
        type: 'object',
        required: ['error'],
        properties: { error: { type: 'string' } },
      },
      AuthUser: {
        type: 'object',
        required: ['id', 'email', 'name', 'role', 'bio'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          email: { type: 'string', format: 'email' },
          name: { type: 'string' },
          role: { type: 'string' },
          bio: { type: 'string' },
        },
      },
      Tokens: {
        type: 'object',
        required: ['accessToken', 'refreshToken'],
        properties: {
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' },
        },
      },
      ProfileResponse: {
        type: 'object',
        required: ['profile'],
        properties: { profile: { $ref: '#/components/schemas/AuthUser' } },
      },
      SessionDocument: {
        type: 'object',
        required: ['id', 'name'],
        properties: {
          id: { type: 'string', maxLength: 128 },
          name: { type: 'string', maxLength: 255 },
          size: { type: 'number', minimum: 0 },
          uri: {
            type: 'string',
            writeOnly: true,
            description: 'URI lokal perangkat; dihapus sebelum penyimpanan.',
          },
        },
      },
      ChatMessage: {
        type: 'object',
        required: ['id', 'sender', 'text', 'createdAt'],
        properties: {
          id: { type: 'string', example: 'msg-1' },
          sender: { type: 'string', enum: ['user', 'student'] },
          text: { type: 'string', maxLength: 20000 },
          createdAt: { type: 'string', format: 'date-time' },
          replyType: {
            type: 'string',
            enum: ['clarify', 'probe-deeper', 'ask-example', 'check-understanding', 'wrap-up'],
          },
        },
      },
      Assessment: {
        type: 'object',
        required: [
          'overall',
          'conceptualAccuracy',
          'completeness',
          'clarity',
          'useOfExamples',
          'misconceptions',
          'conceptsToImprove',
          'recommendations',
        ],
        properties: {
          overall: { type: 'number', minimum: 0, maximum: 100, example: 84 },
          conceptualAccuracy: { type: 'number', minimum: 0, maximum: 100, example: 88 },
          completeness: { type: 'number', minimum: 0, maximum: 100, example: 80 },
          clarity: { type: 'number', minimum: 0, maximum: 100, example: 86 },
          useOfExamples: { type: 'number', minimum: 0, maximum: 100, example: 82 },
          misconceptions: { type: 'array', items: { type: 'string' } },
          conceptsToImprove: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
        },
      },
      LearningSession: {
        type: 'object',
        required: ['id', 'topic', 'objectives', 'difficulty', 'documents', 'messages', 'status', 'createdAt'],
        properties: {
          id: { type: 'string', example: 'session-1' },
          topic: { type: 'string', example: 'Fotosintesis pada Tumbuhan' },
          objectives: { type: 'string', example: 'Menjelaskan peran klorofil, cahaya, air, dan CO2.' },
          difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced'] },
          documents: { type: 'array', maxItems: 50, items: { $ref: '#/components/schemas/SessionDocument' } },
          messages: { type: 'array', maxItems: 1000, items: { $ref: '#/components/schemas/ChatMessage' } },
          status: { type: 'string', enum: ['active', 'completed'] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          completedAt: { type: 'string', format: 'date-time' },
          assessment: { $ref: '#/components/schemas/Assessment' },
        },
      },
      SessionResponse: {
        type: 'object',
        required: ['session'],
        properties: { session: { $ref: '#/components/schemas/LearningSession' } },
      },
      SessionContext: {
        type: 'object',
        required: ['id', 'topic', 'objectives', 'difficulty'],
        properties: {
          id: { type: 'string' },
          topic: { type: 'string' },
          objectives: { type: 'string' },
          difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced'] },
        },
      },
      SessionRequest: {
        type: 'object',
        required: ['session', 'messages'],
        properties: {
          session: { $ref: '#/components/schemas/SessionContext' },
          messages: {
            type: 'array',
            maxItems: 1000,
            items: { $ref: '#/components/schemas/ChatMessage' },
          },
        },
      },
      StudentReply: {
        type: 'object',
        required: ['text', 'replyType'],
        properties: {
          text: { type: 'string' },
          replyType: {
            type: 'string',
            enum: ['clarify', 'probe-deeper', 'ask-example', 'check-understanding', 'wrap-up'],
          },
        },
      },
    },
  },
} as const;

export function getSwaggerHtml(): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LumiSeal API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
      });
    };
  </script>
</body>
</html>`;
}
