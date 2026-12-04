import type { PdfDocument } from '@/types';

export interface CreateSessionFormErrors {
  topic?: string;
  objectives?: string;
  picker?: string;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Ukuran tidak diketahui';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateCreateSessionForm(
  topic: string,
  objectives: string
): CreateSessionFormErrors {
  const errors: CreateSessionFormErrors = {};
  if (topic.trim().length < 3) {
    errors.topic = 'Topik minimal 3 karakter.';
  }
  if (objectives.trim().length < 8) {
    errors.objectives = 'Tujuan belajar minimal 8 karakter.';
  }
  return errors;
}

export function getDocumentDedupKey(
  doc: Pick<PdfDocument, 'name' | 'size' | 'uri'>
): string {
  return doc.size !== undefined ? `${doc.name}::${doc.size}` : doc.uri;
}

export function mergeUniqueDocuments(
  existing: PdfDocument[],
  incoming: PdfDocument[]
): PdfDocument[] {
  const existingKeys = new Set(existing.map(getDocumentDedupKey));
  const uniqueNew = incoming.filter((doc) => {
    const key = getDocumentDedupKey(doc);
    if (existingKeys.has(key)) return false;
    existingKeys.add(key);
    return true;
  });
  return [...existing, ...uniqueNew];
}
