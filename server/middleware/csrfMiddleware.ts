import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { SESSION_IDLE_TTL_MS } from '../models/authModels';
import { isSecureCookie, parseCookieHeader } from './authMiddleware';

export const CSRF_COOKIE_NAME = 'chemlab_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const HEX_TOKEN_REGEX = /^[a-f0-9]{64}$/i;

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAllowedHosts(req: Request): Set<string> {
  const allowed = new Set<string>();
  const reqHost = req.get('host');
  if (reqHost) allowed.add(reqHost.toLowerCase());

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).host.toLowerCase());
    } catch {
      // Ignore invalid APP_URL placeholder values
    }
  }
  return allowed;
}

export function ensureCsrfCookie(req: Request, res: Response): string {
  const existingLocal = (res.locals as { csrfToken?: string } | undefined)?.csrfToken;
  if (existingLocal && HEX_TOKEN_REGEX.test(existingLocal)) {
    return existingLocal;
  }

  const cookies = parseCookieHeader(req.headers.cookie);
  const existing = cookies[CSRF_COOKIE_NAME];
  if (existing && HEX_TOKEN_REGEX.test(existing)) {
    if (res.locals) {
      (res.locals as { csrfToken?: string }).csrfToken = existing;
    }
    return existing;
  }

  const token = crypto.randomBytes(32).toString('hex');
  if (res.locals) {
    (res.locals as { csrfToken?: string }).csrfToken = token;
  }
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false, // Readable by same-origin client JS for double-submit X-CSRF-Token header
    sameSite: 'lax',
    secure: isSecureCookie(),
    maxAge: SESSION_IDLE_TTL_MS,
    path: '/',
  });
  return token;
}

export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    ensureCsrfCookie(req, res);
    next();
    return;
  }

  // 1. Origin / Referer enforcement against cross-site request forgery
  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');
  const sourceHeader = originHeader || refererHeader;
  if (sourceHeader) {
    try {
      const sourceHost = new URL(sourceHeader).host.toLowerCase();
      const allowedHosts = getAllowedHosts(req);
      if (!allowedHosts.has(sourceHost)) {
        res.status(403).json({ error: 'Cross-origin request blocked by CSRF policy.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Cross-origin request blocked by CSRF policy.' });
      return;
    }
  }

  // 2. Double-submit cookie / header verification
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (
    !cookieToken ||
    !headerToken ||
    !HEX_TOKEN_REGEX.test(cookieToken) ||
    !HEX_TOKEN_REGEX.test(headerToken) ||
    !timingSafeStringEqual(cookieToken, headerToken)
  ) {
    res.status(403).json({
      error: 'Missing or invalid CSRF token. Refresh the page and try again.',
    });
    return;
  }

  next();
}
