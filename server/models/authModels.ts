import crypto from 'node:crypto';
import { z } from 'zod';

export const UserRoleSchema = z.enum(['student', 'instructor', 'admin']);
export type UserRole = z.infer<typeof UserRoleSchema>;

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

export const UpdateUserRoleSchema = z.object({
  role: UserRoleSchema,
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof DeleteAccountSchema>;
export type UpdateUserRoleInput = z.infer<typeof UpdateUserRoleSchema>;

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

export interface SessionMetadata {
  userAgent: string;
  ipPrefix: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: string;
  lastActiveAt: string;
  rotatedAt: string;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
  /** Minimum of idleExpiresAt and absoluteExpiresAt; indexed for MongoDB TTL auto-expiry. */
  expiresAt: Date;
  userAgent: string;
  ipPrefix: string;
}

export interface SessionPublic {
  id: string;
  createdAt: string;
  lastActiveAt: string;
  userAgent: string;
  ipPrefix: string;
  isCurrent: boolean;
}

export type AuthAuditEventType =
  | 'register'
  | 'login_success'
  | 'login_failed'
  | 'account_locked'
  | 'password_changed'
  | 'password_reset'
  | 'session_revoked'
  | 'logout_all'
  | 'email_verified'
  | 'role_updated'
  | 'account_deleted';

export interface AuthAuditLogRecord {
  id: string;
  userId: string | null;
  email?: string;
  event: AuthAuditEventType;
  timestamp: string;
  ipPrefix: string;
  userAgent: string;
  detail?: string;
}

export const SESSION_IDLE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days sliding window
export const SESSION_TTL_MS = SESSION_IDLE_TTL_MS; // backwards-compatible export
export const SESSION_ABSOLUTE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days hard cap
export const SESSION_ROTATION_INTERVAL_MS = 1000 * 60 * 60 * 24; // 24 hours sliding token rotation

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

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function truncateIpPrefix(rawIp: string | undefined): string {
  if (!rawIp) return 'local';
  const cleaned = rawIp.trim().replace(/^::ffff:/i, '');
  if (!cleaned || cleaned === '::1' || cleaned === '127.0.0.1') {
    return 'local';
  }
  // IPv4 -> /24 prefix
  const v4 = cleaned.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/);
  if (v4) {
    return `${v4[1]}.${v4[2]}.${v4[3]}.0/24`;
  }
  // IPv6 -> first 3 hextets /48 prefix
  if (cleaned.includes(':')) {
    const groups = cleaned.split(':').filter((g) => g.length > 0);
    if (groups.length >= 3) {
      return `${groups.slice(0, 3).join(':')}::/48`;
    }
    return 'ipv6';
  }
  return cleaned.slice(0, 24);
}

export function extractSessionMetadata(req: {
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
  socket?: { remoteAddress?: string };
}): SessionMetadata {
  const rawUa = req.headers?.['user-agent'];
  const uaString = Array.isArray(rawUa) ? rawUa[0] ?? '' : rawUa ?? '';
  const userAgent = uaString.trim().slice(0, 180) || 'Unknown client';
  const rawIp = req.ip || req.socket?.remoteAddress;
  return {
    userAgent,
    ipPrefix: truncateIpPrefix(rawIp),
  };
}

export function toPublicUser(user: UserRecord): UserPublic {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? 'student',
    createdAt: user.createdAt,
    emailVerifiedAt: user.emailVerifiedAt ?? null,
  };
}

export function toPublicSession(session: SessionRecord, currentTokenHash?: string): SessionPublic {
  return {
    id: session.id,
    createdAt: session.createdAt,
    lastActiveAt: session.lastActiveAt,
    userAgent: session.userAgent,
    ipPrefix: session.ipPrefix,
    isCurrent: Boolean(currentTokenHash && session.tokenHash === currentTokenHash),
  };
}
