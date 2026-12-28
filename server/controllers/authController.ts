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
  UpdateUserRoleSchema,
  UserRole,
  extractSessionMetadata,
  generateSessionToken,
  getDummyPasswordHash,
  hashPassword,
  hashSessionToken,
  needsPasswordRehash,
  toPublicSession,
  toPublicUser,
  verifyPassword,
} from '../models/authModels';

function resolveBootstrapRole(email: string): UserRole {
  const bootstrapEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (bootstrapEmail && bootstrapEmail === email.toLowerCase()) {
    return 'admin';
  }
  return 'student';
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
  const existing = await store.findUserByEmail(parsed.data.email);
  if (existing) {
    return res.status(409).json({
      error: 'An account with this email already exists.',
    });
  }

  const role = resolveBootstrapRole(parsed.data.email);
  const user = await store.createUser({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: await hashPassword(parsed.data.password),
    role,
  });

  const meta = extractSessionMetadata(req);
  const token = generateSessionToken();
  await store.createSession(user.id, hashSessionToken(token), meta);
  setSessionCookie(res, token);
  ensureCsrfCookie(req, res);

  await store.appendAuditLog({
    userId: user.id,
    email: user.email,
    event: 'register',
    ipPrefix: meta.ipPrefix,
    userAgent: meta.userAgent,
    detail: `Account registered with role ${role}`,
  });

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
  const meta = extractSessionMetadata(req);
  const nowMs = Date.now();
  const user = await store.findUserByEmail(parsed.data.email);

  // Per-account progressive lockout check
  if (user?.lockedUntil) {
    const lockedUntilMs = new Date(user.lockedUntil).getTime();
    if (lockedUntilMs > nowMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: 'Account temporarily locked due to repeated failed sign-in attempts. Please try again later.',
      });
    }
  }

  // Always run scrypt verification to prevent timing-based email enumeration
  const hashToCheck = user ? user.passwordHash : await getDummyPasswordHash();
  const passwordValid = await verifyPassword(parsed.data.password, hashToCheck);

  if (!user || !passwordValid) {
    if (user) {
      const failure = await store.recordFailedLogin(user.id, nowMs);
      await store.appendAuditLog({
        userId: user.id,
        email: user.email,
        event: failure.lockedUntil ? 'account_locked' : 'login_failed',
        ipPrefix: meta.ipPrefix,
        userAgent: meta.userAgent,
        detail: failure.lockedUntil
          ? `Account locked after ${failure.failedLoginAttempts} failed attempts`
          : `Failed attempt ${failure.failedLoginAttempts}`,
      });

      if (failure.lockedUntil) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((new Date(failure.lockedUntil).getTime() - nowMs) / 1000)
        );
        res.setHeader('Retry-After', String(retryAfterSeconds));
        return res.status(429).json({
          error: 'Account temporarily locked due to repeated failed sign-in attempts. Please try again later.',
        });
      }
    }

    return res.status(401).json({
      error: 'Invalid email or password.',
    });
  }

  // Transparent lazy re-hash for legacy password hashes
  if (needsPasswordRehash(user.passwordHash)) {
    const upgradedHash = await hashPassword(parsed.data.password);
    await store.updateUserPassword(user.id, upgradedHash);
  }

  // Promote bootstrap admin email if configured
  let activeUser = user;
  if (resolveBootstrapRole(user.email) === 'admin' && user.role !== 'admin') {
    const promoted = await store.updateUserRole(user.id, 'admin');
    if (promoted) activeUser = promoted;
  }

  await store.clearFailedLogins(user.id);

  const token = generateSessionToken();
  await store.createSession(user.id, hashSessionToken(token), meta);
  setSessionCookie(res, token);
  ensureCsrfCookie(req, res);

  await store.appendAuditLog({
    userId: user.id,
    email: user.email,
    event: 'login_success',
    ipPrefix: meta.ipPrefix,
    userAgent: meta.userAgent,
  });

  return res.json({
    user: toPublicUser(activeUser),
    storageMode: store.storageMode,
  });
}

