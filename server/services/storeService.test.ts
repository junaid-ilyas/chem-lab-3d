import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  ACCESS_TOKEN_TTL_SEC,
  JWT_AUDIENCE,
  JWT_ISSUER,
  LOCKOUT_THRESHOLD_1,
  LOCKOUT_THRESHOLD_2,
  REFRESH_FAMILY_ABSOLUTE_TTL_MS,
  REFRESH_TOKEN_TTL_SEC,
  StrongPasswordSchema,
  computeLockoutUntil,
  hashPassword,
  hashToken,
  needsPasswordRehash,
  signAccessToken,
  signRefreshToken,
  toPublicUser,
  verifyAccessToken,
  verifyPassword,
  verifyRefreshToken,
} from '../models/authModels';
import { CreateLabRunSchema } from '../models/labRunModels';
import { parseCookieHeader } from '../middleware/authMiddleware';
import { MAX_RUNS_PER_USER, MemoryLabStore } from './storeService';

function makeRefreshInput(
  userId: string,
  familyId: string,
  tokenHash: string,
  overrides?: { expiresAt?: Date; familyAbsoluteExpiresAt?: Date }
) {
  const nowMs = Date.now();
  return {
    id: crypto.randomUUID(),
    userId,
    familyId,
    tokenHash,
    expiresAt: overrides?.expiresAt ?? new Date(nowMs + REFRESH_TOKEN_TTL_SEC * 1000),
    familyAbsoluteExpiresAt:
      overrides?.familyAbsoluteExpiresAt ?? new Date(nowMs + REFRESH_FAMILY_ABSOLUTE_TTL_MS),
  };
}

