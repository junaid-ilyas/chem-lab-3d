import { NextFunction, Request, Response } from 'express';
import { getStore } from '../config/database';
import {
  SESSION_IDLE_TTL_MS,
  SESSION_ROTATION_INTERVAL_MS,
  SESSION_TTL_MS,
  UserPublic,
  UserRole,
  generateSessionToken,
  hashSessionToken,
  toPublicUser,
} from '../models/authModels';

export const SESSION_COOKIE_NAME = 'chemlab_session';
const TOUCH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export interface AuthenticatedRequest extends Request {
  authUser?: UserPublic;
  sessionTokenHash?: string;
  sessionId?: string;
}

export function isSecureCookie(): boolean {
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (override === 'false' || override === '0') return false;
  if (override === 'true' || override === '1') return true;
  return process.env.NODE_ENV === 'production';
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        // Preserve raw value if percent-encoding is malformed so other cookies still parse
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export function setSessionCookie(res: Response, token: string, maxAgeMs = SESSION_TTL_MS): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    maxAge: maxAgeMs,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    path: '/',
  });
}

export async function attachAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookies = parseCookieHeader(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (!rawToken) {
      next();
      return;
    }

    const tokenHash = hashSessionToken(rawToken);
    const store = getStore();
    const session = await store.findSessionByTokenHash(tokenHash);
    if (!session) {
      next();
      return;
    }

    const user = await store.findUserById(session.userId);
    if (!user) {
      next();
      return;
    }

    req.authUser = toPublicUser(user);
    req.sessionTokenHash = tokenHash;
    req.sessionId = session.id;

    const nowMs = Date.now();
    const rotatedMs = new Date(session.rotatedAt).getTime();
    const lastActiveMs = new Date(session.lastActiveAt).getTime();

    if (nowMs - rotatedMs >= SESSION_ROTATION_INTERVAL_MS) {
      const nextToken = generateSessionToken();
      const nextHash = hashSessionToken(nextToken);
      const rotated = await store.rotateSessionToken(tokenHash, nextHash, nowMs);
      if (rotated) {
        req.sessionTokenHash = nextHash;
        const remainingMs = Math.max(
          1000,
          Math.min(SESSION_IDLE_TTL_MS, rotated.absoluteExpiresAt.getTime() - nowMs)
        );
        setSessionCookie(res, nextToken, remainingMs);
      }
    } else if (nowMs - lastActiveMs >= TOUCH_INTERVAL_MS) {
      await store.touchSession(tokenHash, nowMs);
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser) {
    res.status(401).json({
      error: 'Authentication required. Sign in or create an account to save and manage lab runs.',
    });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({
        error: 'Authentication required.',
      });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({
        error: 'Insufficient permissions for this resource.',
      });
      return;
    }
    next();
  };
}

export function requireVerifiedEmail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser) {
    res.status(401).json({
      error: 'Authentication required.',
    });
    return;
  }
  if (!req.authUser.emailVerifiedAt) {
    res.status(403).json({
      error: 'Verified email address required for this action.',
    });
    return;
  }
  next();
}
