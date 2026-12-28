import crypto from 'node:crypto';
import { Collection, Db } from 'mongodb';
import {
  AuthAuditLogRecord,
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_IDLE_TTL_MS,
  SessionMetadata,
  SessionRecord,
  UserRecord,
  UserRole,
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

export interface ILabStore {
  readonly storageMode: StorageMode;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role?: UserRole;
  }): Promise<UserRecord>;
  updateUserName(userId: string, name: string): Promise<UserRecord | null>;
  updateUserPassword(userId: string, newPasswordHash: string): Promise<boolean>;
  updateUserRole(userId: string, role: UserRole): Promise<UserRecord | null>;
  recordFailedLogin(
    userId: string,
    nowMs?: number
  ): Promise<{ failedLoginAttempts: number; lockedUntil: string | null }>;
  clearFailedLogins(userId: string): Promise<void>;
  deleteUserCascade(userId: string): Promise<boolean>;

  createSession(
    userId: string,
    tokenHash: string,
    meta?: SessionMetadata
  ): Promise<SessionRecord>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  touchSession(tokenHash: string, nowMs?: number): Promise<SessionRecord | null>;
  rotateSessionToken(
    oldTokenHash: string,
    newTokenHash: string,
    nowMs?: number
  ): Promise<SessionRecord | null>;
  listSessionsByUser(userId: string): Promise<SessionRecord[]>;
  deleteSessionById(userId: string, sessionId: string): Promise<boolean>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  deleteOtherSessionsForUser(userId: string, keepTokenHash?: string): Promise<void>;
  deleteAllSessionsForUser(userId: string): Promise<void>;

  appendAuditLog(
    entry: Omit<AuthAuditLogRecord, 'id' | 'timestamp'>
  ): Promise<AuthAuditLogRecord>;
  listAuditLogsByUser(userId: string, limit?: number): Promise<AuthAuditLogRecord[]>;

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
const MAX_AUDIT_LOGS_PER_USER = 500;

function normalizeSessionRecord(raw: SessionRecord): SessionRecord {
  const createdMs = new Date(raw.createdAt).getTime();
  const baseMs = Number.isFinite(createdMs) ? createdMs : Date.now();
  const expiresMs = new Date(raw.expiresAt).getTime();
  const idleExpiresAt = raw.idleExpiresAt
    ? new Date(raw.idleExpiresAt)
    : new Date(Number.isFinite(expiresMs) ? expiresMs : baseMs + SESSION_IDLE_TTL_MS);
  const absoluteExpiresAt = raw.absoluteExpiresAt
    ? new Date(raw.absoluteExpiresAt)
    : new Date(baseMs + SESSION_ABSOLUTE_TTL_MS);
  const effectiveExpiresAt = new Date(
    Math.min(idleExpiresAt.getTime(), absoluteExpiresAt.getTime())
  );

  return {
    ...raw,
    lastActiveAt: raw.lastActiveAt || raw.createdAt,
    rotatedAt: raw.rotatedAt || raw.createdAt,
    idleExpiresAt,
    absoluteExpiresAt,
    expiresAt: effectiveExpiresAt,
    userAgent: raw.userAgent || 'Unknown client',
    ipPrefix: raw.ipPrefix || 'local',
  };
}

function isSessionExpired(session: SessionRecord, nowMs = Date.now()): boolean {
  return (
    session.idleExpiresAt.getTime() <= nowMs ||
    session.absoluteExpiresAt.getTime() <= nowMs ||
    session.expiresAt.getTime() <= nowMs
  );
}

