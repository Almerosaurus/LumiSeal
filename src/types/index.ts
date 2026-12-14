export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type ReplyType =
  | 'clarify'
  | 'probe-deeper'
  | 'ask-example'
  | 'check-understanding'
  | 'wrap-up';

export interface PdfDocument {
  id: string;
  name: string;
  size?: number;
  /** Device-local URI. It is omitted from server-synced documents. */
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

export type SessionStatus = 'active' | 'completed';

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

export interface RuasGuideInfo {
  configured: boolean;
  version?: string;
  pdfUrl?: string;
  reason?: string;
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

export interface RuasCertificationSubmitInput {
  sessionId: string;
  ruasUserId: string;
  guideVersion?: string;
}

export type RuasCertificationSubmitResponse =
  | {
      status: 'synced';
      certification: RuasCertificationRecord;
      session: LearningSession;
    }
  | {
      status: 'pending_sync';
      pending: RuasCertificationPendingRecord;
      session: LearningSession;
      retryAfterSeconds?: number;
    };

export interface RuasCertificationRetryResponse {
  processed: number;
  synced: number;
  pending: number;
  conflicts: number;
  sessions: LearningSession[];
}

export type ThemePreference = 'system' | 'light' | 'dark';

export type SubscriptionTier = 'free' | 'pro';
export type SubscriptionPlanId = 'pro_monthly' | 'pro_yearly';
export type SubscriptionStatus = 'active' | 'cancelled';
export type PaymentMethod =
  | 'qris'
  | 'ewallet_gopay'
  | 'ewallet_ovo'
  | 'ewallet_dana'
  | 'card';

export type LumiPersonaStyle =
  | 'curious'
  | 'socratic'
  | 'supportive'
  | 'exam-prep';

export interface UserSubscription {
  tier: SubscriptionTier;
  planId: SubscriptionPlanId | null;
  status: SubscriptionStatus;
  startedAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  paymentMethod: PaymentMethod | null;
  lastInvoiceId: string | null;
}

export interface SubscriptionPlanDefinition {
  id: SubscriptionPlanId;
  name: string;
  tagline: string;
  interval: 'month' | 'year';
  durationDays: number;
  priceIdr: number;
  monthlyEquivalentIdr: number;
  savingsPercent: number;
  badge?: string;
  features: string[];
}

export interface SubscriptionInvoice {
  id: string;
  planId: SubscriptionPlanId;
  amountIdr: number;
  currency: 'IDR';
  paymentMethod: PaymentMethod;
  status: 'paid' | 'failed';
  createdAt: string;
  paidAt: string | null;
  referenceCode: string;
}

export interface LearningSession {
  id: string;
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  personaStyle?: LumiPersonaStyle;
  documents: PdfDocument[];
  messages: ChatMessage[];
  /** True when the full transcript has been fetched; false for list summaries. */
  detailLoaded?: boolean;
  /** Total messages on the server when messages is summarized as an empty array. */
  messageCount?: number;
  status: SessionStatus;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  assessment?: Assessment;
  trainTrackerReference?: TrainTrackerExerciseReference;
  ruasCertification?: RuasCertificationRecord;
  ruasCertificationPending?: RuasCertificationPendingRecord;
}

export interface CreateSessionInput {
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  personaStyle?: LumiPersonaStyle;
  documents: PdfDocument[];
  trainTrackerReference?: TrainTrackerExerciseReference;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  bio: string;
  ruasUserId?: string | null;
}

export type AuthUser = UserProfile;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface SessionRequest {
  session: Pick<
    LearningSession,
    'id' | 'topic' | 'objectives' | 'difficulty'
  >;
  messages: ChatMessage[];
}
