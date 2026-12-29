import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { getStore } from '../config/database';
import {
  AuthenticatedRequest,
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  parseCookieHeader,
  setAccessCookie,
  setAuthCookies,
} from '../middleware/authMiddleware';
import { ensureCsrfCookie } from '../middleware/csrfMiddleware';
import {
  ChangePasswordSchema,
  DeleteAccountSchema,
  LoginSchema,
  REFRESH_FAMILY_ABSOLUTE_TTL_MS,
  REFRESH_TOKEN_TTL_SEC,
  RegisterSchema,
  UpdateProfileSchema,
  UserRecord,
  getDummyPasswordHash,
  hashPassword,
  hashToken,
  needsPasswordRehash,
  signAccessToken,
  signRefreshToken,
  toPublicUser,
  verifyPassword,
  verifyRefreshToken,
} from '../models/authModels';

function sendLockoutResponse(res: Response, lockedUntilIso: string, nowMs: number): Response {
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((new Date(lockedUntilIso).getTime() - nowMs) / 1000)
  );
  res.setHeader('Retry-After', String(retryAfterSeconds));
  return res.status(429).json({
    error: 'Account temporarily locked due to repeated failed sign-in attempts. Please try again later.',
  });
}

async function issueNewTokenFamily(res: Response, user: UserRecord): Promise<void> {
  const store = getStore();
  const publicUser = toPublicUser(user);
  const nowMs = Date.now();
  const familyId = crypto.randomUUID();
  const familyAbsoluteExpiresAt = new Date(nowMs + REFRESH_FAMILY_ABSOLUTE_TTL_MS);
  const refreshExpiresMs = Math.min(
    nowMs + REFRESH_TOKEN_TTL_SEC * 1000,
    familyAbsoluteExpiresAt.getTime()
  );
  const refreshExpiresAt = new Date(refreshExpiresMs);

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(publicUser),
    signRefreshToken(user.id, familyId, refreshExpiresMs),
  ]);

  await store.createRefreshToken({
    id: crypto.randomUUID(),
    userId: user.id,
    familyId,
    tokenHash: hashToken(refreshToken),
    expiresAt: refreshExpiresAt,
    familyAbsoluteExpiresAt,
  });

  setAuthCookies(res, accessToken, refreshToken, Math.max(1000, refreshExpiresMs - nowMs));
}

export function getCsrfToken(req: Request, res: Response): Response {
  const csrfToken = ensureCsrfCookie(req, res);
  return res.json({ csrfToken });
}

export async function postRegister(req: Request, res: Response): Promise<Response> {
  const parsed = RegisterSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid registration details',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  if (await store.findUserByEmail(parsed.data.email)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = await store.createUser({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: await hashPassword(parsed.data.password),
  });

  await issueNewTokenFamily(res, user);
  ensureCsrfCookie(req, res);

  return res.status(201).json({
    user: toPublicUser(user),
    storageMode: store.storageMode,
  });
}

