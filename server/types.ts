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

export interface Database {
  version: 1;
  users: StoredUser[];
  accessTokens: AccessTokenRecord[];
  refreshTokens: RefreshTokenRecord[];
  sessions: StoredSession[];
}
