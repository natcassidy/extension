import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { cards } from '../src/content/data.ts';
import { DATASETS } from '../src/content/datasets.ts';
import { compareTables } from '../src/runners/compare.ts';
import { checkQuery, runQuery } from '../src/runners/sqlCore.ts';

const root = join(import.meta.dirname, '..');
const seed = (ds: string) => readFileSync(join(root, 'content', 'datasets', `${ds}.sql`), 'utf8');
let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs();
});

describe('compareTables', () => {
  const t = (rows: (string | number | null)[][], columns = ['a', 'b']) => ({ columns, rows });
  it('matches regardless of order unless order matters', () => {
    expect(compareTables(t([[1, 'x'], [2, 'y']]), t([[2, 'y'], [1, 'x']]), false).ok).toBe(true);
    const c = compareTables(t([[1, 'x'], [2, 'y']]), t([[2, 'y'], [1, 'x']]), true);
    expect(c.ok).toBe(false);
    expect(c.message).toMatch(/wrong order/);
  });
  it('explains column and row count differences', () => {
    expect(compareTables(t([[1, 'x']]), t([[1]], ['a']), false).message).toMatch(/Expected 2 columns \(a, b\), got 1/);
    expect(compareTables(t([[1, 'x']]), t([[1, 'x'], [2, 'y']]), false).message).toMatch(/Expected 1 row, got 2/);
  });
  it('names a row that does not belong and one that is missing', () => {
    const c = compareTables(t([[1, 'x'], [2, 'y']]), t([[1, 'x'], [3, 'z']]), false);
    expect(c.message).toBe("Row 2 (3, z) isn't in the expected result; for example (2, y) is missing.");
    expect(c.row).toBe(1);
  });
  it('treats nearly equal decimals as equal, and NULL as NULL', () => {
    expect(compareTables(t([[0.3, null]]), t([[0.1 + 0.2, null]]), true).ok).toBe(true);
    expect(compareTables(t([[1, null]]), t([[1, 'NULL']]), true).ok).toBe(false);
  });
});

describe('SQL datasets', () => {
  it.each(Object.keys(DATASETS))('the schema strip for %s matches the seed script', (ds) => {
    const db = new SQL.Database();
    db.exec(seed(ds));
    const tables = db.exec("select name from sqlite_master where type = 'table' order by rowid")[0]!.values.map((r) => String(r[0]));
    const got = Object.fromEntries(tables.map((n) => [n, db.exec(`pragma table_info(${n})`)[0]!.values.map((r) => String(r[1]))]));
    expect(got).toEqual(DATASETS[ds as keyof typeof DATASETS].tables);
  });
});

const sqlCards = cards.filter((c) => c.sql);
describe('live SQL cards', () => {
  it('there are live SQL cards for both datasets', () => {
    expect(sqlCards.filter((c) => c.sql!.dataset === 'shop').length).toBeGreaterThanOrEqual(10);
    expect(sqlCards.filter((c) => c.sql!.dataset === 'history').length).toBeGreaterThanOrEqual(4);
  });

  it.each(sqlCards.map((c) => [c.id, c]))('%s: the solution runs and returns rows; the starter does not already pass', (_id, c) => {
    const { dataset, solution, starter, ordered } = c.sql!;
    const result = runQuery(SQL, seed(dataset), solution);
    expect(result.columns.length).toBeGreaterThan(0);
    expect(result.rows.length).toBeGreaterThan(0);
    if (ordered) expect(solution).toMatch(/order\s+by/i);
    expect(checkQuery(SQL, seed(dataset), solution, solution, ordered).comparison.ok).toBe(true);
    if (starter.trim()) expect(checkQuery(SQL, seed(dataset), starter, solution, ordered).comparison.ok).toBe(false);
  });
});

// The JavaScript runner's worker code, exactly as it ships in public/sandbox.js.
type WorkerReply = { ok: boolean; error?: string; results?: { pass: boolean; actual?: unknown; error?: string }[] };
function loadHarness(): (msg: { code: string; name: string; tests: unknown[] }) => WorkerReply {
  const source = readFileSync(join(root, 'public', 'sandbox.js'), 'utf8');
  const context = vm.createContext({ JSON, Number, Object, Array, Math, Date, Set, Map, String, Blob: undefined, URL });
  const workerMain = vm.runInContext(`${source}\n;workerMain`, context) as (self: unknown) => void;
  return (msg) => {
    let reply: WorkerReply | null = null;
    const self = { onmessage: null as null | ((e: { data: unknown }) => void), postMessage: (d: WorkerReply) => (reply = d) };
    workerMain(self);
    self.onmessage!({ data: msg });
    return reply!;
  };
}

const jsCards = cards.filter((c) => c.js);
describe('JavaScript runner', () => {
  const run = loadHarness();
  it('runs a function against tests and reports actual values', () => {
    const r = run({ code: 'function add(a, b) { return a + b; }', name: 'add', tests: [{ args: [1, 2], expected: 3 }, { args: [2, 2], expected: 5 }] });
    expect(r.ok).toBe(true);
    expect(r.results!.map((x) => x.pass)).toEqual([true, false]);
    expect(r.results![1]!.actual).toBe(4);
  });
  it('explains syntax errors, a missing function and thrown errors', () => {
    expect(run({ code: 'function add(a, b) { return a + ; }', name: 'add', tests: [] }).error).toMatch(/SyntaxError/);
    expect(run({ code: 'function plus(a, b) { return a + b; }', name: 'add', tests: [] }).error).toMatch(/No function called add/);
    const r = run({ code: 'function add() { throw new Error("nope"); }', name: 'add', tests: [{ args: [], expected: 1 }] });
    expect(r.results![0]!.error).toBe('Error: nope');
  });
  it('compares arrays and objects deeply and turns BigInt results into numbers when exact', () => {
    const r = run({ code: 'function f() { return [1, {a: 2n}]; }', name: 'f', tests: [{ args: [], expected: [1, { a: 2 }] }] });
    expect(r.results![0]!.pass).toBe(true);
  });

  it('there are live JavaScript cards', () => expect(jsCards.length).toBeGreaterThanOrEqual(8));

  it.each(jsCards.map((c) => [c.id, c]))('%s: the solution passes every test and the starter does not', (_id, c) => {
    const { solution, starter, name, tests } = c.js!;
    const good = run({ code: solution, name, tests });
    expect(good.error).toBeUndefined();
    expect(good.results!.map((r, i) => (r.pass ? 'pass' : `test ${i + 1}: got ${JSON.stringify(r.actual ?? r.error)}`))).toEqual(tests.map(() => 'pass'));
    const bad = run({ code: starter, name, tests });
    expect(bad.ok && bad.results!.every((r) => r.pass)).toBe(false);
  });
});
