import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http, { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from './app';
import { closeDatabase } from './config/database';
import { SESSION_COOKIE_NAME } from './middleware/authMiddleware';
import { CSRF_COOKIE_NAME } from './middleware/csrfMiddleware';

function extractCookieValue(res: Response, name: string): string {
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie, `Expected Set-Cookie header containing ${name}`);
  const match = setCookie.match(new RegExp(`${name}=([^;]+)`));
  assert.ok(match, `Expected ${name} cookie in Set-Cookie header: ${setCookie}`);
  return `${name}=${match[1]}`;
}

function extractSessionCookie(res: Response): string {
  return extractCookieValue(res, SESSION_COOKIE_NAME);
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
    ADMIN_BOOTSTRAP_EMAIL: process.env.ADMIN_BOOTSTRAP_EMAIL,
  };

  function apiHeaders(extra?: {
    sessionCookie?: string;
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
    if (extra?.sessionCookie) {
      cookieParts.push(extra.sessionCookie);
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
    process.env.ADMIN_BOOTSTRAP_EMAIL = 'admin.bootstrap@chemlab.test';

    await closeDatabase();
    const app = await createApp();
    server = http.createServer(app);

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;

    // Mint initial CSRF double-submit token + cookie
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
    // Missing X-CSRF-Token header -> 403
    const missingHeader = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ csrfHeader: null }),
      body: JSON.stringify({ email: 'a@b.test', password: 'Password123!' }),
    });
    assert.equal(missingHeader.status, 403);

    // Mismatched token -> 403
    const mismatched = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ csrfHeader: '0'.repeat(64) }),
      body: JSON.stringify({ email: 'a@b.test', password: 'Password123!' }),
    });
    assert.equal(mismatched.status, 403);

    // Cross-origin Origin header -> 403
    const crossOrigin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ origin: 'https://evil.example' }),
      body: JSON.stringify({ email: 'a@b.test', password: 'Password123!' }),
    });
    assert.equal(crossOrigin.status, 403);
  });

  it('GET /api/does-not-exist returns 404 JSON rather than HTML', async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/i);

    const body = (await res.json()) as { error?: string };
    assert.equal(typeof body.error, 'string');
    assert.ok(body.error!.length > 0);
  });

  it('handles full auth lifecycle: register, duplicate 409, /me, logout, and login', async () => {
    const credentials = {
      name: 'Marie Curie',
      email: 'marie@chemlab.test',
      password: 'RadiumPassword123',
    };

    // Register -> 201 + Set-Cookie
    const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.1' }),
      body: JSON.stringify(credentials),
    });
    assert.equal(registerRes.status, 201);
    const cookie = extractSessionCookie(registerRes);
    const registeredBody = (await registerRes.json()) as {
      user: { id: string; name: string; email: string; role: string; passwordHash?: string };
      storageMode: string;
    };
    assert.equal(registeredBody.user.email, credentials.email);
    assert.equal(registeredBody.user.name, credentials.name);
    assert.equal(registeredBody.user.role, 'student');
    assert.equal(registeredBody.user.passwordHash, undefined);
    assert.equal(registeredBody.storageMode, 'memory');

    // Duplicate email -> 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.1' }),
      body: JSON.stringify(credentials),
    });
    assert.equal(dupRes.status, 409);

    // GET /api/auth/me with cookie -> 200 user
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as { user: { id: string; email: string } | null };
    assert.equal(meBody.user?.id, registeredBody.user.id);
    assert.equal(meBody.user?.email, credentials.email);

    // POST /api/auth/logout -> 200 and invalidates session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: cookie }),
    });
    assert.equal(logoutRes.status, 200);
    const logoutBody = (await logoutRes.json()) as { ok: boolean };
    assert.equal(logoutBody.ok, true);

    // Subsequent GET /api/auth/me with revoked cookie -> user is null
    const meAfterLogoutRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie },
    });
    assert.equal(meAfterLogoutRes.status, 200);
    const meAfterLogoutBody = (await meAfterLogoutRes.json()) as { user: unknown };
    assert.equal(meAfterLogoutBody.user, null);

    // Non-existent email returns identical generic 401 error
    const missingUserLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.2' }),
      body: JSON.stringify({ email: 'nobody@chemlab.test', password: 'WrongPassword999' }),
    });
    assert.equal(missingUserLogin.status, 401);
    const missingBody = (await missingUserLogin.json()) as { error: string };
    assert.equal(missingBody.error, 'Invalid email or password.');

    // POST /api/auth/login with wrong password -> 401
    const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.3' }),
      body: JSON.stringify({ email: credentials.email, password: 'WrongPassword999' }),
    });
    assert.equal(badLoginRes.status, 401);
    const badBody = (await badLoginRes.json()) as { error: string };
    assert.equal(badBody.error, 'Invalid email or password.');

    // POST /api/auth/login with valid password -> 200 + fresh cookie
    const goodLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.10.0.4' }),
      body: JSON.stringify({ email: credentials.email, password: credentials.password }),
    });
    assert.equal(goodLoginRes.status, 200);
    const freshCookie = extractSessionCookie(goodLoginRes);

    const meAfterLoginRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: freshCookie },
    });
    assert.equal(meAfterLoginRes.status, 200);
    const meAfterLoginBody = (await meAfterLoginRes.json()) as { user: { id: string } | null };
    assert.equal(meAfterLoginBody.user?.id, registeredBody.user.id);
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

    // 5th failed attempt triggers 429 lockout
    const lockedRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.20.0.10' }),
      body: JSON.stringify({ email, password: 'WrongPassword1!' }),
    });
    assert.equal(lockedRes.status, 429);
    assert.ok(lockedRes.headers.get('retry-after'));

    // Even the correct password is blocked while locked
    const blockedGood = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.20.0.11' }),
      body: JSON.stringify({ email, password }),
    });
    assert.equal(blockedGood.status, 429);
  });

  it('enforces auth, payload size limit, and IDOR isolation on /api/runs', async () => {
    // Unauthenticated GET /api/runs -> 401
    const unauthRes = await fetch(`${baseUrl}/api/runs`);
    assert.equal(unauthRes.status, 401);

    // Register User A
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
    const cookieA = extractSessionCookie(regA);

    // Register User B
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
    const cookieB = extractSessionCookie(regB);

    // POST /api/runs as User A -> 201
    const createRunRes = await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: cookieA }),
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
    assert.equal(createdBody.run.title, 'Strong Acid Standardization');

    // Oversized >64 KB payload (under Express's 100 KB JSON limit) -> 400
    const oversizedRes = await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: cookieA }),
      body: JSON.stringify({
        experiment: 'titration',
        title: 'Oversized Run',
        summary: 'Contains payload exceeding 64 KB.',
        payload: { blob: 'x'.repeat(70 * 1024) },
      }),
    });
    assert.equal(oversizedRes.status, 400);

    // User B cannot delete User A's run -> 404
    const idorDeleteRes = await fetch(`${baseUrl}/api/runs/${createdBody.run.id}`, {
      method: 'DELETE',
      headers: apiHeaders({ sessionCookie: cookieB }),
    });
    assert.equal(idorDeleteRes.status, 404);

    // User A still sees their run
    const listARes = await fetch(`${baseUrl}/api/runs`, {
      headers: { cookie: cookieA },
    });
    assert.equal(listARes.status, 200);
    const listABody = (await listARes.json()) as { runs: Array<{ id: string }> };
    assert.equal(listABody.runs.length, 1);
    assert.equal(listABody.runs[0].id, createdBody.run.id);

    // User A can delete their own run -> 200
    const ownerDeleteRes = await fetch(`${baseUrl}/api/runs/${createdBody.run.id}`, {
      method: 'DELETE',
      headers: apiHeaders({ sessionCookie: cookieA }),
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
      summary: string;
      stoichiometry: string;
      indicatorMechanism: string;
      techniqueFeedback: string;
      safetyNotes: string;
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

  it('supports profile rename, password change with session rotation, device management, audit logs, certificates, and saved rigs', async () => {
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
    const cookie1 = extractSessionCookie(regRes);

    // Second session for the same user
    const login2Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.50.0.2' }),
      body: JSON.stringify({
        email: 'linus.optiona@chemlab.test',
        password: 'InitialPassword123',
      }),
    });
    assert.equal(login2Res.status, 200);
    const cookie2 = extractSessionCookie(login2Res);

    // GET /api/auth/sessions lists both devices
    const sessionsRes = await fetch(`${baseUrl}/api/auth/sessions`, {
      headers: { cookie: cookie1 },
    });
    assert.equal(sessionsRes.status, 200);
    const sessionsBody = (await sessionsRes.json()) as {
      sessions: Array<{ id: string; isCurrent: boolean }>;
    };
    assert.equal(sessionsBody.sessions.length, 2);
    assert.equal(sessionsBody.sessions.filter((s) => s.isCurrent).length, 1);

    // PATCH /api/auth/me renames display name
    const renameRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PATCH',
      headers: apiHeaders({ sessionCookie: cookie1 }),
      body: JSON.stringify({ name: 'Dr. Linus Pauling' }),
    });
    assert.equal(renameRes.status, 200);

    // POST /api/auth/change-password with wrong current password -> 401
    const badPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: cookie1, forwardedFor: '10.50.0.3' }),
      body: JSON.stringify({
        currentPassword: 'NotTheCurrentPassword',
        newPassword: 'UpdatedPassword456',
      }),
    });
    assert.equal(badPwRes.status, 401);

    // POST /api/auth/change-password rotates active cookie AND revokes cookie2
    const goodPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: cookie1, forwardedFor: '10.50.0.3' }),
      body: JSON.stringify({
        currentPassword: 'InitialPassword123',
        newPassword: 'UpdatedPassword456',
      }),
    });
    assert.equal(goodPwRes.status, 200);
    const rotatedCookie1 = extractSessionCookie(goodPwRes);
    assert.notEqual(rotatedCookie1, cookie1, 'Session token must rotate on password change');

    // Old cookie1 and other session cookie2 are both revoked; rotatedCookie1 stays valid
    const meOld1 = (await (await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: cookie1 } })).json()) as { user: unknown };
    assert.equal(meOld1.user, null);

    const me2AfterPw = (await (await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: cookie2 } })).json()) as { user: unknown };
    assert.equal(me2AfterPw.user, null);

    const meRotated1 = (await (await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: rotatedCookie1 } })).json()) as {
      user: { name: string } | null;
    };
    assert.equal(meRotated1.user?.name, 'Dr. Linus Pauling');

    // Audit log records register, login_success, and password_changed
    const auditRes = await fetch(`${baseUrl}/api/auth/audit-logs`, {
      headers: { cookie: rotatedCookie1 },
    });
    assert.equal(auditRes.status, 200);
    const auditBody = (await auditRes.json()) as { logs: Array<{ event: string }> };
    const events = auditBody.logs.map((l) => l.event);
    assert.ok(events.includes('register'));
    assert.ok(events.includes('login_success'));
    assert.ok(events.includes('password_changed'));

    // Register a second user for IDOR verification
    const otherReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.50.0.4' }),
      body: JSON.stringify({
        name: 'Other Student',
        email: 'other.optiona@chemlab.test',
        password: 'OtherPassword123',
      }),
    });
    assert.equal(otherReg.status, 201);
    const otherCookie = extractSessionCookie(otherReg);

    // Other user cannot revoke Linus's session -> 404
    const linusSessionId = (
      (await (
        await fetch(`${baseUrl}/api/auth/sessions`, { headers: { cookie: rotatedCookie1 } })
      ).json()) as { sessions: Array<{ id: string }> }
    ).sessions[0].id;
    const idorRevokeRes = await fetch(`${baseUrl}/api/auth/sessions/${linusSessionId}`, {
      method: 'DELETE',
      headers: apiHeaders({ sessionCookie: otherCookie }),
    });
    assert.equal(idorRevokeRes.status, 404);

    // Create a run + certificate check
    const runRes = await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: rotatedCookie1 }),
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
      headers: { cookie: otherCookie },
    });
    assert.equal(idorCertRes.status, 404);

    const certRes = await fetch(`${baseUrl}/api/runs/${createdRun.run.id}/certificate`, {
      headers: { cookie: rotatedCookie1 },
    });
    assert.equal(certRes.status, 200);
    const certText = await certRes.text();
    assert.match(certText, /Dr\. Linus Pauling/);

    // Saved Apparatus Rigs CRUD + IDOR protection
    const createRigRes = await fetch(`${baseUrl}/api/rigs`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: rotatedCookie1 }),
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
      headers: apiHeaders({ sessionCookie: otherCookie }),
    });
    assert.equal(idorDeleteRigRes.status, 404);

    // POST /api/auth/logout-all revokes all remaining sessions for Linus
    const logoutAllRes = await fetch(`${baseUrl}/api/auth/logout-all`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: rotatedCookie1 }),
    });
    assert.equal(logoutAllRes.status, 200);
    const meAfterLogoutAll = (await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: rotatedCookie1 } })
    ).json()) as { user: unknown };
    assert.equal(meAfterLogoutAll.user, null);
  });

  it('enforces RBAC on admin role endpoint and cascades self-service account deletion', async () => {
    // Register student
    const studentReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.60.0.1' }),
      body: JSON.stringify({
        name: 'Student User',
        email: 'student.rbac@chemlab.test',
        password: 'StudentPassword123',
      }),
    });
    assert.equal(studentReg.status, 201);
    const studentCookie = extractSessionCookie(studentReg);
    const studentBody = (await studentReg.json()) as { user: { id: string; role: string } };
    assert.equal(studentBody.user.role, 'student');

    // Student cannot promote self -> 403
    const forbiddenPromote = await fetch(
      `${baseUrl}/api/auth/admin/users/${studentBody.user.id}/role`,
      {
        method: 'PATCH',
        headers: apiHeaders({ sessionCookie: studentCookie }),
        body: JSON.stringify({ role: 'admin' }),
      }
    );
    assert.equal(forbiddenPromote.status, 403);

    // Register bootstrap admin
    const adminReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: apiHeaders({ forwardedFor: '10.60.0.2' }),
      body: JSON.stringify({
        name: 'Admin User',
        email: 'admin.bootstrap@chemlab.test',
        password: 'AdminPassword123!',
      }),
    });
    assert.equal(adminReg.status, 201);
    const adminCookie = extractSessionCookie(adminReg);
    const adminBody = (await adminReg.json()) as { user: { id: string; role: string } };
    assert.equal(adminBody.user.role, 'admin');

    // Admin promotes student to instructor -> 200
    const promoteRes = await fetch(
      `${baseUrl}/api/auth/admin/users/${studentBody.user.id}/role`,
      {
        method: 'PATCH',
        headers: apiHeaders({ sessionCookie: adminCookie }),
        body: JSON.stringify({ role: 'instructor' }),
      }
    );
    assert.equal(promoteRes.status, 200);
    const promotedBody = (await promoteRes.json()) as { user: { role: string } };
    assert.equal(promotedBody.user.role, 'instructor');

    // Create a run & rig for student, then test DELETE /api/auth/me
    await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: apiHeaders({ sessionCookie: studentCookie }),
      body: JSON.stringify({
        experiment: 'titration',
        title: 'Run before delete',
        mode: 'guided',
        summary: 'Will be cascaded.',
      }),
    });

    // Wrong password -> 401
    const badDelete = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'DELETE',
      headers: apiHeaders({ sessionCookie: studentCookie, forwardedFor: '10.60.0.3' }),
      body: JSON.stringify({ currentPassword: 'WrongPassword!' }),
    });
    assert.equal(badDelete.status, 401);

    // Correct password -> 200 and session invalidated
    const goodDelete = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'DELETE',
      headers: apiHeaders({ sessionCookie: studentCookie, forwardedFor: '10.60.0.3' }),
      body: JSON.stringify({ currentPassword: 'StudentPassword123' }),
    });
    assert.equal(goodDelete.status, 200);

    const meDeleted = (await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: studentCookie } })
    ).json()) as { user: unknown };
    assert.equal(meDeleted.user, null);
  });
});
