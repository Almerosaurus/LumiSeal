import type {
  Assessment,
  AuthResponse,
  AuthUser,
  ChatMessage,
  Difficulty,
  LearningSession,
  ReplyType,
  StudentReply,
} from '@/types';

const REPLY_TYPES = new Set<ReplyType>([
  'clarify',
  'probe-deeper',
  'ask-example',
  'check-understanding',
  'wrap-up',
]);
const DIFFICULTIES = new Set<Difficulty>([
  'Beginner',
  'Intermediate',
  'Advanced',
]);

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} harus berupa object.`);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string, allowEmpty = false): string {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim())) {
    throw new Error(`${label} harus berupa string${allowEmpty ? '' : ' yang tidak kosong'}.`);
  }
  return value;
}

function optionalText(value: unknown, label: string): string | undefined {
  return value === undefined || value === null
    ? undefined
    : text(value, label);
}

function finiteScore(value: unknown, label: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    throw new Error(`${label} harus berupa angka antara 0 dan 100.`);
  }
  return value;
}

function stringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`${label} harus berupa array string.`);
  }
  return value.map((item, index) => text(item, `${label}[${index}]`));
}

function parseReplyType(value: unknown): ReplyType {
  if (typeof value !== 'string' || !REPLY_TYPES.has(value as ReplyType)) {
    throw new Error('replyType tidak valid.');
  }
  return value as ReplyType;
}

export function parseStudentReply(value: unknown): StudentReply {
  const body = record(value, 'StudentReply');
  return {
    text: text(body.text, 'text'),
    replyType: parseReplyType(body.replyType),
  };
}

export function parseAssessment(value: unknown): Assessment {
  const body = record(value, 'Assessment');
  return {
    overall: finiteScore(body.overall, 'overall'),
    conceptualAccuracy: finiteScore(
      body.conceptualAccuracy,
      'conceptualAccuracy'
    ),
    completeness: finiteScore(body.completeness, 'completeness'),
    clarity: finiteScore(body.clarity, 'clarity'),
    useOfExamples: finiteScore(body.useOfExamples, 'useOfExamples'),
    misconceptions: stringArray(body.misconceptions, 'misconceptions'),
    conceptsToImprove: stringArray(
      body.conceptsToImprove,
      'conceptsToImprove'
    ),
    recommendations: stringArray(body.recommendations, 'recommendations'),
  };
}

function parseMessage(value: unknown, index: number): ChatMessage {
  const body = record(value, `messages[${index}]`);
  if (body.sender !== 'user' && body.sender !== 'student') {
    throw new Error(`messages[${index}].sender tidak valid.`);
  }
  const replyType = body.replyType;
  return {
    id: text(body.id, `messages[${index}].id`),
    sender: body.sender,
    text: text(body.text, `messages[${index}].text`),
    createdAt: text(body.createdAt, `messages[${index}].createdAt`),
    replyType: replyType === undefined ? undefined : parseReplyType(replyType),
  };
}

export function parseLearningSession(value: unknown): LearningSession {
  const body = record(value, 'session');
  if (
    typeof body.difficulty !== 'string' ||
    !DIFFICULTIES.has(body.difficulty as Difficulty)
  ) {
    throw new Error('session.difficulty tidak valid.');
  }
  if (body.status !== 'active' && body.status !== 'completed') {
    throw new Error('session.status tidak valid.');
  }
  if (!Array.isArray(body.documents) || !Array.isArray(body.messages)) {
    throw new Error('session.documents dan session.messages harus berupa array.');
  }

  return {
    id: text(body.id, 'session.id'),
    topic: text(body.topic, 'session.topic'),
    objectives: text(body.objectives, 'session.objectives'),
    difficulty: body.difficulty as Difficulty,
    documents: body.documents.map((item, index) => {
      const document = record(item, `documents[${index}]`);
      const size = document.size;
      if (
        size !== undefined &&
        (typeof size !== 'number' || !Number.isFinite(size) || size < 0)
      ) {
        throw new Error(`documents[${index}].size tidak valid.`);
      }
      return {
        id: text(document.id, `documents[${index}].id`),
        name: text(document.name, `documents[${index}].name`),
        size,
        uri: optionalText(document.uri, `documents[${index}].uri`),
      };
    }),
    messages: body.messages.map(parseMessage),
    status: body.status,
    createdAt: text(body.createdAt, 'session.createdAt'),
    updatedAt: optionalText(body.updatedAt, 'session.updatedAt'),
    completedAt: optionalText(body.completedAt, 'session.completedAt'),
    assessment:
      body.assessment === undefined || body.assessment === null
        ? undefined
        : parseAssessment(body.assessment),
  };
}

export function parseUser(value: unknown): AuthUser {
  const body = record(value, 'user');
  return {
    id: text(body.id, 'user.id'),
    email: text(body.email, 'user.email'),
    name: text(body.name, 'user.name'),
    role: text(body.role, 'user.role', true),
    bio: text(body.bio, 'user.bio', true),
  };
}

export function parseAuthResponse(value: unknown): AuthResponse {
  const body = record(value, 'AuthResponse');
  const tokens = record(body.tokens, 'tokens');
  return {
    user: parseUser(body.user),
    tokens: {
      accessToken: text(tokens.accessToken, 'tokens.accessToken'),
      refreshToken: text(tokens.refreshToken, 'tokens.refreshToken'),
    },
  };
}

export function parseUserResponse(value: unknown): { user: AuthUser } {
  return { user: parseUser(record(value, 'response').user) };
}

export function parseProfileResponse(value: unknown): { profile: AuthUser } {
  return { profile: parseUser(record(value, 'response').profile) };
}

export function parseSessionsResponse(value: unknown): {
  sessions: LearningSession[];
} {
  const body = record(value, 'response');
  if (!Array.isArray(body.sessions)) {
    throw new Error('sessions harus berupa array.');
  }
  return { sessions: body.sessions.map(parseLearningSession) };
}

export function parseSessionResponse(value: unknown): {
  session: LearningSession;
} {
  return { session: parseLearningSession(record(value, 'response').session) };
}

export function parseOkResponse(value: unknown): { ok: true } {
  if (record(value, 'response').ok !== true) {
    throw new Error('Respons operasi tidak valid.');
  }
  return { ok: true };
}
