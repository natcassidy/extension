// The SQL terminal's pure parts: result tables in the style of the sqlite3
// shell's `.mode table` (plain ASCII, so every pixel font has the glyphs),
// tab completion, and dot-command parsing.
import { showCell, type Table } from '../runners/compare.ts';

/** Longest cell shown before it is cut with an ellipsis. */
const MAX_CELL = 28;
/** Rows printed before "… n more rows". */
export const MAX_ROWS = 15;

function cell(v: Table['rows'][number][number]): string {
  const s = showCell(v).replace(/\s+/g, ' ');
  return s.length > MAX_CELL ? `${s.slice(0, MAX_CELL - 1)}…` : s;
}

/** A result as an ASCII table, like sqlite3's `.mode table`. Numbers are right-aligned. */
export function boxTable(t: Table, maxRows = MAX_ROWS): string {
  if (t.columns.length === 0) return '(no result set)';
  const shown = t.rows.slice(0, maxRows);
  const text = shown.map((r) => r.map(cell));
  const widths = t.columns.map((c, i) => Math.max(c.length, ...text.map((r) => r[i]!.length)));
  const numeric = t.columns.map((_, i) => shown.length > 0 && shown.every((r) => typeof r[i] === 'number' || r[i] === null));
  const rule = '+' + widths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
  const row = (cells: string[], header = false) =>
    '|' + cells.map((c, i) => ' ' + (numeric[i] && !header ? c.padStart(widths[i]!) : c.padEnd(widths[i]!)) + ' ').join('|') + '|';
  const out = [rule, row(t.columns, true), rule, ...text.map((r) => row(r)), rule];
  const more = t.rows.length - shown.length;
  out.push(more > 0 ? `… ${more} more row${more === 1 ? '' : 's'} (${t.rows.length} in all)` : `${t.rows.length} row${t.rows.length === 1 ? '' : 's'}`);
  return out.join('\n');
}

export type DotCommand =
  | { cmd: 'tables' }
  | { cmd: 'schema'; table: string | null }
  | { cmd: 'help' }
  | { cmd: 'clear' }
  | { cmd: 'expected' }
  | { cmd: 'mission' }
  | { cmd: 'unknown'; name: string };

/** Parses a line starting with a dot. Null when it isn't a dot command. */
export function parseDot(input: string): DotCommand | null {
  const m = /^\s*\.(\w+)\s*(\S*)\s*;?\s*$/.exec(input);
  if (!m) return null;
  const [, name, arg] = m as unknown as [string, string, string];
  switch (name.toLowerCase()) {
    case 'tables':
      return { cmd: 'tables' };
    case 'schema':
      return { cmd: 'schema', table: arg ? arg.replace(/;$/, '') : null };
    case 'help':
      return { cmd: 'help' };
    case 'clear':
      return { cmd: 'clear' };
    case 'expected':
      return { cmd: 'expected' };
    case 'mission':
      return { cmd: 'mission' };
    default:
      return { cmd: 'unknown', name };
  }
}

export const HELP = [
  '.tables           list the tables',
  '.schema [TABLE]   show CREATE statements',
  '.expected         show the result the mission wants',
  '.mission          show the mission again',
  '.clear            clear the screen',
  'ENTER runs · SHIFT+ENTER new line · ↑ ↓ history · TAB completes',
].join('\n');

const KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET', 'JOIN', 'LEFT JOIN', 'INNER JOIN',
  'ON', 'USING', 'AS', 'DISTINCT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'NULLIF', 'CASE', 'WHEN', 'THEN',
  'ELSE', 'END', 'WITH', 'RECURSIVE', 'UNION', 'UNION ALL', 'EXCEPT', 'INTERSECT', 'EXISTS', 'NOT', 'IN', 'BETWEEN',
  'LIKE', 'IS NULL', 'IS NOT NULL', 'OVER', 'PARTITION BY', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD',
  'ROUND', 'CAST', 'STRFTIME', 'DATE', 'JULIANDAY', 'SUBSTR', 'LENGTH', 'LOWER', 'UPPER', 'DESC', 'ASC',
];

export interface Completion {
  /** The input with the word before the caret completed (unchanged when nothing matched or it was ambiguous). */
  value: string;
  caret: number;
  /** All matches when more than one fits. */
  options: string[];
}

/**
 * Completes the word before the caret from table names, column names and SQL
 * keywords. One match completes it; several extend it to their common prefix
 * and list them, like a shell.
 */
export function complete(value: string, caret: number, names: readonly string[]): Completion {
  const before = value.slice(0, caret);
  const m = /[A-Za-z_][\w.]*$/.exec(before);
  if (!m) return { value, caret, options: [] };
  const word = m[0];
  const dot = word.lastIndexOf('.');
  const stem = dot >= 0 ? word.slice(dot + 1) : word;
  const lowerCase = stem === stem.toLowerCase();
  const pool = [...new Set([...names, ...(dot >= 0 ? [] : KEYWORDS.map((k) => (lowerCase ? k.toLowerCase() : k)))])];
  const hits = pool.filter((n) => n.toLowerCase().startsWith(stem.toLowerCase()) && n.length > stem.length).sort();
  if (hits.length === 0) return { value, caret, options: [] };
  const common = hits.reduce((a, b) => {
    let i = 0;
    while (i < a.length && i < b.length && a[i]!.toLowerCase() === b[i]!.toLowerCase()) i++;
    return a.slice(0, i);
  });
  const fill = hits.length === 1 ? hits[0]! + ' ' : common;
  if (fill.length <= stem.length) return { value, caret, options: hits };
  const start = caret - stem.length;
  const next = value.slice(0, start) + fill + value.slice(caret);
  return { value: next, caret: start + fill.length, options: hits.length === 1 ? [] : hits };
}
