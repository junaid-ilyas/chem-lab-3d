import { Request, Response } from 'express';
import { getStore } from '../config/database';
import {
  AuthenticatedRequest,
  clearSessionCookie,
  setSessionCookie,
} from '../middleware/authMiddleware';
import { ensureCsrfCookie } from '../middleware/csrfMiddleware';
import {
  ChangePasswordSchema,
  DeleteAccountSchema,
  LoginSchema,
  RegisterSchema,
  UpdateProfileSchema,
  generateSessionToken,
  getDummyPasswordHash,
  hashPassword,
  hashSessionToken,
  needsPasswordRehash,
  toPublicUser,
  verifyPassword,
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

  const token = generateSessionToken();
  await store.createSession(user.id, hashSessionToken(token));
  setSessionCookie(res, token);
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

  const token = generateSessionToken();
  await store.createSession(user.id, hashSessionToken(token));
  setSessionCookie(res, token);
  ensureCsrfCookie(req, res);

  return res.json({
    user: toPublicUser(user),
    storageMode: store.storageMode,
  });
}

export async function postLogout(req: AuthenticatedRequest, res: Response): Promise<Response> {
  if (req.sessionTokenHash) {
    await getStore().deleteSessionByTokenHash(req.sessionTokenHash);
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
}

export function getMe(req: AuthenticatedRequest, res: Response): Response {
  return res.json({
    user: req.authUser ?? null,
    storageMode: getStore().storageMode,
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

  return res.json({
    user: toPublicUser(updated),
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
  await store.deleteOtherSessionsForUser(user.id, req.sessionTokenHash);

  // Rotate the active session token immediately on password change
  if (req.sessionTokenHash) {
    const newToken = generateSessionToken();
    const newTokenHash = hashSessionToken(newToken);
    const rotated = await store.rotateSessionToken(req.sessionTokenHash, newTokenHash);
    if (!rotated) {
      await store.createSession(user.id, newTokenHash);
    }
    setSessionCookie(res, newToken);
  }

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
  clearSessionCookie(res);

  return res.json({ ok: true });
}
