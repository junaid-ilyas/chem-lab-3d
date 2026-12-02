import crypto from 'node:crypto';
import { Collection, Db } from 'mongodb';
import {
  SessionRecord,
  UserRecord,
  SESSION_TTL_MS,
} from '../models/authModels';
import { CreateLabRunInput, ExperimentKind, LabRunRecord } from '../models/labRunModels';
import { SavedRigRecord, SaveRigInput } from '../models/savedRigModels';

export type StorageMode = 'mongodb' | 'memory';

export interface ILabStore {
  readonly storageMode: StorageMode;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: { name: string; email: string; passwordHash: string }): Promise<UserRecord>;
  updateUserName(userId: string, name: string): Promise<UserRecord | null>;
  updateUserPassword(userId: string, newPasswordHash: string): Promise<boolean>;
  createSession(userId: string, tokenHash: string): Promise<SessionRecord>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  deleteOtherSessionsForUser(userId: string, keepTokenHash?: string): Promise<void>;
  listLabRunsByUser(userId: string): Promise<LabRunRecord[]>;
  findLabRunById(userId: string, runId: string): Promise<LabRunRecord | null>;
  createLabRun(userId: string, input: CreateLabRunInput): Promise<LabRunRecord>;
  deleteLabRun(userId: string, runId: string): Promise<boolean>;
  listSavedRigsByUser(userId: string, experiment?: ExperimentKind): Promise<SavedRigRecord[]>;
  saveRig(userId: string, input: SaveRigInput): Promise<SavedRigRecord>;
  deleteSavedRig(userId: string, rigId: string): Promise<boolean>;
}

export const MAX_RUNS_PER_USER = 100;

export class MemoryLabStore implements ILabStore {
  readonly storageMode: StorageMode = 'memory';
  private usersById = new Map<string, UserRecord>();
  private usersByEmail = new Map<string, UserRecord>();
  private sessionsByHash = new Map<string, SessionRecord>();
  private runsById = new Map<string, LabRunRecord>();
  private rigsById = new Map<string, SavedRigRecord>();

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.usersByEmail.get(email.toLowerCase()) ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.usersById.get(id) ?? null;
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
      role: 'student',
      createdAt: new Date().toISOString(),
    };
    this.usersById.set(user.id, user);
    this.usersByEmail.set(email, user);
    return user;
  }

  async updateUserName(userId: string, name: string): Promise<UserRecord | null> {
    const existing = this.usersById.get(userId);
    if (!existing) return null;
    const updated: UserRecord = { ...existing, name };
    this.usersById.set(userId, updated);
    this.usersByEmail.set(updated.email, updated);
    return updated;
  }

  async updateUserPassword(userId: string, newPasswordHash: string): Promise<boolean> {
    const existing = this.usersById.get(userId);
    if (!existing) return false;
    const updated: UserRecord = { ...existing, passwordHash: newPasswordHash };
    this.usersById.set(userId, updated);
    this.usersByEmail.set(updated.email, updated);
    return true;
  }

  async createSession(userId: string, tokenHash: string): Promise<SessionRecord> {
    const session: SessionRecord = {
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    };
    this.sessionsByHash.set(tokenHash, session);
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const session = this.sessionsByHash.get(tokenHash);
    if (!session) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      this.sessionsByHash.delete(tokenHash);
      return null;
    }
    return session;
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

    // Enforce the 100-run-per-user cap by evicting the oldest runs for this user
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
  private labRuns: Collection<LabRunRecord>;
  private savedRigs: Collection<SavedRigRecord>;

  constructor(db: Db) {
    this.users = db.collection<UserRecord>('users');
    this.sessions = db.collection<SessionRecord>('sessions');
    this.labRuns = db.collection<LabRunRecord>('lab_runs');
    this.savedRigs = db.collection<SavedRigRecord>('saved_rigs');
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.users.createIndex({ email: 1 }, { unique: true }),
      this.users.createIndex({ id: 1 }, { unique: true }),
      this.sessions.createIndex({ tokenHash: 1 }, { unique: true }),
      this.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.labRuns.createIndex({ userId: 1, createdAt: -1 }),
      this.labRuns.createIndex({ id: 1 }, { unique: true }),
      this.savedRigs.createIndex({ userId: 1, updatedAt: -1 }),
      this.savedRigs.createIndex({ id: 1 }, { unique: true }),
    ]);
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.users.findOne({ email: email.toLowerCase() }, { projection: { _id: 0 } });
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.users.findOne({ id }, { projection: { _id: 0 } });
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
      role: 'student',
      createdAt: new Date().toISOString(),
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
    return result ?? null;
  }

  async updateUserPassword(userId: string, newPasswordHash: string): Promise<boolean> {
    const result = await this.users.updateOne(
      { id: userId },
      { $set: { passwordHash: newPasswordHash } }
    );
    return result.matchedCount === 1;
  }

  async createSession(userId: string, tokenHash: string): Promise<SessionRecord> {
    const session: SessionRecord = {
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    };
    await this.sessions.insertOne({ ...session });
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const session = await this.sessions.findOne({ tokenHash }, { projection: { _id: 0 } });
    if (!session) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      await this.sessions.deleteOne({ tokenHash });
      return null;
    }
    return { ...session, expiresAt: new Date(session.expiresAt) };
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
