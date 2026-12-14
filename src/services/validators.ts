import type {
  Assessment,
  AuthResponse,
  AuthUser,
  ChatMessage,
  Difficulty,
  LearningSession,
  ReplyType,
  RuasCertificationPendingRecord,
  RuasCertificationRecord,
  RuasCertificationRetryResponse,
  RuasCertificationSubmitResponse,
  RuasCertificationTier,
  RuasGuideInfo,
  RuasIncidentSummary,
  RuasIncidentType,
  RuasRoadRiskSummary,
  RuasSeverity,
  RuasStudyCase,
  RuasStudyCasesResponse,
  RuasWeatherSummary,
  StudentReply,
  TrainTrackerCatalogResponse,
  TrainTrackerExercise,
  TrainTrackerExerciseDetailResponse,
  TrainTrackerExerciseReference,
  TrainTrackerLevel,
  TrainTrackerOutdoorAdviceResponse,
  TrainTrackerOutdoorSafetyLevel,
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

function stringArray(
  value: unknown,
  label: string,
  allowEmpty = false
): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`${label} harus berupa array string.`);
  }
  return value.map((item, index) => text(item, `${label}[${index}]`, allowEmpty));
}

function parseTrainTrackerLevel(value: unknown): TrainTrackerLevel {
  if (
    value === 'beginner' ||
    value === 'intermediate' ||
    value === 'advanced'
  ) {
    return value;
  }
  throw new Error('level TrainTracker tidak valid.');
}

export function parseTrainTrackerExercise(value: unknown): TrainTrackerExercise {
  const body = record(value, 'TrainTrackerExercise');
  const guide = record(body.guide, 'exercise.guide');
  return {
    id: text(body.id, 'exercise.id'),
    sport: text(body.sport, 'exercise.sport'),
    focus: text(body.focus, 'exercise.focus', true),
    name: text(body.name, 'exercise.name'),
    kind: text(body.kind, 'exercise.kind', true),
    equipment: text(body.equipment, 'exercise.equipment', true),
    locations: stringArray(body.locations, 'exercise.locations'),
    level: parseTrainTrackerLevel(body.level),
    stress: Array.isArray(body.stress)
      ? stringArray(body.stress, 'exercise.stress', true)
      : [],
    dose: text(body.dose, 'exercise.dose', true),
    cue: text(body.cue, 'exercise.cue', true),
    pattern: text(body.pattern, 'exercise.pattern', true),
    metric: text(body.metric, 'exercise.metric', true),
    guide: {
      muscles: text(guide.muscles, 'exercise.guide.muscles', true),
      steps: stringArray(guide.steps, 'exercise.guide.steps', true),
      mistakes: stringArray(guide.mistakes, 'exercise.guide.mistakes', true),
      easier: text(guide.easier, 'exercise.guide.easier', true),
      harder: text(guide.harder, 'exercise.guide.harder', true),
    },
  };
}

export function parseTrainTrackerReference(
  value: unknown
): TrainTrackerExerciseReference {
  const body = record(value, 'TrainTrackerExerciseReference');
  return {
    exerciseId: text(body.exerciseId, 'reference.exerciseId'),
    name: text(body.name, 'reference.name'),
    sport: text(body.sport, 'reference.sport'),
    focus: text(body.focus, 'reference.focus', true),
    level: parseTrainTrackerLevel(body.level),
    locations: stringArray(body.locations, 'reference.locations'),
    muscles: text(body.muscles, 'reference.muscles', true),
    keyPoints: stringArray(body.keyPoints, 'reference.keyPoints', true),
    commonMistakes: stringArray(
      body.commonMistakes,
      'reference.commonMistakes',
      true
    ),
    cue: text(body.cue, 'reference.cue', true),
    easier: text(body.easier, 'reference.easier', true),
    harder: text(body.harder, 'reference.harder', true),
    fetchedAt: text(body.fetchedAt, 'reference.fetchedAt'),
    stale: Boolean(body.stale),
  };
}

