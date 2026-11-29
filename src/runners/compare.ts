// Compares a query's result with the expected result and explains the first
// difference in plain words: input, expected and actual. Pure.

export type Cell = string | number | null | Uint8Array;
export interface Table {
  columns: string[];
  rows: Cell[][];
}

export interface Comparison {
  ok: boolean;
  /** What differs, in one sentence. Empty when ok. */
  message: string;
  /** 0-based index (in display order) of the first row that differs, if any. */
  row?: number;
}

/** Numbers are compared to 6 decimal places so 0.1 + 0.2 matches 0.3. */
function norm(v: Cell): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6);
  if (v instanceof Uint8Array) return `blob:${v.length}`;
  return `'${v}'`;
}

export function showCell(v: Cell): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6);
  if (v instanceof Uint8Array) return `(${v.length} bytes)`;
  return v;
}

const rowKey = (r: Cell[]) => r.map(norm).join('\u0001');
const showRow = (r: Cell[]) => `(${r.map(showCell).join(', ')})`;

export function compareTables(expected: Table, actual: Table, ordered: boolean): Comparison {
  const ec = expected.columns.length;
  const ac = actual.columns.length;
  if (ec !== ac) {
    return {
      ok: false,
      message: `Expected ${ec} column${ec === 1 ? '' : 's'} (${expected.columns.join(', ')}), got ${ac} (${actual.columns.join(', ') || 'none'}).`,
    };
  }
  if (expected.rows.length !== actual.rows.length) {
    return { ok: false, message: `Expected ${expected.rows.length} row${expected.rows.length === 1 ? '' : 's'}, got ${actual.rows.length}.` };
  }
  if (ordered) {
    for (let i = 0; i < expected.rows.length; i++) {
      if (rowKey(expected.rows[i]!) !== rowKey(actual.rows[i]!)) {
        const sameSet = sameRows(expected.rows, actual.rows);
        return {
          ok: false,
          row: i,
          message: sameSet
            ? `The right rows, in the wrong order. Row ${i + 1} should be ${showRow(expected.rows[i]!)}, not ${showRow(actual.rows[i]!)}.`
            : `Row ${i + 1}: expected ${showRow(expected.rows[i]!)}, got ${showRow(actual.rows[i]!)}.`,
        };
      }
    }
    return { ok: true, message: '' };
  }
  const want = countRows(expected.rows);
  for (let i = 0; i < actual.rows.length; i++) {
    const k = rowKey(actual.rows[i]!);
    const n = want.get(k) ?? 0;
    if (n === 0) {
      const missing = expected.rows.find((r) => (want.get(rowKey(r)) ?? 0) > 0);
      return {
        ok: false,
        row: i,
        message: `Row ${i + 1} ${showRow(actual.rows[i]!)} isn't in the expected result${missing ? `; for example ${showRow(missing)} is missing` : ''}.`,
      };
    }
    want.set(k, n - 1);
  }
  return { ok: true, message: '' };
}

function countRows(rows: Cell[][]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(rowKey(r), (m.get(rowKey(r)) ?? 0) + 1);
  return m;
}

function sameRows(a: Cell[][], b: Cell[][]): boolean {
  const m = countRows(a);
  for (const r of b) {
    const n = m.get(rowKey(r)) ?? 0;
    if (n === 0) return false;
    m.set(rowKey(r), n - 1);
  }
  return true;
}
