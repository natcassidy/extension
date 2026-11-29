import type { Table } from '../runners/compare.ts';
import { showCell } from '../runners/compare.ts';

const MAX_ROWS = 50;

/** A query result as a small table. Highlights one row when told to. */
export function ResultTable({ table, caption, mark }: { table: Table; caption: string; mark?: number }) {
  const rows = table.rows.slice(0, MAX_ROWS);
  return (
    <div class="result-wrap">
      <table class="result">
        <caption>
          {caption} · {table.rows.length} row{table.rows.length === 1 ? '' : 's'}
        </caption>
        <thead>
          <tr>
            {table.columns.map((c, i) => (
              <th key={i} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} class={i === mark ? 'mark' : ''}>
              {r.map((v, j) => (
                <td key={j} class={v === null ? 'null' : typeof v === 'number' ? 'num' : ''}>
                  {showCell(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.rows.length > MAX_ROWS && <p class="muted">…and {table.rows.length - MAX_ROWS} more rows.</p>}
    </div>
  );
}