export function parseRuasCertificationPendingRecord(
  value: unknown
): RuasCertificationPendingRecord {
  const body = record(value, 'RuasCertificationPendingRecord');
  if (body.status !== 'pending_sync' && body.status !== 'conflict') {
    throw new Error('pending.status tidak valid.');
  }
  return {
    sessionId: text(body.sessionId, 'pending.sessionId'),
    ruasUserId: text(body.ruasUserId, 'pending.ruasUserId'),
    guideVersion: text(body.guideVersion, 'pending.guideVersion'),
    score: finiteScore(body.score, 'pending.score'),
    misconceptionCodes: stringArray(
      body.misconceptionCodes,
      'pending.misconceptionCodes',
      true
    ),
    status: body.status,
    attempts: finiteNumber(body.attempts, 'pending.attempts'),
    lastError: text(body.lastError, 'pending.lastError', true),
    retryAfterAt: optionalText(body.retryAfterAt, 'pending.retryAfterAt'),
    createdAt: text(body.createdAt, 'pending.createdAt'),
    updatedAt: text(body.updatedAt, 'pending.updatedAt'),
  };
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
  if (!Array.isArray(body.documents)) {
    throw new Error('session.documents harus berupa array.');
  }
  if (body.messages !== undefined && !Array.isArray(body.messages)) {
    throw new Error('session.messages harus berupa array.');
  }
  if (
    body.messageCount !== undefined &&
    (typeof body.messageCount !== 'number' ||
      !Number.isFinite(body.messageCount) ||
      body.messageCount < 0)
  ) {
    throw new Error('session.messageCount harus berupa angka non-negatif.');
  }

  const messages = body.messages ?? [];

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
    messages: messages.map(parseMessage),
    messageCount:
      body.messageCount === undefined
        ? undefined
        : (body.messageCount as number),
    status: body.status,
    createdAt: text(body.createdAt, 'session.createdAt'),
    updatedAt: optionalText(body.updatedAt, 'session.updatedAt'),
    completedAt: optionalText(body.completedAt, 'session.completedAt'),
    assessment:
      body.assessment === undefined || body.assessment === null
        ? undefined
        : parseAssessment(body.assessment),
    trainTrackerReference:
      body.trainTrackerReference === undefined ||
      body.trainTrackerReference === null
        ? undefined
        : parseTrainTrackerReference(body.trainTrackerReference),
    ruasCertification:
      body.ruasCertification === undefined || body.ruasCertification === null
        ? undefined
        : parseRuasCertificationRecord(body.ruasCertification),
    ruasCertificationPending:
      body.ruasCertificationPending === undefined ||
      body.ruasCertificationPending === null
        ? undefined
        : parseRuasCertificationPendingRecord(body.ruasCertificationPending),
  };
}

