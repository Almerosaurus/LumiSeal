export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type ReplyType =
  | 'clarify'
  | 'probe-deeper'
  | 'ask-example'
  | 'check-understanding'
  | 'wrap-up';

export interface SessionDocument {
  id: string;
  name: string;
  size?: number;
  uri?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'student';
  text: string;
  createdAt: string;
  replyType?: ReplyType;
}

export interface StudentReply {
  text: string;
  replyType: ReplyType;
}

export interface Assessment {
  overall: number;
  conceptualAccuracy: number;
  completeness: number;
  clarity: number;
  useOfExamples: number;
  misconceptions: string[];
  conceptsToImprove: string[];
  recommendations: string[];
}

export type RuasIncidentType = 'flood' | 'traffic' | 'obstacle';
export type RuasSeverity = 'low' | 'medium' | 'high';
export type RuasCertificationTier = 'baru' | 'tersertifikasi' | 'terpercaya';
export type RuasCertificationPendingStatus = 'pending_sync' | 'conflict';

export type TrainTrackerLevel = 'beginner' | 'intermediate' | 'advanced';

export interface TrainTrackerExerciseGuide {
  muscles: string;
  steps: string[];
  mistakes: string[];
  easier: string;
  harder: string;
}

export interface TrainTrackerExercise {
  id: string;
  sport: string;
  focus: string;
  name: string;
  kind: string;
  equipment: string;
  locations: string[];
  level: TrainTrackerLevel;
  stress: string[];
  dose: string;
  cue: string;
  pattern: string;
  metric: string;
  guide: TrainTrackerExerciseGuide;
}

export interface TrainTrackerExerciseReference {
  exerciseId: string;
  name: string;
  sport: string;
  focus: string;
  level: TrainTrackerLevel;
  locations: string[];
  muscles: string;
  keyPoints: string[];
  commonMistakes: string[];
  cue: string;
  easier: string;
  harder: string;
  fetchedAt: string;
  stale: boolean;
}

export interface TrainTrackerSessionPreset {
  topic: string;
  objectives: string;
  difficulty: Difficulty;
}

export interface TrainTrackerCatalogResponse {
  source: 'live' | 'cache';
  stale: boolean;
  etag: string | null;
  fetchedAt: string;
  expiresAt: string;
  total: number;
  sports: string[];
  exercises: TrainTrackerExercise[];
  warnings: string[];
}

export interface TrainTrackerExerciseDetailResponse {
  source: 'live' | 'cache';
  stale: boolean;
  fetchedAt: string;
  exercise: TrainTrackerExercise;
  reference: TrainTrackerExerciseReference;
  sessionPreset: TrainTrackerSessionPreset;
  warnings: string[];
}

export type TrainTrackerOutdoorSafetyLevel =
  | 'aman'
  | 'waspada'
  | 'disarankan_indoor'
  | 'tidak_diketahui';

export interface TrainTrackerOutdoorAdviceResponse {
  exerciseId: string;
  exerciseName: string;
  isOutdoor: boolean;
  area: {
    lat: number;
    lon: number;
    radius: number;
  };
  safetyLevel: TrainTrackerOutdoorSafetyLevel;
  basedOn: 'weather+road-risk' | 'weather-only' | 'unavailable';
  summary: string;
  reasons: string[];
  bestTimeSuggestion: string;
  weather: RuasWeatherSummary | null;
  roadRisk: RuasRoadRiskSummary | null;
  indoorAlternatives: TrainTrackerExercise[];
  warnings: string[];
  fetchedAt: string;
  stale: boolean;
}

export interface RuasCertificationRecord {
  sessionId: string;
  ruasUserId: string;
  guideVersion: string;
  score: number;
  passed: boolean;
  tier: RuasCertificationTier;
  completedAt: string;
  submittedAt: string;
  misconceptionCodes: string[];
}

