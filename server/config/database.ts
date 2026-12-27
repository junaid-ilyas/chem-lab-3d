import dns from 'node:dns';
import { MongoClient } from 'mongodb';
import { ILabStore, MemoryLabStore, MongoLabStore } from '../services/storeService';

let activeStore: ILabStore | null = null;
let mongoClient: MongoClient | null = null;

async function connectMongoStore(
  uri: string,
  dbName: string
): Promise<{ client: MongoClient; store: MongoLabStore }> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(dbName);
    const store = new MongoLabStore(db);
    await store.ensureIndexes();
    return { client, store };
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
}

export async function initDatabase(): Promise<ILabStore> {
  if (activeStore) return activeStore;

  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'chemlab3d';

  if (uri) {
    try {
      let connected: { client: MongoClient; store: MongoLabStore };
      try {
        connected = await connectMongoStore(uri, dbName);
      } catch (firstError: unknown) {
        const msg = firstError instanceof Error ? firstError.message : '';
        if (uri.startsWith('mongodb+srv://') && /querySrv|ECONNREFUSED|ESERVFAIL/i.test(msg)) {
          dns.setServers(['1.1.1.1', '8.8.8.8']);
          connected = await connectMongoStore(uri, dbName);
        } else {
          throw firstError;
        }
      }
      mongoClient = connected.client;
      activeStore = connected.store;
      console.log(`[ChemLab 3D] Connected to MongoDB (${dbName})`);
      return activeStore;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown connection error';
      console.warn(
        `[ChemLab 3D] MongoDB connection failed (${message}); falling back to in-memory session store.`
      );
    }
  } else {
    console.log(
      '[ChemLab 3D] MONGODB_URI not set; using in-memory store for auth & saved lab runs.'
    );
  }

  activeStore = new MemoryLabStore();
  return activeStore;
}

export function getStore(): ILabStore {
  if (!activeStore) {
    activeStore = new MemoryLabStore();
  }
  return activeStore;
}

export async function closeDatabase(): Promise<void> {
  if (mongoClient) {
    await mongoClient.close();
    mongoClient = null;
  }
  activeStore = null;
}
