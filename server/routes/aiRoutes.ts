import { Router } from 'express';
import { getAiStatus, postCopilot, postEvaluateTitration } from '../controllers/aiController';
import { asyncHandler } from '../middleware/errorHandler';
import { createRateLimiter } from '../middleware/rateLimit';

export const aiRouter = Router();

const aiEvaluationRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many AI evaluation requests. Please wait a few minutes and try again.',
});

const aiCopilotRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many AI Copilot requests. Please wait a few minutes and try again.',
});

aiRouter.get('/status', asyncHandler(getAiStatus));
aiRouter.post('/evaluate-titration', aiEvaluationRateLimiter, asyncHandler(postEvaluateTitration));
aiRouter.post('/copilot', aiCopilotRateLimiter, asyncHandler(postCopilot));
