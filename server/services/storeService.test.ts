import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  LOCKOUT_THRESHOLD_1,
  LOCKOUT_THRESHOLD_2,
  StrongPasswordSchema,
  computeLockoutUntil,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  needsPasswordRehash,
  verifyPassword,
} from '../models/authModels';
import { CreateLabRunSchema } from '../models/labRunModels';
import { parseCookieHeader } from '../middleware/authMiddleware';
import { MAX_RUNS_PER_USER, MemoryLabStore } from './storeService';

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

  it('stores users with single role "user", manages hashed session tokens, and enforces run ownership', async () => {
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

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const session = await store.createSession(alice.id, tokenHash);
    assert.equal(session.userId, alice.id);

    const loadedSession = await store.findSessionByTokenHash(tokenHash);
    assert.equal(loadedSession?.id, session.id);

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

    await store.deleteSessionByTokenHash(tokenHash);
    assert.equal(await store.findSessionByTokenHash(tokenHash), null);
  });

  it('supports session rotation, lockout tracking, and cascading user deletion', async () => {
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

    // Session touch & rotation
    const h1 = hashSessionToken(generateSessionToken());
    const h1Rotated = hashSessionToken(generateSessionToken());
    await store.createSession(alice.id, h1);
    assert.ok(await store.touchSession(h1));
    assert.ok(await store.rotateSessionToken(h1, h1Rotated));
    assert.equal(await store.findSessionByTokenHash(h1), null);
    assert.ok(await store.findSessionByTokenHash(h1Rotated));

    // Cascade delete user + sessions + runs + rigs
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
    assert.equal(await store.findSessionByTokenHash(h1Rotated), null);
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
    const cookies = parseCookieHeader('bad=%E0%A4%A; chemlab_session=valid_token_123');
    assert.equal(cookies.chemlab_session, 'valid_token_123');
    assert.equal(cookies.bad, '%E0%A4%A');
  });

  it('updates profile name, password, invalidates other sessions, and manages saved rigs', async () => {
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

    const keepHash = hashSessionToken(generateSessionToken());
    const otherHash = hashSessionToken(generateSessionToken());
    await store.createSession(alice.id, keepHash);
    await store.createSession(alice.id, otherHash);

    const newHash = await hashPassword('NewPassword999');
    assert.equal(await store.updateUserPassword(alice.id, newHash), true);
    await store.deleteOtherSessionsForUser(alice.id, keepHash);

    assert.notEqual(await store.findSessionByTokenHash(keepHash), null);
    assert.equal(await store.findSessionByTokenHash(otherHash), null);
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
