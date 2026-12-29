import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';

export type UserRole = 'user';

export interface AuthProviderLink {
  provider: 'google';
  providerUserId: string;
  linkedAt: string;
}

export const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'qwertyuiop',
  'admin123',
  'welcome1',
  'letmein1',
  'chemlab123',
  'abc12345',
  'iloveyou',
  'monkey123',
  'dragon123',
  'football',
  'baseball',
  'passw0rd',
  '00000000',
  '11111111',
]);

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    return 'This password is too common. Choose a stronger password.';
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const classCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (password.length >= 10) {
    if (!(hasLower || hasUpper) || !(hasDigit || hasSymbol)) {
      return 'Passwords with 10+ characters must include at least one letter and one number or symbol.';
    }
    return null;
  }

  // 8–9 characters require at least 3 of 4 character classes
  if (classCount < 3) {
    return 'Use 10+ characters (letter + number/symbol), or 8+ with upper, lower, and a number or symbol.';
  }
  return null;
}

export const StrongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be 128 characters or fewer')
  .superRefine((val, ctx) => {
    const issue = validatePasswordStrength(val);
    if (issue) {
      ctx.addIssue({ code: 'custom', message: issue });
    }
  });

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: StrongPasswordSchema,
});

export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: StrongPasswordSchema,
});

export const DeleteAccountSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof DeleteAccountSchema>;

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  emailVerifiedAt: string | null;
}

export interface UserRecord extends UserPublic {
  passwordHash: string;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  authProviders?: AuthProviderLink[];
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: Date;
  familyAbsoluteExpiresAt: Date;
  revokedAt: string | null;
  replacedByTokenHash: string | null;
}

