import { MongoClient } from 'mongodb';
import { ILabStore, MemoryLabStore, MongoLabStore } from '../services/storeService';

let activeStore: ILabStore | null = null;
let mongoClient: MongoClient | null = null;

export async function initDatabase(): Promise<ILabStore> {
  if (activeStore) return activeStore;

  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'chemlab3d';

  if (uri) {
    try {
      const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
      await client.connect();
      const db = client.db(dbName);
      const mongoStore = new MongoLabStore(db);
      await mongoStore.ensureIndexes();
      mongoClient = client;
      activeStore = mongoStore;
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
