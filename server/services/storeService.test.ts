import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../models/authModels';
import { CreateLabRunSchema } from '../models/labRunModels';
import { parseCookieHeader } from '../middleware/authMiddleware';
import { MAX_RUNS_PER_USER, MemoryLabStore } from './storeService';

describe('authModels & MemoryLabStore', () => {
  it('hashes and verifies passwords asynchronously with per-user salts', async () => {
    const hashA = await hashPassword('CorrectHorseBattery9');
    const hashB = await hashPassword('CorrectHorseBattery9');

    assert.notEqual(hashA, hashB);
    assert.equal(await verifyPassword('CorrectHorseBattery9', hashA), true);
    assert.equal(await verifyPassword('WrongPassword', hashA), false);
    assert.equal(await verifyPassword('CorrectHorseBattery9', 'malformed-hash'), false);
  });

  it('stores users, manages hashed session tokens, and enforces run ownership', async () => {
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

    const foundAlice = await store.findUserByEmail('alice@example.com');
    assert.equal(foundAlice?.id, alice.id);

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
    // Oldest 5 runs should have been evicted
    for (let i = 0; i < 5; i += 1) {
      assert.equal(remainingIds.has(createdIds[i]), false);
    }
    // Newest run should still be present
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
