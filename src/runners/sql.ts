// Page side of the SQL runner. Starts the worker on demand, enforces a time
// limit per query (terminating and restarting the worker if it runs over),
// and turns replies into promises.
import type { Table } from './compare.ts';
import type { SqlCheck } from './sqlCore.ts';

const TIME_LIMIT_MS = 4000;
/** The first start compiles about 700 kB of WebAssembly; give it longer. */
const START_LIMIT_MS = 15000;

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: number }>();

function start(): Promise<void> {
  if (ready) return ready;
  const w = new Worker(new URL('./sqlWorker.ts', import.meta.url), { type: 'module' });
  worker = w;
  ready = new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('The SQL engine took too long to start.')), START_LIMIT_MS);
    w.addEventListener('message', function onReady(e: MessageEvent) {
      if (!('ready' in e.data)) return;
      w.removeEventListener('message', onReady);
      clearTimeout(timer);
      if (e.data.ready) resolve();
      else reject(new Error(`The SQL engine could not start: ${e.data.error}`));
    });
    w.addEventListener('error', (e) => {
      clearTimeout(timer);
      reject(new Error(`The SQL engine could not start: ${e.message || 'worker error'}`));
    });
  });
  w.addEventListener('message', (e: MessageEvent) => {
    const p = pending.get(e.data?.id);
    if (!p) return;
    pending.delete(e.data.id);
    clearTimeout(p.timer);
    if (e.data.ok) p.resolve(e.data.check ?? e.data.table);
    else p.reject(new Error(e.data.error));
  });
  ready.catch(() => stop());
  return ready;
}

function stop(): void {
  worker?.terminate();
  worker = null;
  ready = null;
  for (const p of pending.values()) {
    clearTimeout(p.timer);
    p.reject(new Error('The SQL engine stopped.'));
  }
  pending.clear();
}

/** Start loading the engine in the background (when a live SQL card is offered). */
export function warmSql(): void {
  void start().catch(() => {});
}

async function call<T>(msg: Record<string, unknown>): Promise<T> {
  await start();
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(id);
      stop();
      reject(new Error(`Stopped after ${TIME_LIMIT_MS / 1000} seconds. Is there a recursive CTE without an end, or a huge cross join?`));
    }, TIME_LIMIT_MS);
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
    worker!.postMessage({ ...msg, id });
  });
}

export function checkSql(dataset: string, query: string, solution: string, ordered: boolean): Promise<SqlCheck> {
  return call<SqlCheck>({ op: 'check', dataset, query, solution, ordered });
}

export function runSql(dataset: string, query: string): Promise<Table> {
  return call<Table>({ op: 'run', dataset, query });
}
