import {
  formatBytes,
  mergeUniqueDocuments,
  validateCreateSession,
} from '@/utils/createSession';
import type { PdfDocument } from '@/types';

function document(name: string, size: number | undefined, uri: string): PdfDocument {
  return { id: uri, name, size, uri };
}

describe('create session utilities', () => {
  test('accepts valid topic and objectives after trimming', () => {
    expect(
      validateCreateSession('  Fotosintesis  ', '  Memahami proses fotosintesis  ')
    ).toEqual({});
  });

  test('returns both validation messages for short values', () => {
    expect(validateCreateSession(' a ', ' pendek ')).toEqual({
      topic: 'Topik minimal 3 karakter.',
      objectives: 'Tujuan belajar minimal 8 karakter.',
    });
  });

  test('rejects values that exceed backend field limits', () => {
    expect(validateCreateSession('a'.repeat(201), 'b'.repeat(5001))).toEqual({
      topic: 'Topik maksimal 200 karakter.',
      objectives: 'Tujuan belajar maksimal 5000 karakter.',
    });
  });

  test('deduplicates cached PDF copies by name and size without mutating input', () => {
    const current = [document('materi.pdf', 100, 'cache://first')];
    const incoming = [
      document('materi.pdf', 100, 'cache://second'),
      document('baru.pdf', 200, 'cache://third'),
      document('baru.pdf', 200, 'cache://fourth'),
    ];

    expect(mergeUniqueDocuments(current, incoming)).toEqual([
      current[0],
      incoming[1],
    ]);
    expect(current).toHaveLength(1);
    expect(incoming).toHaveLength(3);
  });

  test('uses URI as the fallback identity when PDF size is unavailable', () => {
    const current = [document('materi.pdf', undefined, 'cache://first')];
    const incoming = [document('materi.pdf', undefined, 'cache://second')];

    expect(mergeUniqueDocuments(current, incoming)).toHaveLength(2);
  });

  test.each([
    [undefined, 'Ukuran tidak diketahui'],
    [0, 'Ukuran tidak diketahui'],
    [512, '512 B'],
    [2048, '2 KB'],
    [1024 * 1024, '1.0 MB'],
  ])('formats %s bytes', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected);
  });
});
