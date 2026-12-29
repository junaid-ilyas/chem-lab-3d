import crypto from 'node:crypto';
import { Collection, Db } from 'mongodb';
import {
  RefreshTokenRecord,
  UserRecord,
  computeLockoutUntil,
} from '../models/authModels';
import { CreateLabRunInput, ExperimentKind, LabRunRecord } from '../models/labRunModels';
import { SavedRigRecord, SaveRigInput } from '../models/savedRigModels';

export type StorageMode = 'mongodb' | 'memory';

export interface RateLimitBucketRecord {
  key: string;
  count: number;
  resetAt: number;
  expiresAt: Date;
}

export interface CreateRefreshTokenInput {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  familyAbsoluteExpiresAt: Date;
}

export interface ILabStore {
  readonly storageMode: StorageMode;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRecord>;
  updateUserName(userId: string, name: string): Promise<UserRecord | null>;
  updateUserPassword(userId: string, newPasswordHash: string): Promise<boolean>;
  recordFailedLogin(
    userId: string,
    nowMs?: number
  ): Promise<{ failedLoginAttempts: number; lockedUntil: string | null }>;
  clearFailedLogins(userId: string): Promise<void>;
  deleteUserCascade(userId: string): Promise<boolean>;

  createRefreshToken(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  rotateRefreshToken(
    oldTokenHash: string,
    nextRecord: CreateRefreshTokenInput
  ): Promise<RefreshTokenRecord | null>;
  revokeRefreshTokenFamily(familyId: string): Promise<void>;
  revokeOtherRefreshTokenFamilies(userId: string, keepFamilyId?: string): Promise<void>;
  deleteAllRefreshTokensForUser(userId: string): Promise<void>;

  incrementRateLimit?(
    key: string,
    windowMs: number
  ): Promise<{ count: number; resetAt: number }>;

  listLabRunsByUser(userId: string): Promise<LabRunRecord[]>;
  findLabRunById(userId: string, runId: string): Promise<LabRunRecord | null>;
  createLabRun(userId: string, input: CreateLabRunInput): Promise<LabRunRecord>;
  deleteLabRun(userId: string, runId: string): Promise<boolean>;
  listSavedRigsByUser(userId: string, experiment?: ExperimentKind): Promise<SavedRigRecord[]>;
  saveRig(userId: string, input: SaveRigInput): Promise<SavedRigRecord>;
  deleteSavedRig(userId: string, rigId: string): Promise<boolean>;
}

export const MAX_RUNS_PER_USER = 100;

function normalizeRefreshTokenRecord(raw: RefreshTokenRecord): RefreshTokenRecord {
  return {
    id: raw.id,
    userId: raw.userId,
    familyId: raw.familyId,
    tokenHash: raw.tokenHash,
    createdAt: raw.createdAt,
    expiresAt: new Date(raw.expiresAt),
    familyAbsoluteExpiresAt: new Date(raw.familyAbsoluteExpiresAt),
    revokedAt: raw.revokedAt ?? null,
    replacedByTokenHash: raw.replacedByTokenHash ?? null,
  };
}

function normalizeUserRecord(raw: UserRecord): UserRecord {
  return {
    ...raw,
    role: 'user',
    emailVerifiedAt: raw.emailVerifiedAt ?? null,
    failedLoginAttempts: raw.failedLoginAttempts ?? 0,
    lockedUntil: raw.lockedUntil ?? null,
    authProviders: raw.authProviders ?? [],
  };
}

export class MemoryLabStore implements ILabStore {
  readonly storageMode: StorageMode = 'memory';
  private usersById = new Map<string, UserRecord>();
  private usersByEmail = new Map<string, UserRecord>();
  private refreshTokensByHash = new Map<string, RefreshTokenRecord>();
  private runsById = new Map<string, LabRunRecord>();
  private rigsById = new Map<string, SavedRigRecord>();

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const user = this.usersByEmail.get(email.toLowerCase());
    return user ? normalizeUserRecord(user) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const user = this.usersById.get(id);
    return user ? normalizeUserRecord(user) : null;
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    const email = input.email.toLowerCase();
    const user: UserRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      email,
      passwordHash: input.passwordHash,
      role: 'user',
      createdAt: new Date().toISOString(),
      emailVerifiedAt: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      authProviders: [],
    };
    this.usersById.set(user.id, user);
    this.usersByEmail.set(email, user);
    return user;
  }

  async updateUserName(userId: string, name: string): Promise<UserRecord | null> {
    const existing = this.usersById.get(userId);
    if (!existing) return null;
    const updated: UserRecord = { ...normalizeUserRecord(existing), name };
    this.usersById.set(userId, updated);
    this.usersByEmail.set(updated.email, updated);
    return updated;
  }

  async updateUserPassword(userId: string, newPasswordHash: string): Promise<boolean> {
    const existing = this.usersById.get(userId);
    if (!existing) return false;
    const updated: UserRecord = { ...normalizeUserRecord(existing), passwordHash: newPasswordHash };
    this.usersById.set(userId, updated);
    this.usersByEmail.set(updated.email, updated);
    return true;
  }

  async recordFailedLogin(
    userId: string,
    nowMs = Date.now()
  ): Promise<{ failedLoginAttempts: number; lockedUntil: string | null }> {
    const existing = this.usersById.get(userId);
    if (!existing) {
      return { failedLoginAttempts: 0, lockedUntil: null };
    }
    const normalized = normalizeUserRecord(existing);
    const nextAttempts = normalized.failedLoginAttempts + 1;
    const lockedUntil = computeLockoutUntil(nextAttempts, nowMs);
    const updated: UserRecord = {
      ...normalized,
      failedLoginAttempts: nextAttempts,
      lockedUntil,
    };
    this.usersById.set(userId, updated);
    this.usersByEmail.set(updated.email, updated);
    return { failedLoginAttempts: nextAttempts, lockedUntil };
  }

  async clearFailedLogins(userId: string): Promise<void> {
    const existing = this.usersById.get(userId);
    if (!existing) return;
    const updated: UserRecord = {
      ...normalizeUserRecord(existing),
      failedLoginAttempts: 0,
      lockedUntil: null,
    };
    this.usersById.set(userId, updated);
    this.usersByEmail.set(updated.email, updated);
  }

  async deleteUserCascade(userId: string): Promise<boolean> {
    const existing = this.usersById.get(userId);
    if (!existing) return false;
    this.usersById.delete(userId);
    this.usersByEmail.delete(existing.email);
    await this.deleteAllRefreshTokensForUser(userId);
    for (const [runId, run] of this.runsById.entries()) {
      if (run.userId === userId) this.runsById.delete(runId);
    }
    for (const [rigId, rig] of this.rigsById.entries()) {
      if (rig.userId === userId) this.rigsById.delete(rigId);
    }
    return true;
  }

  async createRefreshToken(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const record: RefreshTokenRecord = {
      id: input.id,
      userId: input.userId,
      familyId: input.familyId,
      tokenHash: input.tokenHash,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(input.expiresAt),
      familyAbsoluteExpiresAt: new Date(input.familyAbsoluteExpiresAt),
      revokedAt: null,
      replacedByTokenHash: null,
    };
    this.refreshTokensByHash.set(record.tokenHash, record);
    return normalizeRefreshTokenRecord(record);
  }

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const raw = this.refreshTokensByHash.get(tokenHash);
    if (!raw) return null;
    const record = normalizeRefreshTokenRecord(raw);
    if (record.expiresAt.getTime() <= Date.now()) {
      this.refreshTokensByHash.delete(tokenHash);
      return null;
    }
    // Intentionally return revoked records so callers can trigger reuse detection.
    return record;
  }

  async rotateRefreshToken(
    oldTokenHash: string,
    nextRecord: CreateRefreshTokenInput
  ): Promise<RefreshTokenRecord | null> {
    const raw = this.refreshTokensByHash.get(oldTokenHash);
    if (!raw) return null;
    const existing = normalizeRefreshTokenRecord(raw);
    const nowMs = Date.now();
    if (existing.expiresAt.getTime() <= nowMs) {
      this.refreshTokensByHash.delete(oldTokenHash);
      return null;
    }
    if (existing.revokedAt !== null) {
      return null;
    }

    const nowIso = new Date(nowMs).toISOString();
    this.refreshTokensByHash.set(oldTokenHash, {
      ...existing,
      revokedAt: nowIso,
      replacedByTokenHash: nextRecord.tokenHash,
    });

    const created: RefreshTokenRecord = {
      id: nextRecord.id,
      userId: nextRecord.userId,
      familyId: nextRecord.familyId,
      tokenHash: nextRecord.tokenHash,
      createdAt: nowIso,
      expiresAt: new Date(nextRecord.expiresAt),
      familyAbsoluteExpiresAt: new Date(nextRecord.familyAbsoluteExpiresAt),
      revokedAt: null,
      replacedByTokenHash: null,
    };
    this.refreshTokensByHash.set(created.tokenHash, created);
    return normalizeRefreshTokenRecord(created);
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const nowIso = new Date().toISOString();
    for (const [hash, record] of this.refreshTokensByHash.entries()) {
      if (record.familyId === familyId && record.revokedAt === null) {
        this.refreshTokensByHash.set(hash, { ...record, revokedAt: nowIso });
      }
    }
  }

  async revokeOtherRefreshTokenFamilies(userId: string, keepFamilyId?: string): Promise<void> {
    const nowIso = new Date().toISOString();
    for (const [hash, record] of this.refreshTokensByHash.entries()) {
      if (
        record.userId === userId &&
        record.revokedAt === null &&
        (!keepFamilyId || record.familyId !== keepFamilyId)
      ) {
        this.refreshTokensByHash.set(hash, { ...record, revokedAt: nowIso });
      }
    }
  }

  async deleteAllRefreshTokensForUser(userId: string): Promise<void> {
    for (const [hash, record] of this.refreshTokensByHash.entries()) {
      if (record.userId === userId) {
        this.refreshTokensByHash.delete(hash);
      }
    }
  }

  async listLabRunsByUser(userId: string): Promise<LabRunRecord[]> {
    return Array.from(this.runsById.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_RUNS_PER_USER);
  }

  async findLabRunById(userId: string, runId: string): Promise<LabRunRecord | null> {
    const run = this.runsById.get(runId);
    if (!run || run.userId !== userId) return null;
    return run;
  }

  async createLabRun(userId: string, input: CreateLabRunInput): Promise<LabRunRecord> {
    const run: LabRunRecord = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      createdAt: new Date().toISOString(),
    };
    this.runsById.set(run.id, run);

    const userRuns = Array.from(this.runsById.values()).filter((r) => r.userId === userId);
    if (userRuns.length > MAX_RUNS_PER_USER) {
      const overflow = userRuns.length - MAX_RUNS_PER_USER;
      for (let i = 0; i < overflow; i += 1) {
        this.runsById.delete(userRuns[i].id);
      }
    }

    return run;
  }

  async deleteLabRun(userId: string, runId: string): Promise<boolean> {
    const existing = this.runsById.get(runId);
    if (!existing || existing.userId !== userId) return false;
    this.runsById.delete(runId);
    return true;
  }

  async listSavedRigsByUser(
    userId: string,
    experiment?: ExperimentKind
  ): Promise<SavedRigRecord[]> {
    return Array.from(this.rigsById.values())
      .filter((r) => r.userId === userId && (!experiment || r.experiment === experiment))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveRig(userId: string, input: SaveRigInput): Promise<SavedRigRecord> {
    const rig: SavedRigRecord = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      updatedAt: new Date().toISOString(),
    };
    this.rigsById.set(rig.id, rig);

    const userRigs = Array.from(this.rigsById.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    if (userRigs.length > 50) {
      const overflow = userRigs.length - 50;
      for (let i = 0; i < overflow; i += 1) {
        this.rigsById.delete(userRigs[i].id);
      }
    }
    return rig;
  }

  async deleteSavedRig(userId: string, rigId: string): Promise<boolean> {
    const existing = this.rigsById.get(rigId);
    if (!existing || existing.userId !== userId) return false;
    this.rigsById.delete(rigId);
    return true;
  }
}

