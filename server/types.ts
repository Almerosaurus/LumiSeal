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
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
  bio: string;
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
}