export async function postLogin(req: Request, res: Response): Promise<Response> {
  const parsed = LoginSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid login details',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  const nowMs = Date.now();
  const user = await store.findUserByEmail(parsed.data.email);

  if (user?.lockedUntil && new Date(user.lockedUntil).getTime() > nowMs) {
    return sendLockoutResponse(res, user.lockedUntil, nowMs);
  }

  // Always verify against a real scrypt hash to prevent timing-based email enumeration
  const hashToCheck = user ? user.passwordHash : await getDummyPasswordHash();
  const passwordValid = await verifyPassword(parsed.data.password, hashToCheck);

  if (!user || !passwordValid) {
    if (user) {
      const failure = await store.recordFailedLogin(user.id, nowMs);
      if (failure.lockedUntil) {
        return sendLockoutResponse(res, failure.lockedUntil, nowMs);
      }
    }
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  if (needsPasswordRehash(user.passwordHash)) {
    await store.updateUserPassword(user.id, await hashPassword(parsed.data.password));
  }

  await store.clearFailedLogins(user.id);
  await issueNewTokenFamily(res, user);
  ensureCsrfCookie(req, res);

  return res.json({
    user: toPublicUser(user),
    storageMode: store.storageMode,
  });
}

export async function postRefresh(req: Request, res: Response): Promise<Response> {
  const cookies = parseCookieHeader(req.headers.cookie);
  const rawRefresh = cookies[REFRESH_COOKIE_NAME];
  if (!rawRefresh) {
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }

  const claims = await verifyRefreshToken(rawRefresh);
  if (!claims) {
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }

  const store = getStore();
  const tokenHash = hashToken(rawRefresh);
  const record = await store.findRefreshTokenByHash(tokenHash);
  if (!record) {
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }

  if (record.revokedAt !== null) {
    await store.revokeRefreshTokenFamily(record.familyId);
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Refresh token reuse detected. Please sign in again.' });
  }

  const nowMs = Date.now();
  if (
    record.userId !== claims.sub ||
    record.familyId !== claims.fid ||
    record.familyAbsoluteExpiresAt.getTime() <= nowMs
  ) {
    await store.revokeRefreshTokenFamily(record.familyId);
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }

  const user = await store.findUserById(claims.sub);
  if (!user) {
    await store.revokeRefreshTokenFamily(record.familyId);
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }

  const publicUser = toPublicUser(user);
  const nextExpiresMs = Math.min(
    nowMs + REFRESH_TOKEN_TTL_SEC * 1000,
    record.familyAbsoluteExpiresAt.getTime()
  );
  const nextExpiresAt = new Date(nextExpiresMs);

  const [nextAccessToken, nextRefreshToken] = await Promise.all([
    signAccessToken(publicUser),
    signRefreshToken(user.id, record.familyId, nextExpiresMs),
  ]);

  const rotated = await store.rotateRefreshToken(tokenHash, {
    id: crypto.randomUUID(),
    userId: user.id,
    familyId: record.familyId,
    tokenHash: hashToken(nextRefreshToken),
    expiresAt: nextExpiresAt,
    familyAbsoluteExpiresAt: record.familyAbsoluteExpiresAt,
  });

  if (!rotated) {
    await store.revokeRefreshTokenFamily(record.familyId);
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Refresh token reuse detected. Please sign in again.' });
  }

  setAuthCookies(res, nextAccessToken, nextRefreshToken, Math.max(1000, nextExpiresMs - nowMs));

  return res.json({
    user: publicUser,
    storageMode: store.storageMode,
  });
}

export async function postLogout(req: Request, res: Response): Promise<Response> {
  const cookies = parseCookieHeader(req.headers.cookie);
  const rawRefresh = cookies[REFRESH_COOKIE_NAME];
  if (rawRefresh) {
    const store = getStore();
    const claims = await verifyRefreshToken(rawRefresh);
    if (claims) {
      await store.revokeRefreshTokenFamily(claims.fid);
    } else {
      const record = await store.findRefreshTokenByHash(hashToken(rawRefresh));
      if (record) {
        await store.revokeRefreshTokenFamily(record.familyId);
      }
    }
  }
  clearAuthCookies(res);
  return res.json({ ok: true });
}

export function getMe(req: AuthenticatedRequest, res: Response): Response {
  return res.json({
    user: req.authUser ?? null,
    storageMode: getStore().storageMode,
    ...(!req.authUser && req.hasRefreshCookie ? { needsRefresh: true } : {}),
  });
}

export async function patchMe(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const parsed = UpdateProfileSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid profile update',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  const updated = await store.updateUserName(req.authUser!.id, parsed.data.name);
  if (!updated) {
    return res.status(404).json({ error: 'Account not found.' });
  }

  const publicUser = toPublicUser(updated);
  setAccessCookie(res, await signAccessToken(publicUser));

  return res.json({
    user: publicUser,
    storageMode: store.storageMode,
  });
}

export async function postChangePassword(
  req: AuthenticatedRequest,
  res: Response
): Promise<Response> {
  const parsed = ChangePasswordSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid password change request',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  const user = await store.findUserById(req.authUser!.id);
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return res.status(400).json({ error: 'New password must be different from current password.' });
  }

  await store.updateUserPassword(user.id, await hashPassword(parsed.data.newPassword));
  await store.revokeOtherRefreshTokenFamilies(user.id);
  await issueNewTokenFamily(res, user);

  return res.json({ ok: true });
}

export async function deleteMe(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const parsed = DeleteAccountSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Current password is required to delete account.',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  const user = await store.findUserById(req.authUser!.id);
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  await store.deleteUserCascade(user.id);
  clearAuthCookies(res);

  return res.json({ ok: true });
}