export interface AccessTokenClaims {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  typ: 'access';
  iss: string;
  aud: string;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenClaims {
  sub: string;
  fid: string;
  typ: 'refresh';
  iss: string;
  aud: string;
  jti: string;
  iat?: number;
  exp?: number;
}

export const ACCESS_TOKEN_TTL_SEC = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SEC = 7 * 24 * 60 * 60; // 7 days idle TTL
export const SESSION_IDLE_TTL_MS = REFRESH_TOKEN_TTL_SEC * 1000; // Shared with CSRF cookie TTL
export const REFRESH_FAMILY_ABSOLUTE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days family hard cap
export const JWT_ISSUER = 'chemlab-3d';
export const JWT_AUDIENCE = 'chemlab-3d-web';

const encoder = new TextEncoder();
let ephemeralAccessSecret: string | null = null;
let ephemeralRefreshSecret: string | null = null;

function getAccessSecretKey(): Uint8Array {
  const configured = process.env.JWT_ACCESS_SECRET?.trim();
  if (configured && configured.length > 0) {
    return encoder.encode(configured);
  }
  if (!ephemeralAccessSecret) {
    ephemeralAccessSecret = crypto.randomBytes(32).toString('hex');
  }
  return encoder.encode(ephemeralAccessSecret);
}

function getRefreshSecretKey(): Uint8Array {
  const configured = process.env.JWT_REFRESH_SECRET?.trim();
  if (configured && configured.length > 0) {
    return encoder.encode(configured);
  }
  if (!ephemeralRefreshSecret) {
    ephemeralRefreshSecret = crypto.randomBytes(32).toString('hex');
  }
  return encoder.encode(ephemeralRefreshSecret);
}

export async function signAccessToken(user: UserPublic): Promise<string> {
  const jti = crypto.randomUUID();
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: 'user' as UserRole,
    typ: 'access',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SEC}s`)
    .sign(getAccessSecretKey());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getAccessSecretKey(), {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ['HS256'],
    });
    if (
      payload.typ !== 'access' ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string' ||
      payload.role !== 'user' ||
      typeof payload.jti !== 'string' ||
      payload.jti.length === 0
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: 'user',
      typ: 'access',
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
      jti: payload.jti,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export async function signRefreshToken(
  userId: string,
  familyId: string,
  expiresAtMs?: number
): Promise<string> {
  const jti = crypto.randomUUID();
  const targetMs = expiresAtMs ?? Date.now() + REFRESH_TOKEN_TTL_SEC * 1000;
  const expSec = Math.floor(targetMs / 1000);
  return new SignJWT({
    fid: familyId,
    typ: 'refresh',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(expSec)
    .sign(getRefreshSecretKey());
}

export async function verifyRefreshToken(token: string): Promise<RefreshTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getRefreshSecretKey(), {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ['HS256'],
    });
    if (
      payload.typ !== 'refresh' ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      typeof payload.fid !== 'string' ||
      payload.fid.length === 0 ||
      typeof payload.jti !== 'string' ||
      payload.jti.length === 0
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      fid: payload.fid,
      typ: 'refresh',
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
      jti: payload.jti,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export const LOCKOUT_THRESHOLD_1 = 5;
export const LOCKOUT_DURATION_1_MS = 5 * 60 * 1000; // 5 minutes
export const LOCKOUT_THRESHOLD_2 = 10;
export const LOCKOUT_DURATION_2_MS = 30 * 60 * 1000; // 30 minutes

export function computeLockoutUntil(failedAttempts: number, nowMs = Date.now()): string | null {
  if (failedAttempts >= LOCKOUT_THRESHOLD_2) {
    return new Date(nowMs + LOCKOUT_DURATION_2_MS).toISOString();
  }
  if (failedAttempts >= LOCKOUT_THRESHOLD_1) {
    return new Date(nowMs + LOCKOUT_DURATION_1_MS).toISOString();
  }
  return null;
}

const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const CURRENT_SCRYPT_PREFIX = `scrypt$N=${SCRYPT_N},r=${SCRYPT_R},p=${SCRYPT_P}$`;

function scryptDerive(
  password: string,
  salt: string,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptDerive(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return `${CURRENT_SCRYPT_PREFIX}${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return false;
    const [, paramStr, salt, keyHex] = parts;
    if (!paramStr || !salt || !keyHex) return false;

    const paramMatch = paramStr.match(/^N=(\d+),r=(\d+),p=(\d+)$/);
    if (!paramMatch) return false;

    const N = Number(paramMatch[1]);
    const r = Number(paramMatch[2]);
    const p = Number(paramMatch[3]);
    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || N < 1024 || r < 1 || p < 1) {
      return false;
    }

    const storedBuf = Buffer.from(keyHex, 'hex');
    if (storedBuf.length === 0) return false;

    try {
      const derived = await scryptDerive(password, salt, storedBuf.length, {
        N,
        r,
        p,
        maxmem: Math.max(SCRYPT_MAXMEM, 256 * N * r),
      });
      if (derived.length !== storedBuf.length) return false;
      return crypto.timingSafeEqual(derived, storedBuf);
    } catch {
      return false;
    }
  }

  // Legacy format: <saltHex>:<keyHex> (Node default N=16384, r=8, p=1)
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (storedBuf.length === 0) return false;
  try {
    const derived = await scryptDerive(password, salt, storedBuf.length, {
      N: 16384,
      r: 8,
      p: 1,
      maxmem: SCRYPT_MAXMEM,
    });
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function needsPasswordRehash(storedHash: string): boolean {
  return !storedHash.startsWith(CURRENT_SCRYPT_PREFIX);
}

let dummyPasswordHashPromise: Promise<string> | null = null;

export function getDummyPasswordHash(): Promise<string> {
  if (!dummyPasswordHashPromise) {
    dummyPasswordHashPromise = hashPassword('dummy-timing-guard-ChemLab!9');
  }
  return dummyPasswordHashPromise;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toPublicUser(user: UserRecord): UserPublic {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: 'user',
    createdAt: user.createdAt,
    emailVerifiedAt: user.emailVerifiedAt ?? null,
  };
}
