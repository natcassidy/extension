// The SQL runner: SQLite compiled to WebAssembly (sql.js), in a worker so a
// runaway query can be stopped without freezing the new tab. Loaded only
// when a live SQL card is offered.
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import shop from '../../content/datasets/shop.sql?raw';
import history from '../../content/datasets/history.sql?raw';
import { checkQuery, runQuery } from './sqlCore.ts';

const SEEDS: Record<string, string> = { shop, history };

export type SqlRequest =
  | { id: number; op: 'check'; dataset: string; query: string; solution: string; ordered: boolean }
  | { id: number; op: 'run'; dataset: string; query: string };

let sql: Promise<SqlJsStatic> | null = null;
const ready = () => (sql ??= initSqlJs({ locateFile: () => wasmUrl }));

void ready().then(
  () => postMessage({ ready: true }),
  (e: unknown) => postMessage({ ready: false, error: String(e) }),
);

onmessage = async (e: MessageEvent<SqlRequest>) => {
  const req = e.data;
  try {
    const SQL = await ready();
    const seed = SEEDS[req.dataset];
    if (seed === undefined) throw new Error(`unknown dataset "${req.dataset}"`);
    if (req.op === 'check') {
      postMessage({ id: req.id, ok: true, check: checkQuery(SQL, seed, req.query, req.solution, req.ordered) });
    } else {
      postMessage({ id: req.id, ok: true, table: runQuery(SQL, seed, req.query) });
    }
  } catch (err) {
    postMessage({ id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
