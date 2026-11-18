import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../models/authModels';
import { MemoryLabStore } from './storeService';

describe('authModels & MemoryLabStore', () => {
  it('hashes and verifies passwords with per-user salts', () => {
    const hashA = hashPassword('CorrectHorseBattery9');
    const hashB = hashPassword('CorrectHorseBattery9');

    assert.notEqual(hashA, hashB);
    assert.equal(verifyPassword('CorrectHorseBattery9', hashA), true);
    assert.equal(verifyPassword('WrongPassword', hashA), false);
    assert.equal(verifyPassword('CorrectHorseBattery9', 'malformed-hash'), false);
  });

  it('stores users, manages hashed session tokens, and enforces run ownership', async () => {
    const store = new MemoryLabStore();
    assert.equal(store.storageMode, 'memory');

    const alice = await store.createUser({
      name: 'Alice Chemist',
      email: 'ALICE@example.com',
      passwordHash: hashPassword('SecretPass123'),
    });
    const bob = await store.createUser({
      name: 'Bob Analyst',
      email: 'bob@example.com',
      passwordHash: hashPassword('SecretPass456'),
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
});
