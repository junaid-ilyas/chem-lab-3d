import { Router } from 'express';
import {
  getMe,
  postLogin,
  postLogout,
  postRegister,
} from '../controllers/authController';
import { asyncHandler } from '../middleware/errorHandler';
import { createRateLimiter } from '../middleware/rateLimit';

export const authRouter = Router();

const registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many registration attempts. Please try again later.',
});

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many login attempts. Please try again later.',
});

authRouter.get('/me', getMe);
authRouter.post('/register', registerRateLimiter, asyncHandler(postRegister));
authRouter.post('/login', loginRateLimiter, asyncHandler(postLogin));
authRouter.post('/logout', asyncHandler(postLogout));
