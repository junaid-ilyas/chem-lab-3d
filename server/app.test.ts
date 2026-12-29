import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http, { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from './app';
import { closeDatabase } from './config/database';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from './middleware/authMiddleware';
import { CSRF_COOKIE_NAME } from './middleware/csrfMiddleware';
import { verifyAccessToken } from './models/authModels';

function getSetCookieHeaders(res: Response): string[] {
  if (typeof res.headers.getSetCookie === 'function') {
    return res.headers.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function findSetCookieLine(res: Response, name: string): string {
  const line = getSetCookieHeaders(res).find((entry) => entry.startsWith(`${name}=`));
  assert.ok(line, `Expected Set-Cookie header for ${name}`);
  return line;
}

function extractCookieValue(res: Response, name: string): string {
  const line = findSetCookieLine(res, name);
  const match = line.match(new RegExp(`^${name}=([^;]+)`));
  assert.ok(match, `Expected ${name} value in Set-Cookie header: ${line}`);
  return `${name}=${match[1]}`;
}

function extractCookieRawValue(cookiePair: string): string {
  const eq = cookiePair.indexOf('=');
  return eq >= 0 ? cookiePair.slice(eq + 1) : cookiePair;
}

function extractAuthCookies(res: Response): {
  accessCookie: string;
  refreshCookie: string;
  combined: string;
} {
  const accessCookie = extractCookieValue(res, ACCESS_COOKIE_NAME);
  const refreshCookie = extractCookieValue(res, REFRESH_COOKIE_NAME);
  return {
    accessCookie,
    refreshCookie,
    combined: `${accessCookie}; ${refreshCookie}`,
  };
}

describe('Express API integration (MemoryLabStore)', () => {
  let server: Server;
  let baseUrl: string;
  let csrfCookie: string;
  let csrfToken: string;

  const savedEnv = {
    MONGODB_URI: process.env.MONGODB_URI,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  function apiHeaders(extra?: {
    authCookie?: string;
    json?: boolean;
    forwardedFor?: string;
    origin?: string;
    csrfHeader?: string | null;
    includeCsrfCookie?: boolean;
  }): Record<string, string> {
    const headers: Record<string, string> = {};
    if (extra?.json !== false) {
      headers['content-type'] = 'application/json';
    }
    const cookieParts: string[] = [];
    if (extra?.includeCsrfCookie !== false) {
      cookieParts.push(csrfCookie);
    }
    if (extra?.authCookie) {
      cookieParts.push(extra.authCookie);
    }
    if (cookieParts.length > 0) {
      headers.cookie = cookieParts.join('; ');
    }
    if (extra?.csrfHeader !== null) {
      headers['x-csrf-token'] = extra?.csrfHeader ?? csrfToken;
    }
    if (extra?.forwardedFor) {
      headers['x-forwarded-for'] = extra.forwardedFor;
    }
    if (extra?.origin) {
      headers.origin = extra.origin;
    }
    return headers;
  }

  before(async () => {
    delete process.env.MONGODB_URI;
    delete process.env.GEMINI_API_KEY;
    process.env.NODE_ENV = 'production';
    process.env.COOKIE_SECURE = 'false';

    await closeDatabase();
    const app = await createApp();
    server = http.createServer(app);

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;

    const csrfRes = await fetch(`${baseUrl}/api/auth/csrf`);
    assert.equal(csrfRes.status, 200);
    csrfCookie = extractCookieValue(csrfRes, CSRF_COOKIE_NAME);
    const csrfBody = (await csrfRes.json()) as { csrfToken: string };
    csrfToken = csrfBody.csrfToken;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await closeDatabase();

    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('GET /api/health returns 200 JSON with hardened security headers and no x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/i);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.ok(res.headers.get('permissions-policy'));
    assert.ok(res.headers.get('content-security-policy'));
    assert.ok(res.headers.get('strict-transport-security'));
    assert.equal(res.headers.get('x-powered-by'), null);

    const body = (await res.json()) as { ok: boolean; storageMode: string };
    assert.deepEqual(body, { ok: true, storageMode: 'memory' });

    const meRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(meRes.headers.get('cache-control'), 'no-store');
  });

  it('enforces CSRF double-submit token and same-origin policy on mutating API routes', async () => {
    const missingHeader = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ csrfHeader: null }),
      body: JSON.stringify({ email: 'a@b.test', password: 'Password123!' }),
    });
    assert.equal(missingHeader.status, 403);

    const missingRefreshCsrf = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ csrfHeader: null }),
    });
    assert.equal(missingRefreshCsrf.status, 403);

    const mismatched = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ csrfHeader: '0'.repeat(64) }),
      body: JSON.stringify({ email: 'a@b.test', password: 'Password123!' }),
    });
    assert.equal(mismatched.status, 403);

    const crossOrigin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ origin: 'https://evil.example' }),
      body: JSON.stringify({ email: 'a@b.test', password: 'Password123!' }),
    });
    assert.equal(crossOrigin.status, 403);
  });

  it('rejects weak passwords against the strong password denylist on register', async () => {
    for (const weak of ['password123', 'chemlab123', '12345678']) {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: apiHeaders({ forwardedFor: '10.5.0.1' }),
        body: JSON.stringify({
          name: 'Weak User',
          email: `weak.${weak}@chemlab.test`,
          password: weak,
        }),
      });
      assert.equal(res.status, 400, `Expected 400 for weak password ${weak}`);
    }
  });

  it('GET /api/does-not-exist returns 404 JSON rather than HTML', async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/i);

    const body = (await res.json()) as { error?: string };
    assert.equal(typeof body.error, 'string');
    assert.ok(body.error!.length > 0);
  });

  it('handles full JWT auth lifecycle: register, HttpOnly cookie attributes, duplicate 409, /me, logout, and login', async () => {
    const credentials = {
      name: 'Marie Curie',
      email: 'marie@chemlab.test',
      password: 'RadiumPassword123',
    };

    const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.1' }),
      body: JSON.stringify(credentials),
    });
    assert.equal(registerRes.status, 201);

    const accessLine = findSetCookieLine(registerRes, ACCESS_COOKIE_NAME);
    const refreshLine = findSetCookieLine(registerRes, REFRESH_COOKIE_NAME);
    assert.match(accessLine, /HttpOnly/i);
    assert.match(accessLine, /SameSite=Lax/i);
    assert.match(accessLine, /Path=\/(?:;|$)/i);
    assert.match(refreshLine, /HttpOnly/i);
    assert.match(refreshLine, /SameSite=Lax/i);
    assert.match(refreshLine, /Path=\/api\/auth/i);

    const auth = extractAuthCookies(registerRes);
    const registeredBody = (await registerRes.json()) as {
      user: { id: string; name: string; email: string; role: string; passwordHash?: string };
      storageMode: string;
    };
    assert.equal(registeredBody.user.email, credentials.email);
    assert.equal(registeredBody.user.name, credentials.name);
    assert.equal(registeredBody.user.role, 'user');
    assert.equal(registeredBody.user.passwordHash, undefined);
    assert.equal(registeredBody.storageMode, 'memory');

    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.1' }),
      body: JSON.stringify(credentials),
    });
    assert.equal(dupRes.status, 409);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: auth.accessCookie },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      user: { id: string; email: string; role: string } | null;
      needsRefresh?: boolean;
    };
    assert.equal(meBody.user?.id, registeredBody.user.id);
    assert.equal(meBody.user?.email, credentials.email);
    assert.equal(meBody.user?.role, 'user');
    assert.equal(meBody.needsRefresh, undefined);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: auth.combined }),
    });
    assert.equal(logoutRes.status, 200);
    const logoutBody = (await logoutRes.json()) as { ok: boolean };
    assert.equal(logoutBody.ok, true);

    // Refresh token family is revoked on logout
    const refreshAfterLogout = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: auth.refreshCookie, forwardedFor: '10.10.0.2' }),
    });
    assert.equal(refreshAfterLogout.status, 401);

    // Non-existent email returns identical generic 401 error
    const missingUserLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.2' }),
      body: JSON.stringify({ email: 'nobody@chemlab.test', password: 'WrongPassword999' }),
    });
    assert.equal(missingUserLogin.status, 401);
    const missingBody = (await missingUserLogin.json()) as { error: string };
    assert.equal(missingBody.error, 'Invalid email or password.');

    const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.3' }),
      body: JSON.stringify({ email: credentials.email, password: 'WrongPassword999' }),
    });
    assert.equal(badLoginRes.status, 401);
    const badBody = (await badLoginRes.json()) as { error: string };
    assert.equal(badBody.error, 'Invalid email or password.');

    const goodLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.4' }),
      body: JSON.stringify({ email: credentials.email, password: credentials.password }),
    });
    assert.equal(goodLoginRes.status, 200);
    const freshAuth = extractAuthCookies(goodLoginRes);

    const meAfterLoginRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: freshAuth.accessCookie },
    });
    assert.equal(meAfterLoginRes.status, 200);
    const meAfterLoginBody = (await meAfterLoginRes.json()) as { user: { id: string; role: string } | null };
    assert.equal(meAfterLoginBody.user?.id, registeredBody.user.id);
    assert.equal(meAfterLoginBody.user?.role, 'user');
  });

  it('signals needsRefresh on GET /api/auth/me, rotates refresh tokens, and detects replay reuse across the token family', async () => {
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.15.0.1' }),
      body: JSON.stringify({
        name: 'Dorothy Hodgkin',
        email: 'dorothy@chemlab.test',
        password: 'CrystalPassword9!',
      }),
    });
    assert.equal(reg.status, 201);
    const initial = extractAuthCookies(reg);

    // Sending only chemlab_refresh returns user: null with needsRefresh: true
    const meNeedsRefreshRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: initial.refreshCookie },
    });
    assert.equal(meNeedsRefreshRes.status, 200);
    const meNeedsRefreshBody = (await meNeedsRefreshRes.json()) as {
      user: unknown;
      storageMode: string;
      needsRefresh?: boolean;
    };
    assert.equal(meNeedsRefreshBody.user, null);
    assert.equal(meNeedsRefreshBody.needsRefresh, true);

    // Missing/wrong-type refresh cookie fails with 401
    const badRefresh = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({
        authCookie: `${REFRESH_COOKIE_NAME}=${extractCookieRawValue(initial.accessCookie)}`,
        forwardedFor: '10.15.0.2',
      }),
    });
    assert.equal(badRefresh.status, 401);

    // Valid refresh rotates both access & refresh cookies
    const rotatedRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: initial.refreshCookie, forwardedFor: '10.15.0.2' }),
    });
    assert.equal(rotatedRes.status, 200);
    const rotated = extractAuthCookies(rotatedRes);
    assert.notEqual(rotated.refreshCookie, initial.refreshCookie);

    const meWithRotated = (await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: rotated.accessCookie } })
    ).json()) as { user: { email: string } | null };
    assert.equal(meWithRotated.user?.email, 'dorothy@chemlab.test');

    // Replaying the OLD refresh token triggers reuse detection and revokes the whole family
    const replayRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: initial.refreshCookie, forwardedFor: '10.15.0.2' }),
    });
    assert.equal(replayRes.status, 401);
    const replayBody = (await replayRes.json()) as { error: string };
    assert.match(replayBody.error, /reuse/i);

    // Even the NEWEST refresh token in that family is now revoked
    const newestAfterReuse = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: rotated.refreshCookie, forwardedFor: '10.15.0.2' }),
    });
    assert.equal(newestAfterReuse.status, 401);
  });

  it('enforces progressive per-account lockout after 5 consecutive failed logins', async () => {
    const email = 'lockout.user@chemlab.test';
    const password = 'ValidLockPassword9!';

    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.20.0.1' }),
      body: JSON.stringify({ name: 'Lock Test', email, password }),
    });
    assert.equal(reg.status, 201);

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: apiHeaders({ forwardedFor: `10.20.0.${attempt + 1}` }),
        body: JSON.stringify({ email, password: 'WrongPassword1!' }),
      });
      assert.equal(res.status, 401);
    }

    const lockedRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.20.0.10' }),
      body: JSON.stringify({ email, password: 'WrongPassword1!' }),
    });
    assert.equal(lockedRes.status, 429);
    assert.ok(lockedRes.headers.get('retry-after'));

    const blockedGood = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.20.0.11' }),
      body: JSON.stringify({ email, password }),
    });
    assert.equal(blockedGood.status, 429);
  });

  it('enforces auth, payload size limit, and IDOR isolation on /api/runs', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/runs`);
    assert.equal(unauthRes.status, 401);

    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.30.0.1' }),
      body: JSON.stringify({
        name: 'Alice Owner',
        email: 'alice.runs@chemlab.test',
        password: 'AlicePassword123',
      }),
    });
    assert.equal(regA.status, 201);
    const authA = extractAuthCookies(regA);

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.30.0.2' }),
      body: JSON.stringify({
        name: 'Bob Intruder',
        email: 'bob.runs@chemlab.test',
        password: 'BobPassword123',
      }),
    });
    assert.equal(regB.status, 201);
    const authB = extractAuthCookies(regB);

    const createRunRes = await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: authA.accessCookie }),
      body: JSON.stringify({
        experiment: 'titration',
        title: 'Strong Acid Standardization',
        mode: 'guided',
        score: 95,
        grade: 'A',
        integrityScore: 100,
        summary: 'Reached equivalence point at 25.00 mL.',
        payload: { dispensedVolume: 25.0, finalPh: 7.0 },
      }),
    });
    assert.equal(createRunRes.status, 201);
    const createdBody = (await createRunRes.json()) as { run: { id: string; title: string } };
    assert.ok(createdBody.run.id);

    const oversizedRes = await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: authA.accessCookie }),
      body: JSON.stringify({
        experiment: 'titration',
        title: 'Oversized Run',
        summary: 'Contains payload exceeding 64 KB.',
        payload: { blob: 'x'.repeat(70 * 1024) },
      }),
    });
    assert.equal(oversizedRes.status, 400);

    const idorDeleteRes = await fetch(`${baseUrl}/api/runs/${createdBody.run.id}`, {
      method: 'DELETE',
      headers: apiHeaders({ authCookie: authB.accessCookie }),
    });
    assert.equal(idorDeleteRes.status, 404);

    const ownerDeleteRes = await fetch(`${baseUrl}/api/runs/${createdBody.run.id}`, {
      method: 'DELETE',
      headers: apiHeaders({ authCookie: authA.accessCookie }),
    });
    assert.equal(ownerDeleteRes.status, 200);
  });

  it('POST /api/ai/evaluate-titration rejects invalid/oversized payloads with 400 and returns deterministic fallback honoring indicatorUsed', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/ai/evaluate-titration`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.40.0.1' }),
      body: JSON.stringify({
        finalPh: 25,
        theoreticalVeq: -5,
      }),
    });
    assert.equal(invalidRes.status, 400);

    const oversizedRes = await fetch(`${baseUrl}/api/ai/evaluate-titration`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.40.0.1' }),
      body: JSON.stringify({
        actionLog: Array.from({ length: 105 }, (_, i) => `Action ${i}`),
      }),
    });
    assert.equal(oversizedRes.status, 400);

    const validRes = await fetch(`${baseUrl}/api/ai/evaluate-titration`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.40.0.1' }),
      body: JSON.stringify({
        acidType: 'hydrochloric_acid',
        experimentName: 'Acid-Base Titration (HCl + NaOH)',
        analyte: '25.00 mL of 0.100 M HCl',
        titrant: '0.100 M NaOH',
        theoreticalVeq: 25.0,
        dispensedVolume: 25.1,
        finalPh: 7.05,
        indicatorUsed: 'bromothymol_blue',
        colorObserved: 'emerald green',
        actionLog: ['Added Bromothymol Blue', 'Dispensed 25.10 mL NaOH'],
        integrityScore: 98,
      }),
    });
    assert.equal(validRes.status, 200);
    const evaluation = (await validRes.json()) as {
      grade: string;
      score: number;
      stoichiometry: string;
      indicatorMechanism: string;
    };

    assert.equal(evaluation.grade, 'A');
    assert.equal(evaluation.score, 99);
    assert.match(evaluation.indicatorMechanism, /Bromothymol Blue/i);
    assert.match(evaluation.stoichiometry, /HCl/i);

    const multiAnalytes = [
      { acidType: 'hydrochloric_acid', veq: 25.0, ph: 7.0, indicator: 'phenolphthalein', pattern: /HCl/ },
      { acidType: 'acetic_acid', veq: 25.0, ph: 8.64, indicator: 'phenolphthalein', pattern: /CH3COOH/ },
      { acidType: 'diprotic', veq: 50.0, ph: 7.15, indicator: 'phenolphthalein', pattern: /H2SO4.*2 NaOH/ },
      { acidType: 'triprotic', veq: 75.0, ph: 11.9, indicator: 'phenolphthalein', pattern: /H3PO4.*3 NaOH/ },
      { acidType: 'redox_oxalate', veq: 10.0, ph: 1.15, indicator: 'kmno4', pattern: /2 MnO4-.*5 C2O4\^2-/ },
    ] as const;

    for (const item of multiAnalytes) {
      const res = await fetch(`${baseUrl}/api/ai/evaluate-titration`, {
        method: 'POST',
        headers: apiHeaders({ forwardedFor: '10.40.0.1' }),
        body: JSON.stringify({
          acidType: item.acidType,
          theoreticalVeq: item.veq,
          dispensedVolume: item.veq,
          finalPh: item.ph,
          indicatorUsed: item.indicator,
        }),
      });
      assert.equal(res.status, 200, `Expected 200 for acidType=${item.acidType}`);
      const body = (await res.json()) as { score: number; stoichiometry: string };
      assert.equal(body.score, 100);
      assert.match(body.stoichiometry, item.pattern);
    }
  });

  it('supports profile rename re-minting access JWT, password change revoking old families, certificates, saved rigs, and cascading DELETE /api/auth/me', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.50.0.1' }),
      body: JSON.stringify({
        name: 'Linus Pauling',
        email: 'linus.optiona@chemlab.test',
        password: 'InitialPassword123',
      }),
    });
    assert.equal(regRes.status, 201);
    const auth1 = extractAuthCookies(regRes);

    const login2Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.50.0.2' }),
      body: JSON.stringify({
        email: 'linus.optiona@chemlab.test',
        password: 'InitialPassword123',
      }),
    });
    assert.equal(login2Res.status, 200);
    const auth2 = extractAuthCookies(login2Res);

    const renameRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PATCH',
      headers: apiHeaders({ authCookie: auth1.accessCookie }),
      body: JSON.stringify({ name: 'Dr. Linus Pauling' }),
    });
    assert.equal(renameRes.status, 200);
    const renamedAccessCookie = extractCookieValue(renameRes, ACCESS_COOKIE_NAME);
    const renamedClaims = await verifyAccessToken(extractCookieRawValue(renamedAccessCookie));
    assert.equal(renamedClaims?.name, 'Dr. Linus Pauling');

    const badPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: renamedAccessCookie, forwardedFor: '10.50.0.3' }),
      body: JSON.stringify({
        currentPassword: 'NotTheCurrentPassword',
        newPassword: 'UpdatedPassword456',
      }),
    });
    assert.equal(badPwRes.status, 401);

    const goodPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: renamedAccessCookie, forwardedFor: '10.50.0.3' }),
      body: JSON.stringify({
        currentPassword: 'InitialPassword123',
        newPassword: 'UpdatedPassword456',
      }),
    });
    assert.equal(goodPwRes.status, 200);
    const rotatedAuth = extractAuthCookies(goodPwRes);
    assert.notEqual(rotatedAuth.refreshCookie, auth1.refreshCookie);

    // Both old refresh token families must be revoked
    const oldRefresh1 = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: auth1.refreshCookie, forwardedFor: '10.50.0.3' }),
    });
    assert.equal(oldRefresh1.status, 401);

    const oldRefresh2 = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: auth2.refreshCookie, forwardedFor: '10.50.0.3' }),
    });
    assert.equal(oldRefresh2.status, 401);

    // Fresh cookies from password change still work
    const meRotated = (await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: rotatedAuth.accessCookie } })
    ).json()) as { user: { name: string } | null };
    assert.equal(meRotated.user?.name, 'Dr. Linus Pauling');

    const refreshAfterPw = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: rotatedAuth.refreshCookie, forwardedFor: '10.50.0.3' }),
    });
    assert.equal(refreshAfterPw.status, 200);
    const activeAuth = extractAuthCookies(refreshAfterPw);

    const otherReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.50.0.4' }),
      body: JSON.stringify({
        name: 'Other User',
        email: 'other.optiona@chemlab.test',
        password: 'OtherPassword123',
      }),
    });
    assert.equal(otherReg.status, 201);
    const otherAuth = extractAuthCookies(otherReg);

    const runRes = await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: activeAuth.accessCookie }),
      body: JSON.stringify({
        experiment: 'titration',
        title: 'Acetic Acid Endpoint Verification',
        mode: 'guided',
        score: 96,
        grade: 'A',
        integrityScore: 100,
        summary: 'Reached phenolphthalein endpoint at 25.02 mL.',
        payload: { dispensedVolume: 25.02, finalPh: 8.7 },
      }),
    });
    assert.equal(runRes.status, 201);
    const createdRun = (await runRes.json()) as { run: { id: string } };

    const idorCertRes = await fetch(`${baseUrl}/api/runs/${createdRun.run.id}/certificate`, {
      headers: { cookie: otherAuth.accessCookie },
    });
    assert.equal(idorCertRes.status, 404);

    const certRes = await fetch(`${baseUrl}/api/runs/${createdRun.run.id}/certificate`, {
      headers: { cookie: activeAuth.accessCookie },
    });
    assert.equal(certRes.status, 200);
    assert.match(await certRes.text(), /Dr\. Linus Pauling/);

    const createRigRes = await fetch(`${baseUrl}/api/rigs`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: activeAuth.accessCookie }),
      body: JSON.stringify({
        experiment: 'titration',
        name: 'Half-Built Stand',
        mode: 'build_rig',
        stagedIds: ['retort_stand', 'burette_clamp'],
      }),
    });
    assert.equal(createRigRes.status, 201);
    const createdRig = (await createRigRes.json()) as { rig: { id: string } };

    const idorDeleteRigRes = await fetch(`${baseUrl}/api/rigs/${createdRig.rig.id}`, {
      method: 'DELETE',
      headers: apiHeaders({ authCookie: otherAuth.accessCookie }),
    });
    assert.equal(idorDeleteRigRes.status, 404);

    // DELETE /api/auth/me requires current password and cascades cleanup
    const badDelete = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'DELETE',
      headers: apiHeaders({ authCookie: activeAuth.accessCookie, forwardedFor: '10.50.0.5' }),
      body: JSON.stringify({ currentPassword: 'WrongPassword!' }),
    });
    assert.equal(badDelete.status, 401);

    const goodDelete = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'DELETE',
      headers: apiHeaders({ authCookie: activeAuth.accessCookie, forwardedFor: '10.50.0.5' }),
      body: JSON.stringify({ currentPassword: 'UpdatedPassword456' }),
    });
    assert.equal(goodDelete.status, 200);

    const meAfterDelete = (await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: activeAuth.accessCookie } })
    ).json()) as { user: unknown };
    assert.equal(meAfterDelete.user, null);

    const refreshAfterDelete = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: apiHeaders({ authCookie: activeAuth.refreshCookie, forwardedFor: '10.50.0.5' }),
    });
    assert.equal(refreshAfterDelete.status, 401);
  });
});