export function parseUser(value: unknown): AuthUser {
  const body = record(value, 'user');
  const ruasUserId = optionalText(body.ruasUserId, 'user.ruasUserId');
  return {
    id: text(body.id, 'user.id'),
    email: text(body.email, 'user.email'),
    name: text(body.name, 'user.name'),
    role: text(body.role, 'user.role', true),
    bio: text(body.bio, 'user.bio', true),
    ...(ruasUserId ? { ruasUserId } : {}),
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
  meta?: { limit: number; offset: number; total: number };
} {
  const body = record(value, 'response');
  if (!Array.isArray(body.sessions)) {
    throw new Error('sessions harus berupa array.');
  }
  const meta = body.meta === undefined ? undefined : record(body.meta, 'meta');
  return {
    sessions: body.sessions.map(parseLearningSession),
    ...(meta
      ? {
          meta: {
            limit: finiteNumber(meta.limit, 'meta.limit'),
            offset: finiteNumber(meta.offset, 'meta.offset'),
            total: finiteNumber(meta.total, 'meta.total'),
          },
        }
      : {}),
  };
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

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${label} harus berupa angka.`);
  }
  return value;
}

function nullableNumber(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  return finiteNumber(value, label);
}

function nullableText(value: unknown, label: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new Error(`${label} harus berupa string atau null.`);
  }
  return value;
}

function parseRuasIncidentType(value: unknown): RuasIncidentType {
  if (value === 'flood' || value === 'traffic' || value === 'obstacle') {
    return value;
  }
  throw new Error('incidentType RUAS tidak valid.');
}

function parseRuasSeverity(value: unknown): RuasSeverity {
  if (value === 'low' || value === 'medium' || value === 'high') {
    return value;
  }
  throw new Error('severity RUAS tidak valid.');
}

function parseRuasTier(value: unknown): RuasCertificationTier {
  if (
    value === 'baru' ||
    value === 'tersertifikasi' ||
    value === 'terpercaya'
  ) {
    return value;
  }
  throw new Error('tier sertifikasi RUAS tidak valid.');
}

export function parseRuasCertificationRecord(
  value: unknown
): RuasCertificationRecord {
  const body = record(value, 'RuasCertificationRecord');
  if (typeof body.passed !== 'boolean') {
    throw new Error('certification.passed harus berupa boolean.');
  }
  return {
    sessionId: text(body.sessionId, 'certification.sessionId'),
    ruasUserId: text(body.ruasUserId, 'certification.ruasUserId'),
    guideVersion: text(body.guideVersion, 'certification.guideVersion'),
    score: finiteScore(body.score, 'certification.score'),
    passed: body.passed,
    tier: parseRuasTier(body.tier),
    completedAt: text(body.completedAt, 'certification.completedAt'),
    submittedAt: text(body.submittedAt, 'certification.submittedAt'),
    misconceptionCodes: stringArray(
      body.misconceptionCodes,
      'certification.misconceptionCodes'
    ),
  };
}

function parseRuasWeather(value: unknown): RuasWeatherSummary {
  const body = record(value, 'weather');
  return {
    latitude: finiteNumber(body.latitude, 'weather.latitude'),
    longitude: finiteNumber(body.longitude, 'weather.longitude'),
    at: text(body.at, 'weather.at'),
    temperatureC: nullableNumber(body.temperatureC, 'weather.temperatureC'),
    precipitationMm: nullableNumber(
      body.precipitationMm,
      'weather.precipitationMm'
    ),
    precipitationProbability: nullableNumber(
      body.precipitationProbability,
      'weather.precipitationProbability'
    ),
    windSpeedKmh: nullableNumber(body.windSpeedKmh, 'weather.windSpeedKmh'),
    source: text(body.source, 'weather.source'),
    fetchedAt: text(body.fetchedAt, 'weather.fetchedAt'),
    stale: Boolean(body.stale),
  };
}

function parseRuasRoadRisk(value: unknown): RuasRoadRiskSummary {
  const body = record(value, 'roadRisk');
  if (
    body.riskLevel !== 'Rendah' &&
    body.riskLevel !== 'Sedang' &&
    body.riskLevel !== 'Tinggi'
  ) {
    throw new Error('roadRisk.riskLevel tidak valid.');
  }
  return {
    latitude: finiteNumber(body.latitude, 'roadRisk.latitude'),
    longitude: finiteNumber(body.longitude, 'roadRisk.longitude'),
    radiusMeters: finiteNumber(body.radiusMeters, 'roadRisk.radiusMeters'),
    at: text(body.at, 'roadRisk.at'),
    riskScore: finiteNumber(body.riskScore, 'roadRisk.riskScore'),
    riskLevel: body.riskLevel,
    incidentRisk: finiteNumber(body.incidentRisk, 'roadRisk.incidentRisk'),
    weatherRisk: finiteNumber(body.weatherRisk, 'roadRisk.weatherRisk'),
    reasons: stringArray(body.reasons, 'roadRisk.reasons'),
  };
}

function parseRuasIncident(value: unknown, index: number): RuasIncidentSummary {
  const body = record(value, `incidents[${index}]`);
  return {
    id: text(body.id, `incidents[${index}].id`),
    incidentType: parseRuasIncidentType(body.incidentType),
    severity: parseRuasSeverity(body.severity),
    latitude: finiteNumber(body.latitude, `incidents[${index}].latitude`),
    longitude: finiteNumber(body.longitude, `incidents[${index}].longitude`),
    locationLabel: nullableText(
      body.locationLabel,
      `incidents[${index}].locationLabel`
    ),
    status: text(body.status, `incidents[${index}].status`),
    reportCount: finiteNumber(
      body.reportCount,
      `incidents[${index}].reportCount`
    ),
    ongoingAccounts: finiteNumber(
      body.ongoingAccounts,
      `incidents[${index}].ongoingAccounts`
    ),
    createdAt: text(body.createdAt, `incidents[${index}].createdAt`),
    distanceMeters: nullableNumber(
      body.distanceMeters,
      `incidents[${index}].distanceMeters`
    ),
  };
}

function parseRuasStudyCase(value: unknown, index: number): RuasStudyCase {
  const body = record(value, `studyCases[${index}]`);
  if (body.source !== 'ruas-incident' && body.source !== 'ruas-guide') {
    throw new Error(`studyCases[${index}].source tidak valid.`);
  }
  if (
    typeof body.difficulty !== 'string' ||
    !DIFFICULTIES.has(body.difficulty as Difficulty)
  ) {
    throw new Error(`studyCases[${index}].difficulty tidak valid.`);
  }
  return {
    id: text(body.id, `studyCases[${index}].id`),
    source: body.source,
    title: text(body.title, `studyCases[${index}].title`),
    subtitle: text(body.subtitle, `studyCases[${index}].subtitle`),
    topic: text(body.topic, `studyCases[${index}].topic`),
    objectives: text(body.objectives, `studyCases[${index}].objectives`),
    difficulty: body.difficulty as Difficulty,
    keyConcepts: stringArray(
      body.keyConcepts,
      `studyCases[${index}].keyConcepts`
    ),
    incidentType:
      body.incidentType === undefined
        ? undefined
        : parseRuasIncidentType(body.incidentType),
    severity:
      body.severity === undefined
        ? undefined
        : parseRuasSeverity(body.severity),
    locationLabel:
      body.locationLabel === undefined
        ? undefined
        : nullableText(body.locationLabel, `studyCases[${index}].locationLabel`),
    status: optionalText(body.status, `studyCases[${index}].status`),
    isCertificationPreset:
      body.isCertificationPreset === undefined
        ? undefined
        : Boolean(body.isCertificationPreset),
  };
}

function parseRuasGuideInfo(value: unknown): RuasGuideInfo {
  const body = record(value, 'guide');
  return {
    configured: Boolean(body.configured),
    version: optionalText(body.version, 'guide.version'),
    pdfUrl: optionalText(body.pdfUrl, 'guide.pdfUrl'),
    reason: optionalText(body.reason, 'guide.reason'),
  };
}

export function parseRuasStudyCasesResponse(
  value: unknown
): RuasStudyCasesResponse {
  const body = record(value, 'RuasStudyCasesResponse');
  const area = record(body.area, 'area');
  if (
    body.source !== 'live' &&
    body.source !== 'cache' &&
    body.source !== 'degraded'
  ) {
    throw new Error('source studi kasus RUAS tidak valid.');
  }
  if (typeof body.stale !== 'boolean') {
    throw new Error('stale harus berupa boolean.');
  }
  if (!Array.isArray(body.incidents) || !Array.isArray(body.studyCases)) {
    throw new Error('incidents dan studyCases harus berupa array.');
  }

  return {
    area: {
      lat: finiteNumber(area.lat, 'area.lat'),
      lon: finiteNumber(area.lon, 'area.lon'),
      radius: finiteNumber(area.radius, 'area.radius'),
    },
    source: body.source,
    stale: body.stale,
    fetchedAt: text(body.fetchedAt, 'fetchedAt'),
    riskApiAvailable: Boolean(body.riskApiAvailable),
    warnings: Array.isArray(body.warnings)
      ? body.warnings.map((w, idx) => text(w, `warnings[${idx}]`))
      : [],
    ...(body.guide === undefined || body.guide === null
      ? {}
      : { guide: parseRuasGuideInfo(body.guide) }),
    weather:
      body.weather === null || body.weather === undefined
        ? null
        : parseRuasWeather(body.weather),
    roadRisk:
      body.roadRisk === null || body.roadRisk === undefined
        ? null
        : parseRuasRoadRisk(body.roadRisk),
    incidents: body.incidents.map(parseRuasIncident),
    studyCases: body.studyCases.map(parseRuasStudyCase),
  };
}

export function parseRuasCertificationSubmitResponse(
  value: unknown
): RuasCertificationSubmitResponse {
  const body = record(value, 'RuasCertificationSubmitResponse');
  if (body.status === 'pending_sync') {
    const retryAfterSeconds =
      body.retryAfterSeconds === undefined || body.retryAfterSeconds === null
        ? undefined
        : finiteNumber(body.retryAfterSeconds, 'retryAfterSeconds');
    return {
      status: 'pending_sync',
      pending: parseRuasCertificationPendingRecord(body.pending),
      session: parseLearningSession(body.session),
      ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
    };
  }
  return {
    status: 'synced',
    certification: parseRuasCertificationRecord(body.certification),
    session: parseLearningSession(body.session),
  };
}

export function parseRuasCertificationRetryResponse(
  value: unknown
): RuasCertificationRetryResponse {
  const body = record(value, 'RuasCertificationRetryResponse');
  if (!Array.isArray(body.sessions)) {
    throw new Error('sessions harus berupa array.');
  }
  return {
    processed: finiteNumber(body.processed, 'processed'),
    synced: finiteNumber(body.synced, 'synced'),
    pending: finiteNumber(body.pending, 'pending'),
    conflicts: finiteNumber(body.conflicts, 'conflicts'),
    sessions: body.sessions.map(parseLearningSession),
  };
}

export function parseTrainTrackerCatalogResponse(
  value: unknown
): TrainTrackerCatalogResponse {
  const body = record(value, 'TrainTrackerCatalogResponse');
  if (body.source !== 'live' && body.source !== 'cache') {
    throw new Error('source katalog TrainTracker tidak valid.');
  }
  if (!Array.isArray(body.exercises)) {
    throw new Error('exercises harus berupa array.');
  }
  return {
    source: body.source,
    stale: Boolean(body.stale),
    etag: nullableText(body.etag, 'etag'),
    fetchedAt: text(body.fetchedAt, 'fetchedAt'),
    expiresAt: text(body.expiresAt, 'expiresAt'),
    total: finiteNumber(body.total, 'total'),
    sports: Array.isArray(body.sports)
      ? stringArray(body.sports, 'sports', true)
      : [],
    exercises: body.exercises.map(parseTrainTrackerExercise),
    warnings: Array.isArray(body.warnings)
      ? stringArray(body.warnings, 'warnings', true)
      : [],
  };
}

export function parseTrainTrackerExerciseDetailResponse(
  value: unknown
): TrainTrackerExerciseDetailResponse {
  const body = record(value, 'TrainTrackerExerciseDetailResponse');
  if (body.source !== 'live' && body.source !== 'cache') {
    throw new Error('source detail TrainTracker tidak valid.');
  }
  const preset = record(body.sessionPreset, 'sessionPreset');
  if (
    typeof preset.difficulty !== 'string' ||
    !DIFFICULTIES.has(preset.difficulty as Difficulty)
  ) {
    throw new Error('sessionPreset.difficulty tidak valid.');
  }
  return {
    source: body.source,
    stale: Boolean(body.stale),
    fetchedAt: text(body.fetchedAt, 'fetchedAt'),
    exercise: parseTrainTrackerExercise(body.exercise),
    reference: parseTrainTrackerReference(body.reference),
    sessionPreset: {
      topic: text(preset.topic, 'sessionPreset.topic'),
      objectives: text(preset.objectives, 'sessionPreset.objectives'),
      difficulty: preset.difficulty as Difficulty,
    },
    warnings: Array.isArray(body.warnings)
      ? stringArray(body.warnings, 'warnings', true)
      : [],
  };
}

function parseOutdoorSafetyLevel(value: unknown): TrainTrackerOutdoorSafetyLevel {
  if (
    value === 'aman' ||
    value === 'waspada' ||
    value === 'disarankan_indoor' ||
    value === 'tidak_diketahui'
  ) {
    return value;
  }
  throw new Error('safetyLevel tidak valid.');
}

export function parseTrainTrackerOutdoorAdviceResponse(
  value: unknown
): TrainTrackerOutdoorAdviceResponse {
  const body = record(value, 'TrainTrackerOutdoorAdviceResponse');
  const area = record(body.area, 'area');
  if (
    body.basedOn !== 'weather+road-risk' &&
    body.basedOn !== 'weather-only' &&
    body.basedOn !== 'unavailable'
  ) {
    throw new Error('basedOn tidak valid.');
  }
  if (!Array.isArray(body.indoorAlternatives)) {
    throw new Error('indoorAlternatives harus berupa array.');
  }
  return {
    exerciseId: text(body.exerciseId, 'exerciseId'),
    exerciseName: text(body.exerciseName, 'exerciseName'),
    isOutdoor: Boolean(body.isOutdoor),
    area: {
      lat: finiteNumber(area.lat, 'area.lat'),
      lon: finiteNumber(area.lon, 'area.lon'),
      radius: finiteNumber(area.radius, 'area.radius'),
    },
    safetyLevel: parseOutdoorSafetyLevel(body.safetyLevel),
    basedOn: body.basedOn,
    summary: text(body.summary, 'summary'),
    reasons: Array.isArray(body.reasons)
      ? stringArray(body.reasons, 'reasons', true)
      : [],
    bestTimeSuggestion: text(
      body.bestTimeSuggestion,
      'bestTimeSuggestion',
      true
    ),
    weather:
      body.weather === null || body.weather === undefined
        ? null
        : parseRuasWeather(body.weather),
    roadRisk:
      body.roadRisk === null || body.roadRisk === undefined
        ? null
        : parseRuasRoadRisk(body.roadRisk),
    indoorAlternatives: body.indoorAlternatives.map(parseTrainTrackerExercise),
    warnings: Array.isArray(body.warnings)
      ? stringArray(body.warnings, 'warnings', true)
      : [],
    fetchedAt: text(body.fetchedAt, 'fetchedAt'),
    stale: Boolean(body.stale),
  };
}
