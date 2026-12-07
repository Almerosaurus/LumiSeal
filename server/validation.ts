import type {
  Assessment,
  ChatMessage,
  LearningSession,
  ReplyType,
  SessionDocument,
} from './types.ts';

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const REPLY_TYPES: ReplyType[] = [
  'clarify',
  'probe-deeper',
  'ask-example',
  'check-understanding',
  'wrap-up',
];

function invalid(): never {
  throw new HttpError(400, 'Invalid request.');
}

export function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

function stringField(
  value: unknown,
  maxLength: number,
  allowEmpty = false
): string {
  if (
    typeof value !== 'string' ||
    value.length > maxLength ||
    (!allowEmpty && value.trim().length === 0)
  ) {
    invalid();
  }
  return value;
}

function dateField(value: unknown): string {
  const date = stringField(value, 64);
  if (!Number.isFinite(Date.parse(date))) invalid();
  return date;
}

export function normalizeEmail(value: unknown): string {
  const email = stringField(value, 254).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid();
  return email;
}

export function validateName(value: unknown): string {
  return stringField(value, 100).trim();
}

export function validatePassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    invalid();
  }
  return value;
}

export function validateLoginPassword(value: unknown): string {
  return stringField(value, 128);
}

export function validateToken(value: unknown): string {
  return stringField(value, 512);
}

export function validateProfilePatch(value: unknown): {
  name?: string;
  role?: string;
  bio?: string;
} {
  const body = asRecord(value);
  const patch: { name?: string; role?: string; bio?: string } = {};
  if (body.name !== undefined) patch.name = validateName(body.name);
  if (body.role !== undefined) {
    patch.role = stringField(body.role, 100, true).trim();
  }
  if (body.bio !== undefined) {
    patch.bio = stringField(body.bio, 2000, true).trim();
  }
  return patch;
}

function validateStringArray(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 50) invalid();
  return value.map((item) => stringField(item, 2000, true));
}

function validateAssessment(value: unknown): Assessment {
  const assessment = asRecord(value);
  const numbers = [
    'overall',
    'conceptualAccuracy',
    'completeness',
    'clarity',
    'useOfExamples',
  ] as const;
  const result = {} as Assessment;
  for (const key of numbers) {
    const score = assessment[key];
    if (
      typeof score !== 'number' ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 100
    ) {
      invalid();
    }
    result[key] = score;
  }
  result.misconceptions = validateStringArray(assessment.misconceptions);
  result.conceptsToImprove = validateStringArray(assessment.conceptsToImprove);
  result.recommendations = validateStringArray(assessment.recommendations);
  return result;
}

export function validateMessage(value: unknown): ChatMessage {
  const message = asRecord(value);
  if (message.sender !== 'user' && message.sender !== 'student') invalid();
  if (
    message.replyType !== undefined &&
    !REPLY_TYPES.includes(message.replyType as ReplyType)
  ) {
    invalid();
  }
  return {
    id: stringField(message.id, 128),
    sender: message.sender,
    text: stringField(message.text, 20000, true),
    createdAt: dateField(message.createdAt),
    ...(message.replyType === undefined
      ? {}
      : { replyType: message.replyType as ReplyType }),
  };
}

function validateDocument(value: unknown): SessionDocument {
  const document = asRecord(value);
  if (
    document.size !== undefined &&
    (typeof document.size !== 'number' ||
      !Number.isFinite(document.size) ||
      document.size < 0 ||
      document.size > 1_000_000_000_000)
  ) {
    invalid();
  }
  if (document.uri !== undefined) stringField(document.uri, 4096, true);
  return {
    id: stringField(document.id, 128),
    name: stringField(document.name, 255),
    ...(document.size === undefined ? {} : { size: document.size as number }),
  };
}

export function validateLearningSession(value: unknown): LearningSession {
  const session = asRecord(value);
  if (!DIFFICULTIES.includes(session.difficulty as string)) invalid();
  if (session.status !== 'active' && session.status !== 'completed') invalid();
  if (!Array.isArray(session.documents) || session.documents.length > 50) {
    invalid();
  }
  if (!Array.isArray(session.messages) || session.messages.length > 1000) {
    invalid();
  }

  return {
    id: stringField(session.id, 128),
    topic: stringField(session.topic, 200).trim(),
    objectives: stringField(session.objectives, 5000).trim(),
    difficulty: session.difficulty as LearningSession['difficulty'],
    documents: session.documents.map(validateDocument),
    messages: session.messages.map(validateMessage),
    status: session.status,
    createdAt: dateField(session.createdAt),
    ...(session.updatedAt === undefined
      ? {}
      : { updatedAt: dateField(session.updatedAt) }),
    ...(session.completedAt === undefined
      ? {}
      : { completedAt: dateField(session.completedAt) }),
    ...(session.assessment === undefined
      ? {}
      : { assessment: validateAssessment(session.assessment) }),
  };
}

export function validateSessionContext(value: unknown): {
  id: string;
  topic: string;
  objectives: string;
  difficulty: LearningSession['difficulty'];
} {
  const session = asRecord(value);
  if (!DIFFICULTIES.includes(session.difficulty as string)) invalid();
  return {
    id: stringField(session.id, 128),
    topic: stringField(session.topic, 200).trim(),
    objectives: stringField(session.objectives, 5000).trim(),
    difficulty: session.difficulty as LearningSession['difficulty'],
  };
}
