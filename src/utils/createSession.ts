import type { PdfDocument } from '@/types';
import {
  MAX_OBJECTIVES_LENGTH,
  MAX_TOPIC_LENGTH,
} from './validationLimits';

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

export function mergeUniqueDocuments(
  current: PdfDocument[],
  incoming: PdfDocument[]
): PdfDocument[] {
  const existingKeys = new Set(
    current.map((document) =>
      document.size !== undefined
        ? `${document.name}::${document.size}`
        : document.uri
    )
  );
  const uniqueNew = incoming.filter((document) => {
    const key =
      document.size !== undefined
        ? `${document.name}::${document.size}`
        : document.uri;
    if (existingKeys.has(key)) return false;
    existingKeys.add(key);
    return true;
  });

  return [...current, ...uniqueNew];
}

export function validateCreateSession(
  topic: string,
  objectives: string
): CreateSessionFormErrors {
  const errors: CreateSessionFormErrors = {};
  if (topic.trim().length < 3) {
    errors.topic = 'Topik minimal 3 karakter.';
  } else if (topic.trim().length > MAX_TOPIC_LENGTH) {
    errors.topic = `Topik maksimal ${MAX_TOPIC_LENGTH} karakter.`;
  }
  if (objectives.trim().length < 8) {
    errors.objectives = 'Tujuan belajar minimal 8 karakter.';
  } else if (objectives.trim().length > MAX_OBJECTIVES_LENGTH) {
    errors.objectives = `Tujuan belajar maksimal ${MAX_OBJECTIVES_LENGTH} karakter.`;
  }
  return errors;
}
