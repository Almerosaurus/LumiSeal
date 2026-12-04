import type {
  Assessment,
  ChatMessage,
  LearningSession,
  PdfDocument,
} from '@/types';

export function createMockAssessment(
  overrides: Partial<Assessment> = {}
): Assessment {
  return {
    overall: 80,
    conceptualAccuracy: 82,
    completeness: 78,
    clarity: 84,
    useOfExamples: 76,
    misconceptions: [],
    conceptsToImprove: ['Menambahkan contoh kasus lanjutan.'],
    recommendations: ['Pertahankan struktur penjelasan bertahap.'],
    ...overrides,
  };
}

export function createMockMessage(
  overrides: Partial<ChatMessage> = {}
): ChatMessage {
  return {
    id: 'msg-test-1',
    sender: 'user',
    text: 'Fotosintesis menggunakan cahaya matahari, air, dan karbon dioksida di daun berklorofil, misalnya pada tanaman hijau.',
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

export function createMockPdf(
  overrides: Partial<PdfDocument> = {}
): PdfDocument {
  return {
    id: 'doc-test-1',
    name: 'materi.pdf',
    size: 2048,
    uri: 'file:///cache/materi.pdf',
    ...overrides,
  };
}

export function createMockSession(
  overrides: Partial<LearningSession> = {}
): LearningSession {
  return {
    id: 'session-test-1',
    topic: 'Fotosintesis pada Tumbuhan',
    objectives: 'Menjelaskan peran cahaya matahari, klorofil, air, dan CO2.',
    difficulty: 'Beginner',
    documents: [],
    messages: [],
    status: 'active',
    createdAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}