function normalizeUserRecord(raw: UserRecord): UserRecord {
  return {
    ...raw,
    role: raw.role ?? 'student',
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
  private sessionsByHash = new Map<string, SessionRecord>();
  private auditLogsByUser = new Map<string, AuthAuditLogRecord[]>();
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
    role?: UserRole;
  }): Promise<UserRecord> {
    const email = input.email.toLowerCase();
    const user: UserRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      email,
      passwordHash: input.passwordHash,
      role: input.role ?? 'student',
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

  async updateUserRole(userId: string, role: UserRole): Promise<UserRecord | null> {
    const existing = this.usersById.get(userId);
    if (!existing) return null;
    const updated: UserRecord = { ...normalizeUserRecord(existing), role };
    this.usersById.set(userId, updated);
    this.usersByEmail.set(updated.email, updated);
    return updated;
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
    await this.deleteAllSessionsForUser(userId);
    for (const [runId, run] of this.runsById.entries()) {
      if (run.userId === userId) this.runsById.delete(runId);
    }
    for (const [rigId, rig] of this.rigsById.entries()) {
      if (rig.userId === userId) this.rigsById.delete(rigId);
    }
    return true;
  }

  async createSession(
    userId: string,
    tokenHash: string,
    meta?: SessionMetadata
  ): Promise<SessionRecord> {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const idleExpiresAt = new Date(nowMs + SESSION_IDLE_TTL_MS);
    const absoluteExpiresAt = new Date(nowMs + SESSION_ABSOLUTE_TTL_MS);
    const session: SessionRecord = {
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      createdAt: nowIso,
      lastActiveAt: nowIso,
      rotatedAt: nowIso,
      idleExpiresAt,
      absoluteExpiresAt,
      expiresAt: idleExpiresAt,
      userAgent: meta?.userAgent || 'Unknown client',
      ipPrefix: meta?.ipPrefix || 'local',
    };
    this.sessionsByHash.set(tokenHash, session);
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const raw = this.sessionsByHash.get(tokenHash);
    if (!raw) return null;
    const session = normalizeSessionRecord(raw);
    if (isSessionExpired(session)) {
      this.sessionsByHash.delete(tokenHash);
      return null;
    }
    return session;
  }

  async touchSession(tokenHash: string, nowMs = Date.now()): Promise<SessionRecord | null> {
    const raw = this.sessionsByHash.get(tokenHash);
    if (!raw) return null;
    const session = normalizeSessionRecord(raw);
    if (isSessionExpired(session, nowMs)) {
      this.sessionsByHash.delete(tokenHash);
      return null;
    }
    const nextIdleMs = Math.min(nowMs + SESSION_IDLE_TTL_MS, session.absoluteExpiresAt.getTime());
    const nextIdle = new Date(nextIdleMs);
    const updated: SessionRecord = {
      ...session,
      lastActiveAt: new Date(nowMs).toISOString(),
      idleExpiresAt: nextIdle,
      expiresAt: nextIdle,
    };
    this.sessionsByHash.set(tokenHash, updated);
    return updated;
  }

  async rotateSessionToken(
    oldTokenHash: string,
    newTokenHash: string,
    nowMs = Date.now()
  ): Promise<SessionRecord | null> {
    const raw = this.sessionsByHash.get(oldTokenHash);
    if (!raw) return null;
    const session = normalizeSessionRecord(raw);
    if (isSessionExpired(session, nowMs)) {
      this.sessionsByHash.delete(oldTokenHash);
      return null;
    }
    const nowIso = new Date(nowMs).toISOString();
    const nextIdleMs = Math.min(nowMs + SESSION_IDLE_TTL_MS, session.absoluteExpiresAt.getTime());
    const nextIdle = new Date(nextIdleMs);
    const updated: SessionRecord = {
      ...session,
      tokenHash: newTokenHash,
      lastActiveAt: nowIso,
      rotatedAt: nowIso,
      idleExpiresAt: nextIdle,
      expiresAt: nextIdle,
    };
    this.sessionsByHash.delete(oldTokenHash);
    this.sessionsByHash.set(newTokenHash, updated);
    return updated;
  }

  async listSessionsByUser(userId: string): Promise<SessionRecord[]> {
    const nowMs = Date.now();
    const active: SessionRecord[] = [];
    for (const [hash, raw] of this.sessionsByHash.entries()) {
      const session = normalizeSessionRecord(raw);
      if (isSessionExpired(session, nowMs)) {
        this.sessionsByHash.delete(hash);
        continue;
      }
      if (session.userId === userId) {
        active.push(session);
      }
    }
    return active.sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
  }

  async deleteSessionById(userId: string, sessionId: string): Promise<boolean> {
    for (const [hash, session] of this.sessionsByHash.entries()) {
      if (session.userId === userId && session.id === sessionId) {
        this.sessionsByHash.delete(hash);
        return true;
      }
    }
    return false;
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.sessionsByHash.delete(tokenHash);
  }

  async deleteOtherSessionsForUser(userId: string, keepTokenHash?: string): Promise<void> {
    for (const [hash, session] of this.sessionsByHash.entries()) {
      if (session.userId === userId && hash !== keepTokenHash) {
        this.sessionsByHash.delete(hash);
      }
    }
  }

  async deleteAllSessionsForUser(userId: string): Promise<void> {
    for (const [hash, session] of this.sessionsByHash.entries()) {
      if (session.userId === userId) {
        this.sessionsByHash.delete(hash);
      }
    }
  }

  async appendAuditLog(
    entry: Omit<AuthAuditLogRecord, 'id' | 'timestamp'>
  ): Promise<AuthAuditLogRecord> {
    const record: AuthAuditLogRecord = {
      ...entry,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    };
    const key = record.userId ?? '__anonymous__';
    const list = this.auditLogsByUser.get(key) ?? [];
    list.unshift(record);
    if (list.length > MAX_AUDIT_LOGS_PER_USER) {
      list.length = MAX_AUDIT_LOGS_PER_USER;
    }
    this.auditLogsByUser.set(key, list);
    return record;
  }

  async listAuditLogsByUser(userId: string, limit = 30): Promise<AuthAuditLogRecord[]> {
    const list = this.auditLogsByUser.get(userId) ?? [];
    return list.slice(0, Math.max(1, Math.min(limit, 100)));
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
  private sessions: Collection<SessionRecord>;
  private auditLogs: Collection<AuthAuditLogRecord>;
  private rateLimits: Collection<RateLimitBucketRecord>;
  private labRuns: Collection<LabRunRecord>;
  private savedRigs: Collection<SavedRigRecord>;

  constructor(db: Db) {
    this.users = db.collection<UserRecord>('users');
    this.sessions = db.collection<SessionRecord>('sessions');
    this.auditLogs = db.collection<AuthAuditLogRecord>('auth_audit_logs');
    this.rateLimits = db.collection<RateLimitBucketRecord>('rate_limits');
    this.labRuns = db.collection<LabRunRecord>('lab_runs');
    this.savedRigs = db.collection<SavedRigRecord>('saved_rigs');
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.users.createIndex({ email: 1 }, { unique: true }),
      this.users.createIndex({ id: 1 }, { unique: true }),
      this.sessions.createIndex({ tokenHash: 1 }, { unique: true }),
      this.sessions.createIndex({ userId: 1 }),
      this.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.auditLogs.createIndex({ userId: 1, timestamp: -1 }),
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
    role?: UserRole;
  }): Promise<UserRecord> {
    const user: UserRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role ?? 'student',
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

  async updateUserRole(userId: string, role: UserRole): Promise<UserRecord | null> {
    const result = await this.users.findOneAndUpdate(
      { id: userId },
      { $set: { role } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return result ? normalizeUserRecord(result) : null;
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
      this.sessions.deleteMany({ userId }),
      this.labRuns.deleteMany({ userId }),
      this.savedRigs.deleteMany({ userId }),
    ]);
    return true;
  }

  async createSession(
    userId: string,
    tokenHash: string,
    meta?: SessionMetadata
  ): Promise<SessionRecord> {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const idleExpiresAt = new Date(nowMs + SESSION_IDLE_TTL_MS);
    const absoluteExpiresAt = new Date(nowMs + SESSION_ABSOLUTE_TTL_MS);
    const session: SessionRecord = {
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      createdAt: nowIso,
      lastActiveAt: nowIso,
      rotatedAt: nowIso,
      idleExpiresAt,
      absoluteExpiresAt,
      expiresAt: idleExpiresAt,
      userAgent: meta?.userAgent || 'Unknown client',
      ipPrefix: meta?.ipPrefix || 'local',
    };
    await this.sessions.insertOne({ ...session });
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const raw = await this.sessions.findOne({ tokenHash }, { projection: { _id: 0 } });
    if (!raw) return null;
    const session = normalizeSessionRecord(raw);
    if (isSessionExpired(session)) {
      await this.sessions.deleteOne({ tokenHash });
      return null;
    }
    return session;
  }

  async touchSession(tokenHash: string, nowMs = Date.now()): Promise<SessionRecord | null> {
    const session = await this.findSessionByTokenHash(tokenHash);
    if (!session) return null;
    const nextIdleMs = Math.min(nowMs + SESSION_IDLE_TTL_MS, session.absoluteExpiresAt.getTime());
    const nextIdle = new Date(nextIdleMs);
    const lastActiveAt = new Date(nowMs).toISOString();
    await this.sessions.updateOne(
      { tokenHash },
      { $set: { lastActiveAt, idleExpiresAt: nextIdle, expiresAt: nextIdle } }
    );
    return { ...session, lastActiveAt, idleExpiresAt: nextIdle, expiresAt: nextIdle };
  }

  async rotateSessionToken(
    oldTokenHash: string,
    newTokenHash: string,
    nowMs = Date.now()
  ): Promise<SessionRecord | null> {
    const session = await this.findSessionByTokenHash(oldTokenHash);
    if (!session) return null;
    const nowIso = new Date(nowMs).toISOString();
    const nextIdleMs = Math.min(nowMs + SESSION_IDLE_TTL_MS, session.absoluteExpiresAt.getTime());
    const nextIdle = new Date(nextIdleMs);
    const result = await this.sessions.findOneAndUpdate(
      { tokenHash: oldTokenHash },
      {
        $set: {
          tokenHash: newTokenHash,
          lastActiveAt: nowIso,
          rotatedAt: nowIso,
          idleExpiresAt: nextIdle,
          expiresAt: nextIdle,
        },
      },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return result ? normalizeSessionRecord(result) : null;
  }

  async listSessionsByUser(userId: string): Promise<SessionRecord[]> {
    const rawList = await this.sessions
      .find({ userId }, { projection: { _id: 0 } })
      .sort({ lastActiveAt: -1 })
      .toArray();
    const nowMs = Date.now();
    const active: SessionRecord[] = [];
    for (const raw of rawList) {
      const session = normalizeSessionRecord(raw);
      if (isSessionExpired(session, nowMs)) {
        await this.sessions.deleteOne({ tokenHash: session.tokenHash });
      } else {
        active.push(session);
      }
    }
    return active;
  }

  async deleteSessionById(userId: string, sessionId: string): Promise<boolean> {
    const result = await this.sessions.deleteOne({ userId, id: sessionId });
    return result.deletedCount === 1;
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.sessions.deleteOne({ tokenHash });
  }

  async deleteOtherSessionsForUser(userId: string, keepTokenHash?: string): Promise<void> {
    if (keepTokenHash) {
      await this.sessions.deleteMany({ userId, tokenHash: { $ne: keepTokenHash } });
    } else {
      await this.sessions.deleteMany({ userId });
    }
  }

  async deleteAllSessionsForUser(userId: string): Promise<void> {
    await this.sessions.deleteMany({ userId });
  }

  async appendAuditLog(
    entry: Omit<AuthAuditLogRecord, 'id' | 'timestamp'>
  ): Promise<AuthAuditLogRecord> {
    const record: AuthAuditLogRecord = {
      ...entry,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    };
    await this.auditLogs.insertOne({ ...record });
    return record;
  }

  async listAuditLogsByUser(userId: string, limit = 30): Promise<AuthAuditLogRecord[]> {
    return this.auditLogs
      .find({ userId }, { projection: { _id: 0 } })
      .sort({ timestamp: -1 })
      .limit(Math.max(1, Math.min(limit, 100)))
      .toArray();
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
