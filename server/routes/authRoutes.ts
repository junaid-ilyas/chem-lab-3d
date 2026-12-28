import { NextFunction, Request, Response, Router } from 'express';
import {
  deleteMe,
  deleteSession,
  getAuditLogs,
  getCsrfToken,
  getMe,
  getSessions,
  patchAdminUserRole,
  patchMe,
  postChangePassword,
  postLogin,
  postLogout,
  postLogoutAll,
  postRegister,
} from '../controllers/authController';
import { requireAuth, requireRole } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/errorHandler';
import { createRateLimiter } from '../middleware/rateLimit';

export const authRouter = Router();

function noStoreHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
}

authRouter.use(noStoreHeaders);

const registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyPrefix: 'auth_register',
  usePersistentStore: true,
  message: 'Too many registration attempts. Please try again later.',
});

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyPrefix: 'auth_login',
  usePersistentStore: true,
  message: 'Too many login attempts. Please try again later.',
});

const passwordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyPrefix: 'auth_password',
  usePersistentStore: true,
  message: 'Too many password update attempts. Please try again later.',
});

const deleteAccountRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  keyPrefix: 'auth_delete',
  usePersistentStore: true,
  message: 'Too many account deletion attempts. Please try again later.',
});

authRouter.get('/csrf', getCsrfToken);
authRouter.get('/me', getMe);
authRouter.patch('/me', requireAuth, asyncHandler(patchMe));
authRouter.delete('/me', requireAuth, deleteAccountRateLimiter, asyncHandler(deleteMe));
authRouter.post(
  '/change-password',
  requireAuth,
  passwordRateLimiter,
  asyncHandler(postChangePassword)
);
authRouter.post('/register', registerRateLimiter, asyncHandler(postRegister));
authRouter.post('/login', loginRateLimiter, asyncHandler(postLogin));
authRouter.post('/logout', asyncHandler(postLogout));
authRouter.post('/logout-all', requireAuth, asyncHandler(postLogoutAll));
authRouter.get('/sessions', requireAuth, asyncHandler(getSessions));
authRouter.delete('/sessions/:sessionId', requireAuth, asyncHandler(deleteSession));
authRouter.get('/audit-logs', requireAuth, asyncHandler(getAuditLogs));
authRouter.patch(
  '/admin/users/:userId/role',
  requireAuth,
  requireRole('admin'),
  asyncHandler(patchAdminUserRole)
);
