import { NextFunction, Request, Response } from 'express';
import { getStore } from '../config/database';
import {
  ACCESS_TOKEN_TTL_SEC,
  REFRESH_TOKEN_TTL_SEC,
  UserPublic,
  toPublicUser,
  verifyAccessToken,
} from '../models/authModels';

export const ACCESS_COOKIE_NAME = 'chemlab_access';
export const REFRESH_COOKIE_NAME = 'chemlab_refresh';

export interface AuthenticatedRequest extends Request {
  authUser?: UserPublic;
  hasRefreshCookie?: boolean;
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

export function setAccessCookie(res: Response, accessToken: string): void {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    maxAge: ACCESS_TOKEN_TTL_SEC * 1000,
    path: '/',
  });
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  refreshMaxAgeMs = REFRESH_TOKEN_TTL_SEC * 1000
): void {
  setAccessCookie(res, accessToken);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    maxAge: refreshMaxAgeMs,
    path: '/api/auth',
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    path: '/',
  });
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    path: '/api/auth',
  });
}

export async function attachAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookies = parseCookieHeader(req.headers.cookie);
    req.hasRefreshCookie = Boolean(cookies[REFRESH_COOKIE_NAME]);

    const rawAccessToken = cookies[ACCESS_COOKIE_NAME];
    if (!rawAccessToken) {
      next();
      return;
    }

    const claims = await verifyAccessToken(rawAccessToken);
    if (!claims) {
      next();
      return;
    }

    const user = await getStore().findUserById(claims.sub);
    if (!user) {
      next();
      return;
    }

    req.authUser = toPublicUser(user);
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
