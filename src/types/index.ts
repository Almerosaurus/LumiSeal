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

export interface RuasCertificationSubmitResponse {
  certification: RuasCertificationRecord;
  session: LearningSession;
}

export interface LearningSession {
  id: string;
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  documents: PdfDocument[];
  messages: ChatMessage[];
  status: SessionStatus;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  assessment?: Assessment;
  ruasCertification?: RuasCertificationRecord;
}

export interface CreateSessionInput {
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  documents: PdfDocument[];
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  bio: string;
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
