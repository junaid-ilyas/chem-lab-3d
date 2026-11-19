import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { NextFunction, Request, Response } from 'express';
import { createRateLimiter } from './rateLimit';

interface MockResponseState {
  statusCode: number | null;
  headers: Record<string, string>;
  body: unknown;
}

function createMockReq(ip: string): Request {
  return {
    ip,
    socket: { remoteAddress: ip },
  } as unknown as Request;
}

function createMockRes(): { res: Response; state: MockResponseState } {
  const state: MockResponseState = {
    statusCode: null,
    headers: {},
    body: null,
  };

  const res = {
    setHeader(name: string, value: string | number) {
      state.headers[name.toLowerCase()] = String(value);
      return this;
    },
    status(code: number) {
      state.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      state.body = payload;
      return this;
    },
  } as unknown as Response;

  return { res, state };
}

function invokeLimiter(
  limiter: ReturnType<typeof createRateLimiter>,
  ip: string
): { nextCalled: boolean; state: MockResponseState } {
  const req = createMockReq(ip);
  const { res, state } = createMockRes();
  let nextCalled = false;
  const next: NextFunction = () => {
    nextCalled = true;
  };

  limiter(req, res, next);
  return { nextCalled, state };
}

describe('createRateLimiter', () => {
  it('allows requests up to maxRequests within the window and blocks excess with 429 and Retry-After', () => {
    const customMessage = 'Rate limit exceeded for test endpoint.';
    const limiter = createRateLimiter({
      windowMs: 5_000,
      maxRequests: 3,
      message: customMessage,
    });

    for (let i = 0; i < 3; i += 1) {
      const result = invokeLimiter(limiter, '127.0.0.10');
      assert.equal(result.nextCalled, true, `request ${i + 1} should pass`);
      assert.equal(result.state.statusCode, null);
    }

    const blocked = invokeLimiter(limiter, '127.0.0.10');
    assert.equal(blocked.nextCalled, false);
    assert.equal(blocked.state.statusCode, 429);
    assert.deepEqual(blocked.state.body, { error: customMessage });

    const retryAfter = Number(blocked.state.headers['retry-after']);
    assert.equal(Number.isInteger(retryAfter), true);
    assert.ok(retryAfter >= 1 && retryAfter <= 5, `expected Retry-After in 1..5, got ${retryAfter}`);
  });

  it('tracks rate-limit buckets independently per client IP', () => {
    const limiter = createRateLimiter({
      windowMs: 5_000,
      maxRequests: 2,
    });

    assert.equal(invokeLimiter(limiter, '10.0.0.1').nextCalled, true);
    assert.equal(invokeLimiter(limiter, '10.0.0.1').nextCalled, true);
    const blockedA = invokeLimiter(limiter, '10.0.0.1');
    assert.equal(blockedA.nextCalled, false);
    assert.equal(blockedA.state.statusCode, 429);

    // A different client IP should still be allowed
    const allowedB = invokeLimiter(limiter, '10.0.0.2');
    assert.equal(allowedB.nextCalled, true);
    assert.equal(allowedB.state.statusCode, null);
  });

  it('resets the request count after windowMs expires', async () => {
    const limiter = createRateLimiter({
      windowMs: 60,
      maxRequests: 2,
    });

    assert.equal(invokeLimiter(limiter, '192.168.1.50').nextCalled, true);
    assert.equal(invokeLimiter(limiter, '192.168.1.50').nextCalled, true);

    const blocked = invokeLimiter(limiter, '192.168.1.50');
    assert.equal(blocked.nextCalled, false);
    assert.equal(blocked.state.statusCode, 429);
    assert.ok(Number(blocked.state.headers['retry-after']) >= 1);

    await new Promise((resolve) => setTimeout(resolve, 100));

    const afterReset1 = invokeLimiter(limiter, '192.168.1.50');
    assert.equal(afterReset1.nextCalled, true);
    assert.equal(afterReset1.state.statusCode, null);

    const afterReset2 = invokeLimiter(limiter, '192.168.1.50');
    assert.equal(afterReset2.nextCalled, true);

    const blockedAgain = invokeLimiter(limiter, '192.168.1.50');
    assert.equal(blockedAgain.nextCalled, false);
    assert.equal(blockedAgain.state.statusCode, 429);
  });
});
