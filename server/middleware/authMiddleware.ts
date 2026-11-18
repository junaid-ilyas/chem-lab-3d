import { NextFunction, Request, Response } from 'express';
import { getStore } from '../config/database';
import {
  SESSION_TTL_MS,
  UserPublic,
  hashSessionToken,
  toPublicUser,
} from '../models/authModels';

export const SESSION_COOKIE_NAME = 'chemlab_session';

export interface AuthenticatedRequest extends Request {
  authUser?: UserPublic;
  sessionTokenHash?: string;
}

function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

export async function attachAuth(
  req: AuthenticatedRequest,
  _res: Response,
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
    if (user) {
      req.authUser = toPublicUser(user);
      req.sessionTokenHash = tokenHash;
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