describe('authModels & MemoryLabStore', () => {
  it('hashes and verifies versioned scrypt passwords, supports legacy hashes, and flags rehashes', async () => {
    const hashA = await hashPassword('CorrectHorseBattery9');
    const hashB = await hashPassword('CorrectHorseBattery9');

    assert.match(hashA, /^scrypt\$N=32768,r=8,p=1\$[a-f0-9]+\$[a-f0-9]+$/);
    assert.notEqual(hashA, hashB);
    assert.equal(needsPasswordRehash(hashA), false);
    assert.equal(await verifyPassword('CorrectHorseBattery9', hashA), true);
    assert.equal(await verifyPassword('WrongPassword', hashA), false);
    assert.equal(await verifyPassword('CorrectHorseBattery9', 'malformed-hash'), false);

    // Legacy <salt>:<keyHex> format (N=16384) verifies and triggers lazy rehash
    const legacySalt = crypto.randomBytes(16).toString('hex');
    const legacyKey = crypto.scryptSync('LegacyPass123!', legacySalt, 64).toString('hex');
    const legacyHash = `${legacySalt}:${legacyKey}`;
    assert.equal(needsPasswordRehash(legacyHash), true);
    assert.equal(await verifyPassword('LegacyPass123!', legacyHash), true);
    assert.equal(await verifyPassword('WrongLegacy', legacyHash), false);
  });

  it('signs and verifies HS256 access and refresh JWTs and rejects wrong-type or tampered tokens', async () => {
    const user = toPublicUser({
      id: crypto.randomUUID(),
      name: 'Rosalind Franklin',
      email: 'rosalind@chemlab.test',
      role: 'user',
      createdAt: new Date().toISOString(),
      emailVerifiedAt: null,
      passwordHash: 'unused',
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    const familyId = crypto.randomUUID();

    const accessToken = await signAccessToken(user);
    const refreshToken = await signRefreshToken(user.id, familyId);

    const accessClaims = await verifyAccessToken(accessToken);
    assert.ok(accessClaims);
    assert.equal(accessClaims.sub, user.id);
    assert.equal(accessClaims.email, user.email);
    assert.equal(accessClaims.name, user.name);
    assert.equal(accessClaims.role, 'user');
    assert.equal(accessClaims.typ, 'access');
    assert.equal(accessClaims.iss, JWT_ISSUER);
    assert.equal(accessClaims.aud, JWT_AUDIENCE);
    assert.ok(accessClaims.jti);
    assert.ok(accessClaims.exp && accessClaims.iat);
    assert.equal(accessClaims.exp - accessClaims.iat, ACCESS_TOKEN_TTL_SEC);

    const refreshClaims = await verifyRefreshToken(refreshToken);
    assert.ok(refreshClaims);
    assert.equal(refreshClaims.sub, user.id);
    assert.equal(refreshClaims.fid, familyId);
    assert.equal(refreshClaims.typ, 'refresh');
    assert.equal(refreshClaims.iss, JWT_ISSUER);
    assert.equal(refreshClaims.aud, JWT_AUDIENCE);
    assert.ok(refreshClaims.jti);

    // Cross-type verification must fail
    assert.equal(await verifyAccessToken(refreshToken), null);
    assert.equal(await verifyRefreshToken(accessToken), null);

    // Tampered tokens must fail
    const parts = accessToken.split('.');
    const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -1)}${parts[2].endsWith('a') ? 'b' : 'a'}`;
    assert.equal(await verifyAccessToken(tampered), null);
    assert.equal(await verifyRefreshToken('not.a.jwt'), null);

    // Explicit expiresAtMs clamping
    const shortCapMs = Date.now() + 60_000;
    const cappedRefresh = await signRefreshToken(user.id, familyId, shortCapMs);
    const cappedClaims = await verifyRefreshToken(cappedRefresh);
    assert.ok(cappedClaims?.exp);
    assert.equal(cappedClaims.exp, Math.floor(shortCapMs / 1000));
  });

  it('enforces strong password policy and rejects common trivial passwords', () => {
    for (const weak of ['password123', '12345678', 'qwerty123', 'short1A', 'onlylowercaseletters']) {
      assert.equal(StrongPasswordSchema.safeParse(weak).success, false, `Should reject ${weak}`);
    }
    for (const strong of ['ChemLab2026!', 'Radium1234', 'Abcdef1!']) {
      assert.equal(StrongPasswordSchema.safeParse(strong).success, true, `Should accept ${strong}`);
    }
  });

  it('computes progressive account lockout thresholds', () => {
    const now = 1_700_000_000_000;
    assert.equal(computeLockoutUntil(LOCKOUT_THRESHOLD_1 - 1, now), null);
    const lock1 = computeLockoutUntil(LOCKOUT_THRESHOLD_1, now);
    assert.ok(lock1);
    assert.equal(new Date(lock1).getTime() - now, 5 * 60 * 1000);

    const lock2 = computeLockoutUntil(LOCKOUT_THRESHOLD_2, now);
    assert.ok(lock2);
    assert.equal(new Date(lock2).getTime() - now, 30 * 60 * 1000);
  });

  it('stores users with single role "user", manages hashed refresh tokens, and enforces run ownership', async () => {
    const store = new MemoryLabStore();
    assert.equal(store.storageMode, 'memory');

    const alice = await store.createUser({
      name: 'Alice Chemist',
      email: 'ALICE@example.com',
      passwordHash: await hashPassword('SecretPass123'),
    });
    const bob = await store.createUser({
      name: 'Bob Analyst',
      email: 'bob@example.com',
      passwordHash: await hashPassword('SecretPass456'),
    });

    assert.equal(alice.role, 'user');
    assert.equal(alice.emailVerifiedAt, null);
    assert.equal(alice.failedLoginAttempts, 0);
    assert.equal(alice.lockedUntil, null);

    const foundAlice = await store.findUserByEmail('alice@example.com');
    assert.equal(foundAlice?.id, alice.id);
    assert.equal(foundAlice?.role, 'user');

    const familyId = crypto.randomUUID();
    const rawToken = await signRefreshToken(alice.id, familyId);
    const tokenHash = hashToken(rawToken);
    const created = await store.createRefreshToken(makeRefreshInput(alice.id, familyId, tokenHash));
    assert.equal(created.userId, alice.id);
    assert.equal(created.revokedAt, null);

    const loaded = await store.findRefreshTokenByHash(tokenHash);
    assert.equal(loaded?.id, created.id);

    const run1 = await store.createLabRun(alice.id, {
      experiment: 'titration',
      title: '0.100 M HCl vs 0.100 M NaOH',
      mode: 'guided',
      score: 96,
      grade: 'Honors',
      integrityScore: 98,
      summary: 'Equivalence reached at 25.00 mL with pH 7.00.',
      payload: { dispensedMl: 25.0 },
    });

    await store.createLabRun(bob.id, {
      experiment: 'salt',
      title: 'Unknown White Salt B',
      mode: 'guided',
      summary: 'Identified Pb2+ and NO3-.',
      payload: {},
    });

    const aliceRuns = await store.listLabRunsByUser(alice.id);
    assert.equal(aliceRuns.length, 1);
    assert.equal(aliceRuns[0].id, run1.id);

    // Bob cannot delete Alice's run
    const bobDeleteAttempt = await store.deleteLabRun(bob.id, run1.id);
    assert.equal(bobDeleteAttempt, false);
    assert.equal((await store.listLabRunsByUser(alice.id)).length, 1);

    // Alice can delete her own run
    const aliceDeleteAttempt = await store.deleteLabRun(alice.id, run1.id);
    assert.equal(aliceDeleteAttempt, true);
    assert.equal((await store.listLabRunsByUser(alice.id)).length, 0);

    await store.revokeRefreshTokenFamily(familyId);
    const revokedRecord = await store.findRefreshTokenByHash(tokenHash);
    assert.ok(revokedRecord, 'Revoked record must remain readable for reuse detection');
    assert.ok(revokedRecord.revokedAt);
  });

  it('supports refresh token rotation, keeps revoked records for reuse detection, expires stale records, and cascades delete', async () => {
    const store = new MemoryLabStore();
    const alice = await store.createUser({
      name: 'Alice Security',
      email: 'alice.sec@example.com',
      passwordHash: await hashPassword('SecretPass123!'),
    });

    // Failed login tracking & clear
    for (let i = 1; i <= 4; i += 1) {
      const f = await store.recordFailedLogin(alice.id);
      assert.equal(f.failedLoginAttempts, i);
      assert.equal(f.lockedUntil, null);
    }
    const lock5 = await store.recordFailedLogin(alice.id);
    assert.equal(lock5.failedLoginAttempts, 5);
    assert.ok(lock5.lockedUntil);
    await store.clearFailedLogins(alice.id);
    assert.equal((await store.findUserById(alice.id))?.failedLoginAttempts, 0);
    assert.equal((await store.findUserById(alice.id))?.lockedUntil, null);

    // Refresh token rotation
    const familyId = crypto.randomUUID();
    const h1 = hashToken('token-1');
    const h2 = hashToken('token-2');
    await store.createRefreshToken(makeRefreshInput(alice.id, familyId, h1));
    const rotated = await store.rotateRefreshToken(h1, makeRefreshInput(alice.id, familyId, h2));
    assert.ok(rotated);
    assert.equal(rotated.tokenHash, h2);

    const oldAfterRotate = await store.findRefreshTokenByHash(h1);
    assert.ok(oldAfterRotate);
    assert.ok(oldAfterRotate.revokedAt);
    assert.equal(oldAfterRotate.replacedByTokenHash, h2);
    assert.equal(await store.rotateRefreshToken(h1, makeRefreshInput(alice.id, familyId, hashToken('token-3'))), null);

    // Expired token is purged on lookup
    const expiredHash = hashToken('expired-token');
    await store.createRefreshToken(
      makeRefreshInput(alice.id, crypto.randomUUID(), expiredHash, {
        expiresAt: new Date(Date.now() - 1000),
      })
    );
    assert.equal(await store.findRefreshTokenByHash(expiredHash), null);

    // Cascade delete user + refresh tokens + runs + rigs
    await store.createLabRun(alice.id, {
      experiment: 'titration',
      title: 'Run to delete',
      mode: 'guided',
      summary: 'Test',
      payload: {},
    });
    await store.saveRig(alice.id, {
      experiment: 'titration',
      name: 'Rig to delete',
      mode: 'build_rig',
      stagedIds: ['retort_stand'],
    });
    assert.equal(await store.deleteUserCascade(alice.id), true);
    assert.equal(await store.findUserById(alice.id), null);
    assert.equal(await store.findRefreshTokenByHash(h2), null);
    assert.equal(await store.findRefreshTokenByHash(h1), null);
    assert.equal((await store.listLabRunsByUser(alice.id)).length, 0);
    assert.equal((await store.listSavedRigsByUser(alice.id)).length, 0);
  });

  it('enforces the 100-run-per-user cap in MemoryLabStore', async () => {
    const store = new MemoryLabStore();
    const user = await store.createUser({
      name: 'Cap Tester',
      email: 'cap@example.com',
      passwordHash: await hashPassword('SecretPass123'),
    });

    const createdIds: string[] = [];
    for (let i = 0; i < MAX_RUNS_PER_USER + 5; i += 1) {
      const run = await store.createLabRun(user.id, {
        experiment: 'titration',
        title: `Run ${i}`,
        mode: 'guided',
        summary: `Summary ${i}`,
        payload: { index: i },
      });
      createdIds.push(run.id);
    }

    const runs = await store.listLabRunsByUser(user.id);
    assert.equal(runs.length, MAX_RUNS_PER_USER);
    const remainingIds = new Set(runs.map((r) => r.id));
    for (let i = 0; i < 5; i += 1) {
      assert.equal(remainingIds.has(createdIds[i]), false);
    }
    assert.equal(remainingIds.has(createdIds[createdIds.length - 1]), true);
  });

  it('rejects lab run payloads exceeding 64 KB', () => {
    const oversized = CreateLabRunSchema.safeParse({
      experiment: 'titration',
      title: 'Oversized Run',
      summary: 'Too much payload data',
      payload: { blob: 'x'.repeat(70_000) },
    });
    assert.equal(oversized.success, false);
  });

  it('parses valid cookies even when another cookie has malformed percent-encoding', () => {
    const cookies = parseCookieHeader('bad=%E0%A4%A; chemlab_access=valid_token_123');
    assert.equal(cookies.chemlab_access, 'valid_token_123');
    assert.equal(cookies.bad, '%E0%A4%A');
  });

  it('updates profile name, password, revokes other refresh families, and manages saved rigs', async () => {
    const store = new MemoryLabStore();
    const alice = await store.createUser({
      name: 'Alice Chemist',
      email: 'alice2@example.com',
      passwordHash: await hashPassword('OldPassword123'),
    });
    const bob = await store.createUser({
      name: 'Bob Analyst',
      email: 'bob2@example.com',
      passwordHash: await hashPassword('BobPassword123'),
    });

    const renamed = await store.updateUserName(alice.id, 'Dr. Alice Chemist');
    assert.equal(renamed?.name, 'Dr. Alice Chemist');
    assert.equal((await store.findUserById(alice.id))?.name, 'Dr. Alice Chemist');

    const keepFamily = crypto.randomUUID();
    const otherFamily = crypto.randomUUID();
    const keepHash = hashToken('keep-refresh');
    const otherHash = hashToken('other-refresh');
    await store.createRefreshToken(makeRefreshInput(alice.id, keepFamily, keepHash));
    await store.createRefreshToken(makeRefreshInput(alice.id, otherFamily, otherHash));

    const newHash = await hashPassword('NewPassword999');
    assert.equal(await store.updateUserPassword(alice.id, newHash), true);
    await store.revokeOtherRefreshTokenFamilies(alice.id, keepFamily);

    assert.equal((await store.findRefreshTokenByHash(keepHash))?.revokedAt, null);
    assert.ok((await store.findRefreshTokenByHash(otherHash))?.revokedAt);
    assert.equal(
      await verifyPassword('NewPassword999', (await store.findUserById(alice.id))!.passwordHash),
      true
    );

    const run = await store.createLabRun(alice.id, {
      experiment: 'distillation',
      title: 'Acetone-Water Cut',
      mode: 'fractional',
      summary: 'Collected heart cut at 56 C.',
      payload: { headTempC: 56 },
    });
    assert.equal((await store.findLabRunById(alice.id, run.id))?.id, run.id);
    assert.equal(await store.findLabRunById(bob.id, run.id), null);

    const rig = await store.saveRig(alice.id, {
      experiment: 'titration',
      name: 'Half-Built Burette Stand',
      mode: 'build_rig',
      stagedIds: ['retort_stand', 'burette_clamp', 'burette'],
    });
    assert.equal((await store.listSavedRigsByUser(alice.id, 'titration')).length, 1);
    assert.equal((await store.listSavedRigsByUser(alice.id, 'salt')).length, 0);
    assert.equal(await store.deleteSavedRig(bob.id, rig.id), false);
    assert.equal(await store.deleteSavedRig(alice.id, rig.id), true);
    assert.equal((await store.listSavedRigsByUser(alice.id)).length, 0);
  });
});