export interface RuasCertificationPendingRecord {
  sessionId: string;
  ruasUserId: string;
  guideVersion: string;
  score: number;
  misconceptionCodes: string[];
  status: RuasCertificationPendingStatus;
  attempts: number;
  lastError: string;
  retryAfterAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredRuasCertificationOutboxItem
  extends RuasCertificationPendingRecord {
  userId: string;
}

export interface RuasDeveloperUsage {
  name: string;
  kind: 'mitra' | 'bisnis' | 'integrasi';
  scopes: string[];
  dailyQuota: number;
  requestsToday: number;
  remainingToday: number;
  totalRequests: number;
  lastUsedAt: string | null;
  resetsAt: string;
}

export interface RuasGuideInfo {
  configured: boolean;
  version?: string;
  pdfUrl?: string;
  reason?: string;
}

export interface RuasIncidentSummary {
  id: string;
  incidentType: RuasIncidentType;
  severity: RuasSeverity;
  latitude: number;
  longitude: number;
  locationLabel: string | null;
  status: string;
  reportCount: number;
  ongoingAccounts: number;
  createdAt: string;
  distanceMeters: number | null;
}

export interface RuasWeatherSummary {
  latitude: number;
  longitude: number;
  at: string;
  temperatureC: number | null;
  precipitationMm: number | null;
  precipitationProbability: number | null;
  windSpeedKmh: number | null;
  source: string;
  fetchedAt: string;
  stale: boolean;
}

export interface RuasRoadRiskSummary {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  at: string;
  riskScore: number;
  riskLevel: 'Rendah' | 'Sedang' | 'Tinggi';
  incidentRisk: number;
  weatherRisk: number;
  reasons: string[];
}

export interface RuasStudyCase {
  id: string;
  source: 'ruas-incident' | 'ruas-guide';
  title: string;
  subtitle: string;
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  keyConcepts: string[];
  incidentType?: RuasIncidentType;
  severity?: RuasSeverity;
  locationLabel?: string | null;
  status?: string;
  isCertificationPreset?: boolean;
}

export interface RuasStudyCasesResponse {
  area: {
    lat: number;
    lon: number;
    radius: number;
  };
  source: 'live' | 'cache' | 'degraded';
  stale: boolean;
  fetchedAt: string;
  riskApiAvailable: boolean;
  warnings: string[];
  guide?: RuasGuideInfo;
  weather: RuasWeatherSummary | null;
  roadRisk: RuasRoadRiskSummary | null;
  incidents: RuasIncidentSummary[];
  studyCases: RuasStudyCase[];
}

export interface RuasStatusResponse {
  configured: boolean;
  baseUrl: string;
  integrationKeyConfigured: boolean;
  riskKeyConfigured: boolean;
  integrationUsage: RuasDeveloperUsage | null;
  riskUsage: RuasDeveloperUsage | null;
  guide: RuasGuideInfo;
  warnings: string[];
  checkedAt: string;
}

export interface LearningSession {
  id: string;
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  documents: SessionDocument[];
  messages: ChatMessage[];
  status: 'active' | 'completed';
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  assessment?: Assessment;
  trainTrackerReference?: TrainTrackerExerciseReference;
  ruasCertification?: RuasCertificationRecord;
  ruasCertificationPending?: RuasCertificationPendingRecord;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
  bio: string;
  ruasUserId?: string | null;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface StoredUser extends AuthUser {
  passwordSalt: string;
  passwordHash: string;
}

export interface AccessTokenRecord {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}

export interface RefreshTokenRecord {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  revokedAt?: string;
}

export interface StoredSession {
  userId: string;
  session: LearningSession;
}

export type PartnerSessionStatus = 'pending' | 'completed' | 'cancelled';

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  webhookSecret: string;
  dailyQuota: number;
  usageDate: string;
  usageCount: number;
  totalRequests: number;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

export type PublicApiKey = Omit<ApiKeyRecord, 'keyHash' | 'webhookSecret'> & {
  active: boolean;
};

export interface CreatedApiKey extends PublicApiKey {
  apiKey: string;
  webhookSecret: string;
}

export interface ApiKeyUsage {
  keyId: string;
  name: string;
  keyPrefix: string;
  dailyQuota: number;
  usedToday: number;
  remainingToday: number;
  totalRequests: number;
  quotaDate: string;
  resetsAt: string;
}

export interface PartnerSessionRecord {
  id: string;
  partnerKeyId: string;
  participantRef?: string;
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  guideVersion?: string;
  guidePdfUrl?: string;
  keyConcepts: string[];
  callbackUrl?: string;
  status: PartnerSessionStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  messages: ChatMessage[];
  assessment?: Assessment;
  score?: number;
  misconceptionCodes: string[];
}

export interface PublicPartnerSession {
  id: string;
  partnerKeyId: string;
  participantRef?: string;
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  guideVersion?: string;
  guidePdfUrl?: string;
  keyConcepts: string[];
  hasCallback: boolean;
  status: PartnerSessionStatus;
  sessionUrl: string;
  isExpired: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  messages: ChatMessage[];
  assessment: Assessment | null;
  score: number | null;
  misconceptionCodes: string[];
}

export interface WebhookDeliveryResult {
  attempted: boolean;
  ok: boolean;
  status?: number;
  error?: string;
}

export interface Database {
  version: 1;
  users: StoredUser[];
  accessTokens: AccessTokenRecord[];
  refreshTokens: RefreshTokenRecord[];
  sessions: StoredSession[];
  apiKeys: ApiKeyRecord[];
  partnerSessions: PartnerSessionRecord[];
  ruasCertificationOutbox: StoredRuasCertificationOutboxItem[];
}
