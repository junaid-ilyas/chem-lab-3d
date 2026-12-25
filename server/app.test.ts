import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http, { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from './app';
import { closeDatabase } from './config/database';
import { SESSION_COOKIE_NAME } from './middleware/authMiddleware';

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie, 'Expected Set-Cookie header to be present');
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=[^;]+`));
  assert.ok(match, `Expected ${SESSION_COOKIE_NAME} cookie in Set-Cookie header: ${setCookie}`);
  return match[0];
}

describe('Express API integration (MemoryLabStore)', () => {
  let server: Server;
  let baseUrl: string;
  const savedEnv = {
    MONGODB_URI: process.env.MONGODB_URI,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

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

  it('GET /api/health returns 200 JSON with security headers and no x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/i);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(res.headers.get('x-powered-by'), null);

    const body = (await res.json()) as { ok: boolean; storageMode: string };
    assert.deepEqual(body, { ok: true, storageMode: 'memory' });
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
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    assert.equal(registerRes.status, 201);
    const cookie = extractSessionCookie(registerRes);
    const registeredBody = (await registerRes.json()) as {
      user: { id: string; name: string; email: string; passwordHash?: string };
      storageMode: string;
    };
    assert.equal(registeredBody.user.email, credentials.email);
    assert.equal(registeredBody.user.name, credentials.name);
    assert.equal(registeredBody.user.passwordHash, undefined);
    assert.equal(registeredBody.storageMode, 'memory');

    // Duplicate email -> 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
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
      headers: { cookie },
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

    // POST /api/auth/login with wrong password -> 401
    const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: credentials.email, password: 'WrongPassword999' }),
    });
    assert.equal(badLoginRes.status, 401);

    // POST /api/auth/login with valid password -> 200 + fresh cookie
    const goodLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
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

  it('enforces auth, payload size limit, and IDOR isolation on /api/runs', async () => {
    // Unauthenticated GET /api/runs -> 401
    const unauthRes = await fetch(`${baseUrl}/api/runs`);
    assert.equal(unauthRes.status, 401);

    // Register User A
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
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
      headers: { 'content-type': 'application/json' },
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
      headers: { 'content-type': 'application/json', cookie: cookieA },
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
      headers: { 'content-type': 'application/json', cookie: cookieA },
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
      headers: { cookie: cookieB },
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
      headers: { cookie: cookieA },
    });
    assert.equal(ownerDeleteRes.status, 200);
  });

  it('POST /api/ai/evaluate-titration rejects invalid/oversized payloads with 400 and returns deterministic fallback honoring indicatorUsed', async () => {
    // Invalid payload (out-of-range finalPh) -> 400
    const invalidRes = await fetch(`${baseUrl}/api/ai/evaluate-titration`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        finalPh: 25,
        theoreticalVeq: -5,
      }),
    });
    assert.equal(invalidRes.status, 400);

    // Oversized actionLog (>100 items) -> 400
    const oversizedRes = await fetch(`${baseUrl}/api/ai/evaluate-titration`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        actionLog: Array.from({ length: 105 }, (_, i) => `Action ${i}`),
      }),
    });
    assert.equal(oversizedRes.status, 400);

    // Valid payload without GEMINI_API_KEY -> 200 deterministic fallback honoring indicatorUsed
    const validRes = await fetch(`${baseUrl}/api/ai/evaluate-titration`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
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

    // All 5 titration analytes return 200 with analyte-accurate stoichiometry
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
        headers: { 'content-type': 'application/json' },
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
    assert.match(evaluation.indicatorMechanism, /Bromothymol Blue/i);
    assert.match(evaluation.stoichiometry, /HCl/i);
    assert.ok(evaluation.summary.length > 0);
    assert.ok(evaluation.techniqueFeedback.length > 0);
    assert.ok(evaluation.safetyNotes.length > 0);
  });

  it('supports profile rename, password change with other-session revocation, certificates, and saved rigs with IDOR isolation', async () => {
    // Register primary account
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Linus Pauling',
        email: 'linus.optiona@chemlab.test',
        password: 'InitialPassword123',
      }),
    });
    assert.equal(regRes.status, 201);
    const cookie1 = extractSessionCookie(regRes);

    // Create a second session for the same user
    const login2Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'linus.optiona@chemlab.test',
        password: 'InitialPassword123',
      }),
    });
    assert.equal(login2Res.status, 200);
    const cookie2 = extractSessionCookie(login2Res);

    // PATCH /api/auth/me renames display name
    const renameRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: cookie1 },
      body: JSON.stringify({ name: 'Dr. Linus Pauling' }),
    });
    assert.equal(renameRes.status, 200);
    const renamedBody = (await renameRes.json()) as { user: { name: string } };
    assert.equal(renamedBody.user.name, 'Dr. Linus Pauling');

    // POST /api/auth/change-password with wrong current password -> 401
    const badPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie1 },
      body: JSON.stringify({
        currentPassword: 'NotTheCurrentPassword',
        newPassword: 'UpdatedPassword456',
      }),
    });
    assert.equal(badPwRes.status, 401);

    // POST /api/auth/change-password with valid current password -> 200 and revokes cookie2
    const goodPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie1 },
      body: JSON.stringify({
        currentPassword: 'InitialPassword123',
        newPassword: 'UpdatedPassword456',
      }),
    });
    assert.equal(goodPwRes.status, 200);

    // Current session (cookie1) stays valid; other session (cookie2) is revoked
    const me1AfterPw = (await (await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: cookie1 } })).json()) as {
      user: { name: string } | null;
    };
    assert.equal(me1AfterPw.user?.name, 'Dr. Linus Pauling');

    const me2AfterPw = (await (await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: cookie2 } })).json()) as {
      user: unknown;
    };
    assert.equal(me2AfterPw.user, null);

    // Old password rejected, new password accepted
    const oldLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'linus.optiona@chemlab.test', password: 'InitialPassword123' }),
    });
    assert.equal(oldLoginRes.status, 401);

    const newLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'linus.optiona@chemlab.test', password: 'UpdatedPassword456' }),
    });
    assert.equal(newLoginRes.status, 200);

    // Register a second user to verify IDOR blocks on certificates and rigs
    const otherReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Other Student',
        email: 'other.optiona@chemlab.test',
        password: 'OtherPassword123',
      }),
    });
    assert.equal(otherReg.status, 201);
    const otherCookie = extractSessionCookie(otherReg);

    // Create a run and download its certificate
    const runRes = await fetch(`${baseUrl}/api/runs`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie1 },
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

    // Other user cannot download owner's certificate -> 404
    const idorCertRes = await fetch(`${baseUrl}/api/runs/${createdRun.run.id}/certificate`, {
      headers: { cookie: otherCookie },
    });
    assert.equal(idorCertRes.status, 404);

    // Owner downloads text/plain certificate containing updated name and simulation disclosure
    const certRes = await fetch(`${baseUrl}/api/runs/${createdRun.run.id}/certificate`, {
      headers: { cookie: cookie1 },
    });
    assert.equal(certRes.status, 200);
    assert.match(certRes.headers.get('content-type') ?? '', /text\/plain/i);
    assert.match(certRes.headers.get('content-disposition') ?? '', /attachment/i);
    const certText = await certRes.text();
    assert.match(certText, /Dr\. Linus Pauling/);
    assert.match(certText, /Acetic Acid Endpoint Verification/);
    assert.match(certText, /theoretical educational simulation/i);

    // Saved Apparatus Rigs CRUD + IDOR protection
    const createRigRes = await fetch(`${baseUrl}/api/rigs`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie1 },
      body: JSON.stringify({
        experiment: 'titration',
        name: 'Half-Built Stand',
        mode: 'build_rig',
        stagedIds: ['retort_stand', 'burette_clamp'],
      }),
    });
    assert.equal(createRigRes.status, 201);
    const createdRig = (await createRigRes.json()) as { rig: { id: string; name: string; stagedIds: string[] } };
    assert.equal(createdRig.rig.name, 'Half-Built Stand');
    assert.deepEqual(createdRig.rig.stagedIds, ['retort_stand', 'burette_clamp']);

    const listTitrationRigsRes = await fetch(`${baseUrl}/api/rigs?experiment=titration`, {
      headers: { cookie: cookie1 },
    });
    assert.equal(listTitrationRigsRes.status, 200);
    const listedRigs = (await listTitrationRigsRes.json()) as { rigs: Array<{ id: string }> };
    assert.equal(listedRigs.rigs.length, 1);
    assert.equal(listedRigs.rigs[0].id, createdRig.rig.id);

    // Other user cannot delete owner's rig -> 404
    const idorDeleteRigRes = await fetch(`${baseUrl}/api/rigs/${createdRig.rig.id}`, {
      method: 'DELETE',
      headers: { cookie: otherCookie },
    });
    assert.equal(idorDeleteRigRes.status, 404);

    // Owner deletes their rig -> 200
    const ownerDeleteRigRes = await fetch(`${baseUrl}/api/rigs/${createdRig.rig.id}`, {
      method: 'DELETE',
      headers: { cookie: cookie1 },
    });
    assert.equal(ownerDeleteRigRes.status, 200);
  });
});