export class MongoLabStore implements ILabStore {
  readonly storageMode: StorageMode = 'mongodb';
  private users: Collection<UserRecord>;
  private refreshTokens: Collection<RefreshTokenRecord>;
  private rateLimits: Collection<RateLimitBucketRecord>;
  private labRuns: Collection<LabRunRecord>;
  private savedRigs: Collection<SavedRigRecord>;

  constructor(db: Db) {
    this.users = db.collection<UserRecord>('users');
    this.refreshTokens = db.collection<RefreshTokenRecord>('refresh_tokens');
    this.rateLimits = db.collection<RateLimitBucketRecord>('rate_limits');
    this.labRuns = db.collection<LabRunRecord>('lab_runs');
    this.savedRigs = db.collection<SavedRigRecord>('saved_rigs');
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.users.createIndex({ email: 1 }, { unique: true }),
      this.users.createIndex({ id: 1 }, { unique: true }),
      this.refreshTokens.createIndex({ tokenHash: 1 }, { unique: true }),
      this.refreshTokens.createIndex({ userId: 1 }),
      this.refreshTokens.createIndex({ familyId: 1 }),
      this.refreshTokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.rateLimits.createIndex({ key: 1 }, { unique: true }),
      this.rateLimits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.labRuns.createIndex({ userId: 1, createdAt: -1 }),
      this.labRuns.createIndex({ id: 1 }, { unique: true }),
      this.savedRigs.createIndex({ userId: 1, updatedAt: -1 }),
      this.savedRigs.createIndex({ id: 1 }, { unique: true }),
    ]);
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const raw = await this.users.findOne(
      { email: email.toLowerCase() },
      { projection: { _id: 0 } }
    );
    return raw ? normalizeUserRecord(raw) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const raw = await this.users.findOne({ id }, { projection: { _id: 0 } });
    return raw ? normalizeUserRecord(raw) : null;
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<UserRecord> {
    const user: UserRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      role: 'user',
      createdAt: new Date().toISOString(),
      emailVerifiedAt: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      authProviders: [],
    };
    await this.users.insertOne({ ...user });
    return user;
  }

  async updateUserName(userId: string, name: string): Promise<UserRecord | null> {
    const result = await this.users.findOneAndUpdate(
      { id: userId },
      { $set: { name } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return result ? normalizeUserRecord(result) : null;
  }

  async updateUserPassword(userId: string, newPasswordHash: string): Promise<boolean> {
    const result = await this.users.updateOne(
      { id: userId },
      { $set: { passwordHash: newPasswordHash } }
    );
    return result.matchedCount === 1;
  }

  async recordFailedLogin(
    userId: string,
    nowMs = Date.now()
  ): Promise<{ failedLoginAttempts: number; lockedUntil: string | null }> {
    const updated = await this.users.findOneAndUpdate(
      { id: userId },
      { $inc: { failedLoginAttempts: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    if (!updated) {
      return { failedLoginAttempts: 0, lockedUntil: null };
    }
    const attempts = updated.failedLoginAttempts ?? 1;
    const lockedUntil = computeLockoutUntil(attempts, nowMs);
    if (lockedUntil) {
      await this.users.updateOne({ id: userId }, { $set: { lockedUntil } });
    }
    return { failedLoginAttempts: attempts, lockedUntil };
  }

  async clearFailedLogins(userId: string): Promise<void> {
    await this.users.updateOne(
      { id: userId },
      { $set: { failedLoginAttempts: 0, lockedUntil: null } }
    );
  }

  async deleteUserCascade(userId: string): Promise<boolean> {
    const res = await this.users.deleteOne({ id: userId });
    if (res.deletedCount !== 1) return false;
    await Promise.all([
      this.refreshTokens.deleteMany({ userId }),
      this.labRuns.deleteMany({ userId }),
      this.savedRigs.deleteMany({ userId }),
    ]);
    return true;
  }

  async createRefreshToken(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const record: RefreshTokenRecord = {
      id: input.id,
      userId: input.userId,
      familyId: input.familyId,
      tokenHash: input.tokenHash,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(input.expiresAt),
      familyAbsoluteExpiresAt: new Date(input.familyAbsoluteExpiresAt),
      revokedAt: null,
      replacedByTokenHash: null,
    };
    await this.refreshTokens.insertOne({ ...record });
    return normalizeRefreshTokenRecord(record);
  }

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const raw = await this.refreshTokens.findOne({ tokenHash }, { projection: { _id: 0 } });
    if (!raw) return null;
    const record = normalizeRefreshTokenRecord(raw);
    if (record.expiresAt.getTime() <= Date.now()) {
      await this.refreshTokens.deleteOne({ tokenHash });
      return null;
    }
    // Intentionally return revoked records so callers can trigger reuse detection.
    return record;
  }

  async rotateRefreshToken(
    oldTokenHash: string,
    nextRecord: CreateRefreshTokenInput
  ): Promise<RefreshTokenRecord | null> {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const claimed = await this.refreshTokens.findOneAndUpdate(
      {
        tokenHash: oldTokenHash,
        revokedAt: null,
        expiresAt: { $gt: new Date(nowMs) },
      },
      {
        $set: {
          revokedAt: nowIso,
          replacedByTokenHash: nextRecord.tokenHash,
        },
      },
      { returnDocument: 'before', projection: { _id: 0 } }
    );
    if (!claimed) return null;

    const created: RefreshTokenRecord = {
      id: nextRecord.id,
      userId: nextRecord.userId,
      familyId: nextRecord.familyId,
      tokenHash: nextRecord.tokenHash,
      createdAt: nowIso,
      expiresAt: new Date(nextRecord.expiresAt),
      familyAbsoluteExpiresAt: new Date(nextRecord.familyAbsoluteExpiresAt),
      revokedAt: null,
      replacedByTokenHash: null,
    };
    await this.refreshTokens.insertOne({ ...created });
    return normalizeRefreshTokenRecord(created);
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const nowIso = new Date().toISOString();
    await this.refreshTokens.updateMany(
      { familyId, revokedAt: null },
      { $set: { revokedAt: nowIso } }
    );
  }

  async revokeOtherRefreshTokenFamilies(userId: string, keepFamilyId?: string): Promise<void> {
    const nowIso = new Date().toISOString();
    if (keepFamilyId) {
      await this.refreshTokens.updateMany(
        { userId, revokedAt: null, familyId: { $ne: keepFamilyId } },
        { $set: { revokedAt: nowIso } }
      );
    } else {
      await this.refreshTokens.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: nowIso } }
      );
    }
  }

  async deleteAllRefreshTokensForUser(userId: string): Promise<void> {
    await this.refreshTokens.deleteMany({ userId });
  }

  async incrementRateLimit(
    key: string,
    windowMs: number
  ): Promise<{ count: number; resetAt: number }> {
    const now = Date.now();
    const existing = await this.rateLimits.findOne({ key }, { projection: { _id: 0 } });
    if (!existing || existing.resetAt <= now) {
      const resetAt = now + windowMs;
      await this.rateLimits.updateOne(
        { key },
        {
          $set: {
            count: 1,
            resetAt,
            expiresAt: new Date(resetAt),
          },
        },
        { upsert: true }
      );
      return { count: 1, resetAt };
    }

    const updated = await this.rateLimits.findOneAndUpdate(
      { key },
      { $inc: { count: 1 } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return {
      count: updated?.count ?? existing.count + 1,
      resetAt: updated?.resetAt ?? existing.resetAt,
    };
  }

  async listLabRunsByUser(userId: string): Promise<LabRunRecord[]> {
    return this.labRuns
      .find({ userId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
  }

  async findLabRunById(userId: string, runId: string): Promise<LabRunRecord | null> {
    return this.labRuns.findOne({ id: runId, userId }, { projection: { _id: 0 } });
  }

  async createLabRun(userId: string, input: CreateLabRunInput): Promise<LabRunRecord> {
    const run: LabRunRecord = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      createdAt: new Date().toISOString(),
    };
    await this.labRuns.insertOne({ ...run });
    return run;
  }

  async deleteLabRun(userId: string, runId: string): Promise<boolean> {
    const result = await this.labRuns.deleteOne({ id: runId, userId });
    return result.deletedCount === 1;
  }

  async listSavedRigsByUser(
    userId: string,
    experiment?: ExperimentKind
  ): Promise<SavedRigRecord[]> {
    const query = experiment ? { userId, experiment } : { userId };
    return this.savedRigs
      .find(query, { projection: { _id: 0 } })
      .sort({ updatedAt: -1 })
      .limit(50)
      .toArray();
  }

  async saveRig(userId: string, input: SaveRigInput): Promise<SavedRigRecord> {
    const rig: SavedRigRecord = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      updatedAt: new Date().toISOString(),
    };
    await this.savedRigs.insertOne({ ...rig });
    return rig;
  }

  async deleteSavedRig(userId: string, rigId: string): Promise<boolean> {
    const result = await this.savedRigs.deleteOne({ id: rigId, userId });
    return result.deletedCount === 1;
  }
}
