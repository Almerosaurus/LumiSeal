import {
  createUniqueId,
  formatBytes,
  mergeUniqueDocuments,
  resetIdSequence,
  validateCreateSessionForm,
} from '@/utils';
import { createMockPdf } from '../test-utils/fixtures';

describe('createSession utilities & ID generator', () => {
  beforeEach(() => {
    resetIdSequence();
  });

  it('rejects topic shorter than 3 chars and objectives shorter than 8 chars after trim', () => {
    const errors = validateCreateSessionForm('  ab  ', '  singkat  ');
    expect(errors.topic).toBe('Topik minimal 3 karakter.');
    expect(errors.objectives).toBe('Tujuan belajar minimal 8 karakter.');
  });

  it('accepts valid trimmed topic and objectives', () => {
    const errors = validateCreateSessionForm(
      '  Fotosintesis  ',
      '  Menjelaskan peran cahaya dan klorofil.  '
    );
    expect(errors).toEqual({});
  });

  it('deduplicates PDFs by name+size even when cache URIs differ, and falls back to URI when size is missing', () => {
    const existing = [
      createMockPdf({
        id: 'doc-1',
        name: 'bab1.pdf',
        size: 1024,
        uri: 'file:///cache/1/bab1.pdf',
      }),
      createMockPdf({
        id: 'doc-2',
        name: 'tanpa-ukuran.pdf',
        size: undefined,
        uri: 'file:///cache/tanpa-ukuran.pdf',
      }),
    ];

    const incoming = [
      createMockPdf({
        id: 'doc-3',
        name: 'bab1.pdf',
        size: 1024,
        uri: 'file:///cache/2/bab1.pdf',
      }),
      createMockPdf({
        id: 'doc-4',
        name: 'tanpa-ukuran.pdf',
        size: undefined,
        uri: 'file:///cache/tanpa-ukuran.pdf',
      }),
      createMockPdf({
        id: 'doc-5',
        name: 'bab2.pdf',
        size: 4096,
        uri: 'file:///cache/bab2.pdf',
      }),
    ];

    const merged = mergeUniqueDocuments(existing, incoming);
    expect(merged).toHaveLength(3);
    expect(merged.map((d) => d.name)).toEqual([
      'bab1.pdf',
      'tanpa-ukuran.pdf',
      'bab2.pdf',
    ]);
  });

  it('formats byte sizes into human-readable units', () => {
    expect(formatBytes(undefined)).toBe('Ukuran tidak diketahui');
    expect(formatBytes(0)).toBe('Ukuran tidak diketahui');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
  });

  it('generates unique IDs with sequence even within the same millisecond', () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1700000000000);
    try {
      const first = createUniqueId('session');
      const second = createUniqueId('session');
      expect(first).toBe('session-1700000000000-1');
      expect(second).toBe('session-1700000000000-2');
      expect(first).not.toBe(second);
    } finally {
      nowSpy.mockRestore();
    }
  });
});