export async function postLogout(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const store = getStore();
  if (req.sessionTokenHash) {
    await store.deleteSessionByTokenHash(req.sessionTokenHash);
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
}

export async function postLogoutAll(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const store = getStore();
  const meta = extractSessionMetadata(req);
  await store.deleteAllSessionsForUser(req.authUser!.id);
  clearSessionCookie(res);

  await store.appendAuditLog({
    userId: req.authUser!.id,
    email: req.authUser!.email,
    event: 'logout_all',
    ipPrefix: meta.ipPrefix,
    userAgent: meta.userAgent,
    detail: 'Signed out all active device sessions',
  });

  return res.json({ ok: true });
}

export function getMe(req: AuthenticatedRequest, res: Response): Response {
  const store = getStore();
  return res.json({
    user: req.authUser ?? null,
    storageMode: store.storageMode,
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
  const meta = extractSessionMetadata(req);
  const user = await store.findUserById(req.authUser!.id);
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return res.status(400).json({ error: 'New password must be different from current password.' });
  }

  const nextHash = await hashPassword(parsed.data.newPassword);
  await store.updateUserPassword(user.id, nextHash);
  await store.deleteOtherSessionsForUser(user.id, req.sessionTokenHash);

  // Rotate the active session token immediately on password change
  if (req.sessionTokenHash) {
    const newToken = generateSessionToken();
    const newTokenHash = hashSessionToken(newToken);
    const rotated = await store.rotateSessionToken(req.sessionTokenHash, newTokenHash);
    if (rotated) {
      setSessionCookie(res, newToken);
    } else {
      await store.createSession(user.id, newTokenHash, meta);
      setSessionCookie(res, newToken);
    }
  }

  await store.appendAuditLog({
    userId: user.id,
    email: user.email,
    event: 'password_changed',
    ipPrefix: meta.ipPrefix,
    userAgent: meta.userAgent,
    detail: 'Password updated, active session rotated, and other sessions revoked',
  });

  return res.json({ ok: true });
}

export async function getSessions(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const store = getStore();
  const sessions = await store.listSessionsByUser(req.authUser!.id);
  return res.json({
    sessions: sessions.map((s) => toPublicSession(s, req.sessionTokenHash)),
  });
}

export async function deleteSession(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const sessionId = String(req.params.sessionId ?? '').trim();
  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID is required.' });
  }

  const store = getStore();
  const meta = extractSessionMetadata(req);
  const removed = await store.deleteSessionById(req.authUser!.id, sessionId);
  if (!removed) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  if (req.sessionId === sessionId) {
    clearSessionCookie(res);
  }

  await store.appendAuditLog({
    userId: req.authUser!.id,
    email: req.authUser!.email,
    event: 'session_revoked',
    ipPrefix: meta.ipPrefix,
    userAgent: meta.userAgent,
    detail: `Revoked session ${sessionId.slice(0, 8)}`,
  });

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
  const meta = extractSessionMetadata(req);
  const user = await store.findUserById(req.authUser!.id);
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  await store.appendAuditLog({
    userId: user.id,
    email: user.email,
    event: 'account_deleted',
    ipPrefix: meta.ipPrefix,
    userAgent: meta.userAgent,
    detail: 'Account and associated runs/rigs deleted by owner',
  });

  await store.deleteUserCascade(user.id);
  clearSessionCookie(res);

  return res.json({ ok: true });
}

export async function getAuditLogs(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const store = getStore();
  const logs = await store.listAuditLogsByUser(req.authUser!.id, 30);
  return res.json({ logs });
}

export async function patchAdminUserRole(
  req: AuthenticatedRequest,
  res: Response
): Promise<Response> {
  const userId = String(req.params.userId ?? '').trim();
  if (!userId) {
    return res.status(400).json({ error: 'User ID is required.' });
  }

  const parsed = UpdateUserRoleSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid role update.',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  const meta = extractSessionMetadata(req);
  const updated = await store.updateUserRole(userId, parsed.data.role);
  if (!updated) {
    return res.status(404).json({ error: 'User not found.' });
  }

  await store.appendAuditLog({
    userId: updated.id,
    email: updated.email,
    event: 'role_updated',
    ipPrefix: meta.ipPrefix,
    userAgent: meta.userAgent,
    detail: `Role updated to ${parsed.data.role} by ${req.authUser!.id}`,
  });

  return res.json({
    user: toPublicUser(updated),
  });
}
