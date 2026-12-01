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
  uri: string;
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

export interface LearningSession {
  id: string;
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  documents: PdfDocument[];
  messages: ChatMessage[];
  status: SessionStatus;
  createdAt: string;
  completedAt?: string;
  assessment?: Assessment;
}

export interface CreateSessionInput {
  topic: string;
  objectives: string;
  difficulty: Difficulty;
  documents: PdfDocument[];
}

export interface UserProfile {
  name: string;
  role: string;
  bio: string;
}
