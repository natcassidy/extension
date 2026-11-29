// The event log lives in IndexedDB: append-only, one record per action.
import type { PipEvent, PipEventInput } from '../engine/events.ts';

const DB_NAME = 'pip';
const DB_VERSION = 1;
const STORE = 'events';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = factory.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
          store.createIndex('ts', 'ts');
          store.createIndex('type', 'type');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function appendEvent(input: PipEventInput, ts: number = Date.now()): Promise<PipEvent> {
  const db = await openDb();
  const event = { ...input, v: 1, ts } as PipEvent;
  const tx = db.transaction(STORE, 'readwrite');
  const req = tx.objectStore(STORE).add(event);
  // Commit straight away rather than when the task ends, which shrinks the
  // window in which closing the tab could lose this event.
  tx.commit?.();
  const id = await done(req);
  return { ...event, id: id as number };
}

/** All events, oldest first. */
export async function loadEvents(): Promise<PipEvent[]> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readonly');
  const all = (await done(tx.objectStore(STORE).getAll())) as PipEvent[];
  return all.sort((a, b) => a.ts - b.ts || (a.id ?? 0) - (b.id ?? 0));
}

/** For tests only: forget the cached connection. */
export function _resetForTests(): void {
  dbPromise?.then((db) => db.close()).catch(() => {});
  dbPromise = null;
}
