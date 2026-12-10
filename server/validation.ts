import type {
  Assessment,
  ChatMessage,
  LearningSession,
  ReplyType,
  SessionDocument,
  TrainTrackerExerciseReference,
  TrainTrackerLevel,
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
  ruasUserId?: string | null;
} {
  const body = asRecord(value);
  const patch: {
    name?: string;
    role?: string;
    bio?: string;
    ruasUserId?: string | null;
  } = {};
  if (body.name !== undefined) patch.name = validateName(body.name);
  if (body.role !== undefined) {
    patch.role = stringField(body.role, 100, true).trim();
  }
  if (body.bio !== undefined) {
    patch.bio = stringField(body.bio, 2000, true).trim();
  }
  if (body.ruasUserId !== undefined) {
    if (body.ruasUserId === null) {
      patch.ruasUserId = null;
    } else {
      const trimmed = stringField(body.ruasUserId, 64, true).trim();
      if (!trimmed) {
        patch.ruasUserId = null;
      } else if (!UUID_V4_PATTERN.test(trimmed)) {
        throw new HttpError(400, 'ruasUserId harus berupa UUIDv4 yang valid.');
      } else {
        patch.ruasUserId = trimmed;
      }
    }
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

function validateTrainTrackerReference(
  value: unknown
): TrainTrackerExerciseReference {
  const ref = asRecord(value);
  const level = ref.level;
  if (
    level !== 'beginner' &&
    level !== 'intermediate' &&
    level !== 'advanced'
  ) {
    invalid();
  }
  if (!Array.isArray(ref.locations) || ref.locations.length > 20) invalid();
  return {
    exerciseId: stringField(ref.exerciseId, 128).trim(),
    name: stringField(ref.name, 200).trim(),
    sport: stringField(ref.sport, 64).trim(),
    focus: stringField(ref.focus, 64, true).trim(),
    level: level as TrainTrackerLevel,
    locations: ref.locations.map((item) => stringField(item, 64).trim()),
    muscles: stringField(ref.muscles, 500, true).trim(),
    keyPoints: validateStringArray(ref.keyPoints),
    commonMistakes: validateStringArray(ref.commonMistakes),
    cue: stringField(ref.cue, 1000, true).trim(),
    easier: stringField(ref.easier, 500, true).trim(),
    harder: stringField(ref.harder, 500, true).trim(),
    fetchedAt: dateField(ref.fetchedAt),
    stale: Boolean(ref.stale),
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
    ...(session.trainTrackerReference === undefined ||
    session.trainTrackerReference === null
      ? {}
      : {
          trainTrackerReference: validateTrainTrackerReference(
            session.trainTrackerReference
          ),
        }),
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

function validateHttpUrl(value: unknown): string {
  const raw = stringField(value, 2048).trim();
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    invalid();
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    invalid();
  }
  return raw;
}

export function validateApiKeyCreate(value: unknown): {
  name: string;
  dailyQuota: number;
} {
  const body = asRecord(value);
  const name = stringField(body.name, 100).trim();
  if (name.length < 2) invalid();

  let dailyQuota = 1000;
  if (body.dailyQuota !== undefined) {
    if (
      typeof body.dailyQuota !== 'number' ||
      !Number.isInteger(body.dailyQuota) ||
      body.dailyQuota < 1 ||
      body.dailyQuota > 100_000
    ) {
      invalid();
    }
    dailyQuota = body.dailyQuota;
  }

  return { name, dailyQuota };
}

export function validatePartnerSessionCreate(value: unknown): {
  participantRef?: string;
  topic: string;
  objectives: string;
  difficulty: LearningSession['difficulty'];
  guideVersion?: string;
  guidePdfUrl?: string;
  keyConcepts: string[];
  callbackUrl?: string;
  expiresInMinutes: number;
} {
  const body = asRecord(value);

  const rawRef =
    body.participantRef !== undefined ? body.participantRef : body.reference;
  const participantRef =
    rawRef === undefined ? undefined : stringField(rawRef, 128).trim();

  const guideVersion =
    body.guideVersion === undefined
      ? undefined
      : stringField(body.guideVersion, 64).trim();

  const guidePdfUrl =
    body.guidePdfUrl === undefined
      ? undefined
      : validateHttpUrl(body.guidePdfUrl);

  const topic =
    body.topic !== undefined
      ? stringField(body.topic, 200).trim()
      : guideVersion
        ? `Panduan ${guideVersion}`.slice(0, 200)
        : invalid();

  const objectives =
    body.objectives !== undefined
      ? stringField(body.objectives, 5000).trim()
      : guideVersion
        ? 'Menjelaskan konsep inti pada panduan referensi secara runtut dan akurat.'
        : invalid();

  let difficulty: LearningSession['difficulty'] = 'Beginner';
  if (body.difficulty !== undefined) {
    if (!DIFFICULTIES.includes(body.difficulty as string)) invalid();
    difficulty = body.difficulty as LearningSession['difficulty'];
  }

  let keyConcepts: string[] = [];
  if (body.keyConcepts !== undefined) {
    if (!Array.isArray(body.keyConcepts) || body.keyConcepts.length > 20) {
      invalid();
    }
    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const item of body.keyConcepts) {
      const concept = stringField(item, 64).trim();
      if (!seen.has(concept)) {
        seen.add(concept);
        normalized.push(concept);
      }
    }
    keyConcepts = normalized;
  }

  const callbackUrl =
    body.callbackUrl === undefined
      ? undefined
      : validateHttpUrl(body.callbackUrl);

  let expiresInMinutes = 30;
  if (body.expiresInMinutes !== undefined) {
    if (
      typeof body.expiresInMinutes !== 'number' ||
      !Number.isInteger(body.expiresInMinutes) ||
      body.expiresInMinutes < 5 ||
      body.expiresInMinutes > 1440
    ) {
      invalid();
    }
    expiresInMinutes = body.expiresInMinutes;
  }

  return {
    ...(participantRef ? { participantRef } : {}),
    topic,
    objectives,
    difficulty,
    ...(guideVersion ? { guideVersion } : {}),
    ...(guidePdfUrl ? { guidePdfUrl } : {}),
    keyConcepts,
    ...(callbackUrl ? { callbackUrl } : {}),
    expiresInMinutes,
  };
}

export function validatePartnerReplyInput(value: unknown): { text: string } {
  const body = asRecord(value);
  return {
    text: stringField(body.text, 20000).trim(),
  };
}

const DEFAULT_RUAS_LAT = -6.9147;
const DEFAULT_RUAS_LON = 107.6098;
const DEFAULT_RUAS_RADIUS = 5000;
const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseFiniteParam(raw: string | null, fallback: number): number {
  if (raw === null || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) invalid();
  return parsed;
}

/** Validates RUAS query coordinates and search radius with Bandung defaults. */
export function validateRuasCoordinates(searchParams: URLSearchParams): {
  lat: number;
  lon: number;
  radius: number;
} {
  const lat = parseFiniteParam(searchParams.get('lat'), DEFAULT_RUAS_LAT);
  const lon = parseFiniteParam(searchParams.get('lon'), DEFAULT_RUAS_LON);
  const radius = parseFiniteParam(searchParams.get('radius'), DEFAULT_RUAS_RADIUS);

  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    throw new HttpError(400, 'Koordinat lat/lon tidak valid.');
  }
  if (radius <= 0 || radius > 20_000) {
    throw new HttpError(400, 'Radius harus di antara 1 dan 20000 meter.');
  }

  return { lat, lon, radius };
}

/** Validates payload for submitting a completed session to RUAS certification. */
export function validateRuasCertificationInput(value: unknown): {
  sessionId: string;
  ruasUserId: string;
  guideVersion?: string;
} {
  const body = asRecord(value);
  const sessionId = stringField(body.sessionId, 128).trim();
  const ruasUserId = stringField(body.ruasUserId, 64).trim();
  if (!UUID_V4_PATTERN.test(ruasUserId)) {
    throw new HttpError(400, 'ruasUserId harus berupa UUIDv4 yang valid.');
  }

  let guideVersion: string | undefined;
  if (body.guideVersion !== undefined && body.guideVersion !== null) {
    const trimmed = stringField(body.guideVersion, 50, true).trim();
    if (trimmed.length > 0) guideVersion = trimmed;
  }

  return {
    sessionId,
    ruasUserId,
    ...(guideVersion ? { guideVersion } : {}),
  };
}

/** Validates optional payload for retrying pending RUAS certifications. */
export function validateRuasRetryInput(value: unknown): { sessionId?: string } {
  const body = asRecord(value);
  if (body.sessionId === undefined || body.sessionId === null) {
    return {};
  }
  const sessionId = stringField(body.sessionId, 128).trim();
  return sessionId ? { sessionId } : {};
}

/** Validates a TrainTracker exercise identifier. */
export function validateTrainTrackerExerciseId(raw: string): string {
  const trimmed = raw.trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(trimmed)) {
    throw new HttpError(400, 'ID latihan TrainTracker tidak valid.');
  }
  return trimmed;
}
