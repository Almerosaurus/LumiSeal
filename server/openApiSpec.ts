export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'LumiSeal API',
    version: '0.2.0',
    description:
      'API untuk LumiSeal (Learning by Teaching): interaksi murid AI (Lumi) dan evaluasi penjelasan.',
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
        description: 'Memeriksa status server dan mode AI yang aktif.',
        responses: {
          '200': {
            description: 'Server berjalan normal',
            content: {
              'application/json': {
                example: {
                  ok: true,
                  service: 'lumiseal-api',
                  port: 80,
                  mode: 'persona',
                  timestamp: '2026-12-01T14:00:00.000Z',
                },
              },
            },
          },
        },
      },
    },
    '/student/reply': {
      post: {
        summary: 'Dapatkan balasan murid AI (Lumi)',
        description:
          'Menerima konteks sesi dan riwayat chat, mengembalikan 1 pertanyaan terfokus dari Lumi.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SessionRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Balasan Lumi berhasil dibuat',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StudentReply' },
              },
            },
          },
          '400': { description: 'Payload tidak valid' },
        },
      },
    },
    '/assessment/evaluate': {
      post: {
        summary: 'Evaluasi penjelasan pengajar',
        description:
          'Menilai kualitas penjelasan berdasarkan transkrip sesi dan tujuan belajar.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SessionRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Hasil penilaian',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Assessment' },
              },
            },
          },
          '400': { description: 'Payload tidak valid' },
        },
      },
    },
  },
  components: {
    schemas: {
      ChatMessage: {
        type: 'object',
        required: ['id', 'sender', 'text', 'createdAt'],
        properties: {
          id: { type: 'string', example: 'msg-1' },
          sender: { type: 'string', enum: ['user', 'student'] },
          text: {
            type: 'string',
            example: 'Fotosintesis memakai klorofil dan cahaya matahari.',
          },
          createdAt: { type: 'string', format: 'date-time' },
          replyType: {
            type: 'string',
            enum: [
              'clarify',
              'probe-deeper',
              'ask-example',
              'check-understanding',
              'wrap-up',
            ],
          },
        },
      },
      LearningSession: {
        type: 'object',
        required: ['id', 'topic', 'objectives', 'difficulty'],
        properties: {
          id: { type: 'string', example: 'session-1' },
          topic: { type: 'string', example: 'Fotosintesis pada Tumbuhan' },
          objectives: {
            type: 'string',
            example: 'Menjelaskan peran klorofil, cahaya, air, dan CO2.',
          },
          difficulty: {
            type: 'string',
            enum: ['Beginner', 'Intermediate', 'Advanced'],
          },
        },
      },
      SessionRequest: {
        type: 'object',
        required: ['session', 'messages'],
        properties: {
          session: { $ref: '#/components/schemas/LearningSession' },
          messages: {
            type: 'array',
            items: { $ref: '#/components/schemas/ChatMessage' },
          },
        },
      },
      StudentReply: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          replyType: {
            type: 'string',
            enum: [
              'clarify',
              'probe-deeper',
              'ask-example',
              'check-understanding',
              'wrap-up',
            ],
          },
        },
      },
      Assessment: {
        type: 'object',
        properties: {
          overall: { type: 'number', example: 84 },
          conceptualAccuracy: { type: 'number', example: 88 },
          completeness: { type: 'number', example: 80 },
          clarity: { type: 'number', example: 86 },
          useOfExamples: { type: 'number', example: 82 },
          misconceptions: { type: 'array', items: { type: 'string' } },
          conceptsToImprove: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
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
