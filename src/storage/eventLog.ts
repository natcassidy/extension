// The event log lives in IndexedDB: append-only, one record per action.
import type { PipEvent, PipEventInput } from '../engine/events.ts';
import { migrateEvents } from './migrate.ts';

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

/** All events, oldest first, cleaned by the migrations (broken records are skipped, not deleted). */
export async function loadEvents(): Promise<PipEvent[]> {
  return (await loadEventsWithReport()).events;
}

export async function loadEventsWithReport(): Promise<{ events: PipEvent[]; dropped: number }> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readonly');
  const all = (await done(tx.objectStore(STORE).getAll())) as unknown[];
  return migrateEvents(all);
}

/**
 * Replaces the whole log (import and restore). Runs in one transaction, so
 * either every event is written or the old log stays as it was.
 */
export async function replaceAllEvents(events: readonly PipEvent[]): Promise<number> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  store.clear();
  for (const e of events) {
    const { id: _id, ...rest } = e;
    store.add(rest);
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('import aborted'));
  });
  return events.length;
}

/** For tests only: forget the cached connection. */
export function _resetForTests(): void {
  dbPromise?.then((db) => db.close()).catch(() => {});
  dbPromise = null;
}
