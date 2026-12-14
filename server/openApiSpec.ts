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
const API_KEY = [{ apiKeyAuth: [] }];
const ADMIN_TOKEN = [{ adminTokenAuth: [] }];

export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'LumiSeal API',
    version: '0.6.1',
    description:
      'API untuk LumiSeal (Learning by Teaching): autentikasi, profil, sesi belajar, interaksi murid AI (Lumi), evaluasi penjelasan, Partner Open Host Service (/api/v1) dengan X-API-Key, integrasi outbound ke RUAS (/integrations/ruas) dengan pending outbox, serta integrasi outbound ke TrainTracker (/integrations/traintracker). Semua endpoint juga tersedia dengan prefix /api.',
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
            ruasUserId: { type: 'string', format: 'uuid', nullable: true },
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
        parameters: [
          { name: 'summary', in: 'query', schema: { type: 'boolean', default: false }, description: 'Jika true, transkrip diganti dengan messageCount.' },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 } },
          { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
        ],
        responses: {
          '200': JSON_RESPONSE('Daftar sesi', {
            type: 'object',
            required: ['sessions'],
            properties: {
              sessions: {
                type: 'array',
                items: { $ref: '#/components/schemas/LearningSession' },
              },
              meta: {
                type: 'object',
                properties: {
                  limit: { type: 'integer' },
                  offset: { type: 'integer' },
                  total: { type: 'integer' },
                },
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
      delete: {
        summary: 'Hapus sesi secara permanen',
        description: 'Menghapus sesi, transkrip, dan penilaian milik pengguna. Tidak dapat dibatalkan.',
        security: BEARER,
        responses: {
          '200': JSON_RESPONSE('Sesi berhasil dihapus', {
            type: 'object',
            required: ['ok'],
            properties: { ok: { type: 'boolean', example: true } },
          }),
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi tidak ditemukan atau bukan milik pengguna', { $ref: '#/components/schemas/Error' }),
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
    '/integrations/ruas/status': {
      get: {
        summary: 'Status koneksi dan kuota API RUAS',
        security: BEARER,
        responses: {
          '200': JSON_RESPONSE('Status integrasi RUAS', { $ref: '#/components/schemas/RuasStatusResponse' }),
          '401': ERROR_RESPONSES['401'],
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/integrations/ruas/study-cases': {
      get: {
        summary: 'Ambil studi kasus lapangan dan panduan pelaporan dari RUAS',
        security: BEARER,
        parameters: [
          { name: 'lat', in: 'query', schema: { type: 'number', default: -6.9147 } },
          { name: 'lon', in: 'query', schema: { type: 'number', default: 107.6098 } },
          { name: 'radius', in: 'query', schema: { type: 'number', default: 5000 } },
        ],
        responses: {
          '200': JSON_RESPONSE('Daftar studi kasus RUAS (live, cache, atau degraded)', {
            $ref: '#/components/schemas/RuasStudyCasesResponse',
          }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '500': ERROR_RESPONSES['500'],
        },
      },
    },
    '/integrations/ruas/certifications': {
      post: {
        summary: 'Kirim hasil sertifikasi pelapor dari sesi selesai ke Core RUAS',
        security: BEARER,
        requestBody: JSON_BODY({ $ref: '#/components/schemas/RuasCertificationSubmitRequest' }),
        responses: {
          '200': JSON_RESPONSE('Hasil sertifikasi tercatat di RUAS', {
            $ref: '#/components/schemas/RuasCertificationSubmitResponse',
          }),
          '202': JSON_RESPONSE('RUAS sedang tidak tersedia/cooldown; disimpan di pending certification outbox (Menunggu Sinkronisasi)', {
            $ref: '#/components/schemas/RuasCertificationPendingResponse',
          }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi atau akun RUAS tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '409': JSON_RESPONSE('Sesi belum selesai atau ditolak oleh RUAS (konflik hasil/sudah lulus/jeda 24 jam)', {
            $ref: '#/components/schemas/Error',
          }),
          '429': JSON_RESPONSE('Batas kuota atau Retry-After RUAS masih berlaku', {
            $ref: '#/components/schemas/Error',
          }),
          '502': JSON_RESPONSE('Kredensial API key RUAS ditolak', { $ref: '#/components/schemas/Error' }),
          '503': JSON_RESPONSE('Layanan RUAS tidak tersedia', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/integrations/ruas/certifications/retry': {
      post: {
        summary: 'Kirim ulang antrean sertifikasi RUAS yang berstatus pending_sync secara idempoten',
        security: BEARER,
        requestBody: JSON_BODY({
          type: 'object',
          properties: {
            sessionId: { type: 'string' },
          },
        }),
        responses: {
          '200': JSON_RESPONSE('Ringkasan pemrosesan ulang outbox RUAS', {
            type: 'object',
            required: ['processed', 'synced', 'pending', 'conflicts', 'sessions'],
            properties: {
              processed: { type: 'integer' },
              synced: { type: 'integer' },
              pending: { type: 'integer' },
              conflicts: { type: 'integer' },
              sessions: {
                type: 'array',
                items: { $ref: '#/components/schemas/LearningSession' },
              },
            },
          }),
          '401': ERROR_RESPONSES['401'],
        },
      },
    },
    '/integrations/traintracker/exercises': {
      get: {
        summary: 'Ambil katalog latihan olahraga TrainTracker (ETag + TTL cache 45 menit)',
        security: BEARER,
        parameters: [
          { name: 'sport', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'level', in: 'query', schema: { type: 'string' } },
          { name: 'location', in: 'query', schema: { type: 'string' } },
          { name: 'refresh', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          '200': JSON_RESPONSE('Daftar latihan TrainTracker (live atau cache stale)', {
            type: 'object',
          }),
          '401': ERROR_RESPONSES['401'],
          '429': JSON_RESPONSE('Batas permintaan TrainTracker tercapai', { $ref: '#/components/schemas/Error' }),
          '503': JSON_RESPONSE('Katalog TrainTracker tidak tersedia dan cache kosong', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/integrations/traintracker/exercises/{exerciseId}': {
      parameters: [
        { name: 'exerciseId', in: 'path', required: true, schema: { type: 'string' } },
      ],
      get: {
        summary: 'Ambil detail gerakan TrainTracker + preset topik LumiSeal + referensi evaluasi',
        security: BEARER,
        responses: {
          '200': JSON_RESPONSE('Detail latihan TrainTracker', { type: 'object' }),
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Latihan tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '503': JSON_RESPONSE('Detail TrainTracker tidak tersedia', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/integrations/traintracker/outdoor-advice': {
      get: {
        summary: 'Rekomendasi latihan outdoor berdasarkan cuaca/risiko RUAS dan alternatif indoor TrainTracker',
        security: BEARER,
        parameters: [
          { name: 'exerciseId', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'lat', in: 'query', schema: { type: 'number', default: -6.9147 } },
          { name: 'lon', in: 'query', schema: { type: 'number', default: 107.6098 } },
          { name: 'radius', in: 'query', schema: { type: 'number', default: 2000 } },
        ],
        responses: {
          '200': JSON_RESPONSE('Rekomendasi kondisi luar ruangan dan alternatif indoor', { type: 'object' }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Latihan tidak ditemukan', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/admin/api-keys': {
      get: {
        summary: 'Daftar API key mitra (admin)',
        security: ADMIN_TOKEN,
        responses: {
          '200': JSON_RESPONSE('Daftar API key', {
            type: 'object',
            required: ['apiKeys'],
            properties: {
              apiKeys: {
                type: 'array',
                items: { $ref: '#/components/schemas/PublicApiKey' },
              },
            },
          }),
          '401': ERROR_RESPONSES['401'],
          '503': JSON_RESPONSE('Admin API belum dikonfigurasi', { $ref: '#/components/schemas/Error' }),
        },
      },
      post: {
        summary: 'Buat API key baru untuk kelompok mitra (admin)',
        security: ADMIN_TOKEN,
        requestBody: JSON_BODY({
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 2, maxLength: 100, example: 'RUAS Integration' },
            dailyQuota: { type: 'integer', minimum: 1, maximum: 100000, default: 1000 },
          },
        }),
        responses: {
          '201': JSON_RESPONSE('API key dibuat (secret tampil sekali)', {
            type: 'object',
            required: ['apiKey'],
            properties: { apiKey: { $ref: '#/components/schemas/CreatedApiKey' } },
          }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '503': JSON_RESPONSE('Admin API belum dikonfigurasi', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/admin/api-keys/{id}': {
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: { type: 'string', maxLength: 128 },
        },
      ],
      delete: {
        summary: 'Cabut API key mitra (admin)',
        security: ADMIN_TOKEN,
        responses: {
          '200': JSON_RESPONSE('API key dicabut', {
            type: 'object',
            required: ['apiKey'],
            properties: { apiKey: { $ref: '#/components/schemas/PublicApiKey' } },
          }),
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('API key tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '503': JSON_RESPONSE('Admin API belum dikonfigurasi', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/v1/usage': {
      get: {
        summary: 'Cek pemakaian dan sisa kuota harian X-API-Key (tidak mengurangi kuota)',
        security: API_KEY,
        responses: {
          '200': JSON_RESPONSE('Statistik kuota API key', {
            type: 'object',
            required: ['usage'],
            properties: { usage: { $ref: '#/components/schemas/ApiKeyUsage' } },
          }),
          '401': ERROR_RESPONSES['401'],
        },
      },
    },
    '/v1/sessions': {
      get: {
        summary: 'Daftar sesi mitra milik API key pemanggil',
        security: API_KEY,
        parameters: [
          { name: 'participantRef', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['pending', 'completed', 'cancelled'] } },
        ],
        responses: {
          '200': JSON_RESPONSE('Daftar sesi mitra', {
            type: 'object',
            required: ['sessions'],
            properties: {
              sessions: {
                type: 'array',
                items: { $ref: '#/components/schemas/PartnerSession' },
              },
            },
          }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
      post: {
        summary: 'Buat sesi belajar/sertifikasi baru untuk mitra',
        security: API_KEY,
        requestBody: JSON_BODY({
          type: 'object',
          properties: {
            participantRef: { type: 'string', maxLength: 128, description: 'ID peserta di sistem mitra (tanpa PII)' },
            reference: { type: 'string', maxLength: 128, description: 'Alias opsional untuk participantRef' },
            topic: { type: 'string', maxLength: 200 },
            objectives: { type: 'string', maxLength: 5000 },
            difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
            guideVersion: { type: 'string', maxLength: 64 },
            guidePdfUrl: { type: 'string', format: 'uri', maxLength: 2048 },
            keyConcepts: { type: 'array', maxItems: 20, items: { type: 'string', maxLength: 64 } },
            callbackUrl: { type: 'string', format: 'uri', maxLength: 2048 },
            expiresInMinutes: { type: 'integer', minimum: 5, maximum: 1440, default: 30 },
          },
        }),
        responses: {
          '201': JSON_RESPONSE('Sesi mitra dibuat', {
            type: 'object',
            required: ['session'],
            properties: { session: { $ref: '#/components/schemas/PartnerSession' } },
          }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/v1/sessions/{id}': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', maxLength: 128 } },
      ],
      get: {
        summary: 'Ambil status dan hasil satu sesi mitra',
        security: API_KEY,
        responses: {
          '200': JSON_RESPONSE('Detail sesi mitra', {
            type: 'object',
            required: ['session'],
            properties: { session: { $ref: '#/components/schemas/PartnerSession' } },
          }),
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/v1/sessions/{id}/reply': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', maxLength: 128 } },
      ],
      post: {
        summary: 'Kirim penjelasan peserta dan dapatkan balasan Lumi pada sesi mitra',
        security: API_KEY,
        requestBody: JSON_BODY({
          type: 'object',
          required: ['text'],
          properties: { text: { type: 'string', maxLength: 20000 } },
        }),
        responses: {
          '200': JSON_RESPONSE('Balasan Lumi dan sesi terbaru', {
            type: 'object',
            required: ['reply', 'session'],
            properties: {
              reply: { $ref: '#/components/schemas/StudentReply' },
              session: { $ref: '#/components/schemas/PartnerSession' },
            },
          }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '409': JSON_RESPONSE('Sesi tidak lagi aktif atau sudah kedaluwarsa', { $ref: '#/components/schemas/Error' }),
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/v1/sessions/{id}/complete': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', maxLength: 128 } },
      ],
      post: {
        summary: 'Selesaikan sesi mitra, hitung skor & miskonsepsi, dan kirim webhook bertanda tangan',
        security: API_KEY,
        responses: {
          '200': JSON_RESPONSE('Sesi selesai dievaluasi', {
            type: 'object',
            required: ['session', 'webhookDelivery'],
            properties: {
              session: { $ref: '#/components/schemas/PartnerSession' },
              webhookDelivery: { $ref: '#/components/schemas/WebhookDeliveryResult' },
            },
          }),
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '409': JSON_RESPONSE('Sesi dibatalkan atau kedaluwarsa', { $ref: '#/components/schemas/Error' }),
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/v1/sessions/{id}/cancel': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', maxLength: 128 } },
      ],
      post: {
        summary: 'Batalkan sesi mitra yang masih pending',
        security: API_KEY,
        responses: {
          '200': JSON_RESPONSE('Sesi dibatalkan', {
            type: 'object',
            required: ['session'],
            properties: { session: { $ref: '#/components/schemas/PartnerSession' } },
          }),
          '401': ERROR_RESPONSES['401'],
          '404': JSON_RESPONSE('Sesi tidak ditemukan', { $ref: '#/components/schemas/Error' }),
          '409': JSON_RESPONSE('Sesi yang sudah selesai tidak dapat dibatalkan', { $ref: '#/components/schemas/Error' }),
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/v1/student/reply': {
      post: {
        summary: 'Endpoint stateless balasan murid AI Lumi (dengan X-API-Key)',
        security: API_KEY,
        requestBody: JSON_BODY({ $ref: '#/components/schemas/SessionRequest' }),
        responses: {
          '200': JSON_RESPONSE('Balasan Lumi berhasil dibuat', { $ref: '#/components/schemas/StudentReply' }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
    '/v1/assessment/evaluate': {
      post: {
        summary: 'Endpoint stateless evaluasi penjelasan (dengan X-API-Key)',
        security: API_KEY,
        requestBody: JSON_BODY({ $ref: '#/components/schemas/SessionRequest' }),
        responses: {
          '200': JSON_RESPONSE('Hasil penilaian', { $ref: '#/components/schemas/Assessment' }),
          '400': ERROR_RESPONSES['400'],
          '401': ERROR_RESPONSES['401'],
          '429': JSON_RESPONSE('Kuota harian habis', { $ref: '#/components/schemas/Error' }),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'Opaque' },
      apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      adminTokenAuth: { type: 'apiKey', in: 'header', name: 'X-Admin-Token' },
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
          ruasUserId: { type: 'string', format: 'uuid', nullable: true },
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
          messageCount: { type: 'integer', minimum: 0, description: 'Jumlah pesan sebelum ringkasan.' },
          status: { type: 'string', enum: ['active', 'completed'] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          completedAt: { type: 'string', format: 'date-time' },
          assessment: { $ref: '#/components/schemas/Assessment' },
          trainTrackerReference: { type: 'object' },
          ruasCertification: { $ref: '#/components/schemas/RuasCertificationRecord' },
          ruasCertificationPending: { $ref: '#/components/schemas/RuasCertificationPendingRecord' },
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
      PublicApiKey: {
        type: 'object',
        required: ['id', 'name', 'keyPrefix', 'dailyQuota', 'usageDate', 'usageCount', 'totalRequests', 'createdAt', 'active'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          keyPrefix: { type: 'string' },
          dailyQuota: { type: 'integer' },
          usageDate: { type: 'string', example: '2026-12-09' },
          usageCount: { type: 'integer' },
          totalRequests: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
          lastUsedAt: { type: 'string', format: 'date-time' },
          revokedAt: { type: 'string', format: 'date-time' },
          active: { type: 'boolean' },
        },
      },
      CreatedApiKey: {
        allOf: [
          { $ref: '#/components/schemas/PublicApiKey' },
          {
            type: 'object',
            required: ['apiKey', 'webhookSecret'],
            properties: {
              apiKey: { type: 'string' },
              webhookSecret: { type: 'string' },
            },
          },
        ],
      },
      ApiKeyUsage: {
        type: 'object',
        required: ['keyId', 'name', 'keyPrefix', 'dailyQuota', 'usedToday', 'remainingToday', 'totalRequests', 'quotaDate', 'resetsAt'],
        properties: {
          keyId: { type: 'string' },
          name: { type: 'string' },
          keyPrefix: { type: 'string' },
          dailyQuota: { type: 'integer' },
          usedToday: { type: 'integer' },
          remainingToday: { type: 'integer' },
          totalRequests: { type: 'integer' },
          quotaDate: { type: 'string', example: '2026-12-09' },
          resetsAt: { type: 'string', format: 'date-time' },
        },
      },
      PartnerSession: {
        type: 'object',
        required: ['id', 'partnerKeyId', 'topic', 'objectives', 'difficulty', 'keyConcepts', 'hasCallback', 'status', 'sessionUrl', 'isExpired', 'expiresAt', 'createdAt', 'updatedAt', 'messages', 'assessment', 'score', 'misconceptionCodes'],
        properties: {
          id: { type: 'string', example: 'psess_123' },
          partnerKeyId: { type: 'string' },
          participantRef: { type: 'string' },
          topic: { type: 'string' },
          objectives: { type: 'string' },
          difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced'] },
          guideVersion: { type: 'string' },
          guidePdfUrl: { type: 'string', format: 'uri' },
          keyConcepts: { type: 'array', items: { type: 'string' } },
          hasCallback: { type: 'boolean' },
          status: { type: 'string', enum: ['pending', 'completed', 'cancelled'] },
          sessionUrl: { type: 'string', format: 'uri' },
          isExpired: { type: 'boolean' },
          expiresAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          completedAt: { type: 'string', format: 'date-time' },
          messages: { type: 'array', items: { $ref: '#/components/schemas/ChatMessage' } },
          assessment: { nullable: true, allOf: [{ $ref: '#/components/schemas/Assessment' }] },
          score: { type: 'number', nullable: true, minimum: 0, maximum: 100 },
          misconceptionCodes: { type: 'array', items: { type: 'string' } },
        },
      },
      WebhookDeliveryResult: {
        type: 'object',
        required: ['attempted', 'ok'],
        properties: {
          attempted: { type: 'boolean' },
          ok: { type: 'boolean' },
          status: { type: 'integer' },
          error: { type: 'string' },
        },
      },
      RuasCertificationRecord: {
        type: 'object',
        required: ['sessionId', 'ruasUserId', 'guideVersion', 'score', 'passed', 'tier', 'completedAt', 'submittedAt', 'misconceptionCodes'],
        properties: {
          sessionId: { type: 'string' },
          ruasUserId: { type: 'string', format: 'uuid' },
          guideVersion: { type: 'string' },
          score: { type: 'number', minimum: 0, maximum: 100 },
          passed: { type: 'boolean' },
          tier: { type: 'string', enum: ['baru', 'tersertifikasi', 'terpercaya'] },
          completedAt: { type: 'string', format: 'date-time' },
          submittedAt: { type: 'string', format: 'date-time' },
          misconceptionCodes: { type: 'array', items: { type: 'string' } },
        },
      },
      RuasStudyCase: {
        type: 'object',
        required: ['id', 'source', 'title', 'subtitle', 'topic', 'objectives', 'difficulty', 'keyConcepts'],
        properties: {
          id: { type: 'string' },
          source: { type: 'string', enum: ['ruas-incident', 'ruas-guide'] },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          topic: { type: 'string' },
          objectives: { type: 'string' },
          difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced'] },
          keyConcepts: { type: 'array', items: { type: 'string' } },
          incidentType: { type: 'string', enum: ['flood', 'traffic', 'obstacle'] },
          severity: { type: 'string', enum: ['low', 'medium', 'high'] },
          locationLabel: { type: 'string', nullable: true },
          status: { type: 'string' },
          isCertificationPreset: { type: 'boolean' },
        },
      },
      RuasStudyCasesResponse: {
        type: 'object',
        required: ['area', 'source', 'stale', 'fetchedAt', 'riskApiAvailable', 'warnings', 'weather', 'roadRisk', 'incidents', 'studyCases'],
        properties: {
          area: {
            type: 'object',
            required: ['lat', 'lon', 'radius'],
            properties: {
              lat: { type: 'number' },
              lon: { type: 'number' },
              radius: { type: 'number' },
            },
          },
          source: { type: 'string', enum: ['live', 'cache', 'degraded'] },
          stale: { type: 'boolean' },
          fetchedAt: { type: 'string', format: 'date-time' },
          riskApiAvailable: { type: 'boolean' },
          warnings: { type: 'array', items: { type: 'string' } },
          weather: { type: 'object', nullable: true },
          roadRisk: { type: 'object', nullable: true },
          incidents: { type: 'array', items: { type: 'object' } },
          studyCases: { type: 'array', items: { $ref: '#/components/schemas/RuasStudyCase' } },
        },
      },
      RuasStatusResponse: {
        type: 'object',
        required: ['configured', 'baseUrl', 'integrationKeyConfigured', 'riskKeyConfigured', 'integrationUsage', 'riskUsage', 'guide', 'warnings', 'checkedAt'],
        properties: {
          configured: { type: 'boolean' },
          baseUrl: { type: 'string' },
          integrationKeyConfigured: { type: 'boolean' },
          riskKeyConfigured: { type: 'boolean' },
          integrationUsage: { type: 'object', nullable: true },
          riskUsage: { type: 'object', nullable: true },
          guide: { type: 'object' },
          warnings: { type: 'array', items: { type: 'string' } },
          checkedAt: { type: 'string', format: 'date-time' },
        },
      },
      RuasCertificationSubmitRequest: {
        type: 'object',
        required: ['sessionId', 'ruasUserId'],
        properties: {
          sessionId: { type: 'string' },
          ruasUserId: { type: 'string', format: 'uuid' },
          guideVersion: { type: 'string' },
        },
      },
      RuasCertificationPendingRecord: {
        type: 'object',
        required: ['sessionId', 'ruasUserId', 'guideVersion', 'score', 'misconceptionCodes', 'status', 'attempts', 'lastError', 'createdAt', 'updatedAt'],
        properties: {
          sessionId: { type: 'string' },
          ruasUserId: { type: 'string', format: 'uuid' },
          guideVersion: { type: 'string' },
          score: { type: 'number', minimum: 0, maximum: 100 },
          misconceptionCodes: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: ['pending_sync', 'conflict'] },
          attempts: { type: 'integer' },
          lastError: { type: 'string' },
          retryAfterAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      RuasCertificationSubmitResponse: {
        type: 'object',
        required: ['status', 'certification', 'session'],
        properties: {
          status: { type: 'string', enum: ['synced'] },
          certification: { $ref: '#/components/schemas/RuasCertificationRecord' },
          session: { $ref: '#/components/schemas/LearningSession' },
        },
      },
      RuasCertificationPendingResponse: {
        type: 'object',
        required: ['status', 'pending', 'session'],
        properties: {
          status: { type: 'string', enum: ['pending_sync'] },
          pending: { $ref: '#/components/schemas/RuasCertificationPendingRecord' },
          session: { $ref: '#/components/schemas/LearningSession' },
          retryAfterSeconds: { type: 'integer' },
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
