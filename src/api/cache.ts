import { openDB, type IDBPDatabase } from 'idb';

const DB_NAME = 'epoch-cache';
const STORE_NAME = 'api-responses';
const DB_VERSION = 1;
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CacheEntry {
  data: unknown;
  timestamp: number;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
}

export async function getCached<T>(url: string, ttl: number = DEFAULT_TTL_MS): Promise<T | null> {
  try {
    const db = await getDB();
    const entry = await db.get(STORE_NAME, url) as CacheEntry | undefined;

    if (!entry) return null;

    if (Date.now() - entry.timestamp > ttl) {
      await db.delete(STORE_NAME, url);
      return null;
    }

    return entry.data as T;
  } catch (error) {
    console.warn('[EPOCH cache] Read failed:', error);
    return null;
  }
}

export async function setCache(url: string, data: unknown): Promise<void> {
  try {
    const db = await getDB();
    const entry: CacheEntry = { data, timestamp: Date.now() };
    await db.put(STORE_NAME, entry, url);
  } catch (error) {
    console.warn('[EPOCH cache] Write failed:', error);
  }
}
