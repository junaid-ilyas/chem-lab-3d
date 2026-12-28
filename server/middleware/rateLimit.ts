import { NextFunction, Request, RequestHandler, Response } from 'express';
import { getStore } from '../config/database';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyPrefix?: string;
  usePersistentStore?: boolean;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const {
    windowMs,
    maxRequests,
    message = 'Too many requests. Please try again later.',
    keyPrefix = 'rl',
    usePersistentStore = false,
  } = options;
  const buckets = new Map<string, RateLimitBucket>();

  const prune = (now: number): void => {
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  };

  // Periodically prune expired buckets without keeping the Node event loop alive.
  const cleanupTimer = setInterval(() => prune(Date.now()), Math.max(windowMs, 60_000));
  cleanupTimer.unref();

  const applyInMemory = (clientKey: string, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size > 10_000) {
      prune(now);
    }

    const existing = buckets.get(clientKey);
    if (!existing || existing.resetAt <= now) {
      buckets.set(clientKey, {
        count: 1,
        resetAt: now + windowMs,
      });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: message });
      return;
    }

    next();
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const clientKey = `${keyPrefix}:${clientIp}`;

    if (usePersistentStore) {
      const store = getStore();
      if (store.storageMode === 'mongodb' && typeof store.incrementRateLimit === 'function') {
        store
          .incrementRateLimit(clientKey, windowMs)
          .then(({ count, resetAt }) => {
            if (count > maxRequests) {
              const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
              res.setHeader('Retry-After', String(retryAfterSeconds));
              res.status(429).json({ error: message });
              return;
            }
            next();
          })
          .catch(() => {
            applyInMemory(clientKey, res, next);
          });
        return;
      }
    }

    // Keep default path 100% synchronous for zero-config dev & unit tests
    applyInMemory(clientKey, res, next);
  };
}
