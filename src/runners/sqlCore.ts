// Runs a live SQL card against a fresh copy of its dataset and checks the
// result against the card's reference solution. Shared by the SQL worker
// and the unit tests (which run every card's solution in Node).
import type { Database, SqlJsStatic } from 'sql.js';
import { compareTables, type Comparison, type Table } from './compare.ts';

export interface SqlCheck {
  /** The user's result, or null if the query failed. */
  actual: Table | null;
  expected: Table;
  /** SQLite's error message, if the query failed. */
  error: string | null;
  comparison: Comparison;
  ms: number;
}

function fresh(SQL: SqlJsStatic, seed: string): Database {
  const db = new SQL.Database();
  db.exec(seed);
  return db;
}

/** The last result set of a query (a script can hold several statements). */
export function runQuery(SQL: SqlJsStatic, seed: string, query: string): Table {
  const db = fresh(SQL, seed);
  try {
    const results = db.exec(query);
    const last = results.at(-1);
    return last ? { columns: last.columns, rows: last.values as Table['rows'] } : { columns: [], rows: [] };
  } finally {
    db.close();
  }
}

export function checkQuery(SQL: SqlJsStatic, seed: string, query: string, solution: string, ordered: boolean): SqlCheck {
  const t0 = performance.now();
  const expected = runQuery(SQL, seed, solution);
  let actual: Table | null = null;
  let error: string | null = null;
  try {
    actual = runQuery(SQL, seed, query);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  let comparison: Comparison;
  if (error) comparison = { ok: false, message: `SQLite says: ${error}` };
  else if (actual!.columns.length === 0) comparison = { ok: false, message: 'Your query returned no result set. Is it a SELECT?' };
  else comparison = compareTables(expected, actual!, ordered);
  return { actual, expected, error, comparison, ms: Math.round(performance.now() - t0) };
}
