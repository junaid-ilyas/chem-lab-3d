import { Request, Response } from 'express';
import { getStore } from '../config/database';
import {
  AuthenticatedRequest,
  clearSessionCookie,
  setSessionCookie,
} from '../middleware/authMiddleware';
import {
  LoginSchema,
  RegisterSchema,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  toPublicUser,
  verifyPassword,
} from '../models/authModels';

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

  const user = await store.createUser({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: await hashPassword(parsed.data.password),
  });

  const token = generateSessionToken();
  await store.createSession(user.id, hashSessionToken(token));
  setSessionCookie(res, token);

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
  const user = await store.findUserByEmail(parsed.data.email);
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return res.status(401).json({
      error: 'Invalid email or password.',
    });
  }

  const token = generateSessionToken();
  await store.createSession(user.id, hashSessionToken(token));
  setSessionCookie(res, token);

  return res.json({
    user: toPublicUser(user),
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

export function getMe(req: AuthenticatedRequest, res: Response): Response {
  const store = getStore();
  return res.json({
    user: req.authUser ?? null,
    storageMode: store.storageMode,
  });
}
