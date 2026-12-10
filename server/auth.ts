import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import type {
  AccessTokenRecord,
  AuthUser,
  RefreshTokenRecord,
  StoredUser,
  Tokens,
} from './types.ts';

const scrypt = promisify(scryptCallback);
const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function hashPassword(
  password: string
): Promise<{ salt: string; hash: string }> {
  const salt = randomBytes(16).toString('base64');
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return { salt, hash: hash.toString('base64') };
}

export async function verifyPassword(
  password: string,
  user: StoredUser
): Promise<boolean> {
  const actual = (await scrypt(password, user.passwordSalt, 64)) as Buffer;
  const expected = Buffer.from(user.passwordHash, 'base64');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function publicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    bio: user.bio,
    ...(user.ruasUserId ? { ruasUserId: user.ruasUserId } : {}),
  };
}

export function createUser(
  name: string,
  email: string,
  passwordSalt: string,
  passwordHash: string
): StoredUser {
  return {
    id: randomUUID(),
    email,
    name,
    role: 'Pelajar',
    bio: '',
    passwordSalt,
    passwordHash,
  };
}

export function issueTokens(userId: string): {
  tokens: Tokens;
  accessRecord: AccessTokenRecord;
  refreshRecord: RefreshTokenRecord;
} {
  const accessToken = randomBytes(32).toString('base64url');
  const refreshToken = randomBytes(32).toString('base64url');
  const now = Date.now();

  return {
    tokens: { accessToken, refreshToken },
    accessRecord: {
      tokenHash: hashToken(accessToken),
      userId,
      expiresAt: new Date(now + ACCESS_TOKEN_TTL_MS).toISOString(),
    },
    refreshRecord: {
      tokenHash: hashToken(refreshToken),
      userId,
      expiresAt: new Date(now + REFRESH_TOKEN_TTL_MS).toISOString(),
    },
  };
}
