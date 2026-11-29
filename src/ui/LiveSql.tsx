import { useEffect, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import { DATASETS } from '../content/datasets.ts';
import type { SqlCheck } from '../runners/sqlCore.ts';
import type { Outcome } from './CardPanel.tsx';
import { CodeEditor } from './CodeEditor.tsx';
import { ResultTable } from './ResultTable.tsx';

interface Props {
  card: Card;
  answered: boolean;
  onOutcome: (outcome: Outcome, from: HTMLElement | null) => void;
}

const runner = () => import('../runners/sql.ts');

/** A live SQL challenge: write a query, run it against the dataset, compare with the expected result. */
export function LiveSql({ card, answered, onOutcome }: Props) {
  const sql = card.sql!;
  const [query, setQuery] = useState(sql.starter);
  const [check, setCheck] = useState<SqlCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const ds = DATASETS[sql.dataset];

  useEffect(() => {
    void runner().then((m) => m.warmSql());
  }, []);

  const run = async (e?: Event) => {
    if (busy || answered || query.trim() === '') return;
    const from = (e?.currentTarget as HTMLElement) ?? null;
    setBusy(true);
    setError(null);
    try {
      const m = await runner();
      const result = await m.checkSql(sql.dataset, query, sql.solution, sql.ordered);
      const n = attempts + 1;
      setAttempts(n);
      setCheck(result);
      if (result.comparison.ok) onOutcome({ correct: true, attempts: n }, from);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const reveal = (e: Event) => {
    if (answered) return;
    setRevealed(true);
    setQuery(sql.solution);
    onOutcome({ correct: false, attempts, revealed: true }, e.currentTarget as HTMLElement);
  };

  const ok = check?.comparison.ok ?? false;
  return (
    <div class="live" data-testid="live-sql">
      <details class="schema" open>
        <summary>
          Dataset: {ds.label} · {Object.keys(ds.tables).length} tables
        </summary>
        <ul>
          {Object.entries(ds.tables).map(([t, cols]) => (
            <li key={t}>
              <b>{t}</b>({cols.join(', ')})
            </li>
          ))}
        </ul>
      </details>
      <CodeEditor
        id={`sql-${card.id}`}
        label="Your SQL query"
        language="sql"
        value={query}
        readOnly={answered}
        onInput={setQuery}
        onRun={() => void run()}
      />
      {!answered && (
        <div class="live-actions">
          <button type="button" class="btn go" onClick={(e) => void run(e)} disabled={busy || query.trim() === ''} data-testid="run">
            {busy ? 'RUNNING…' : 'RUN & CHECK'}
          </button>
          {attempts > 0 && (
            <button type="button" class="btn" onClick={reveal} data-testid="reveal">
              SHOW SOLUTION
            </button>
          )}
          <span class="muted">{sql.ordered ? 'Row order matters here.' : 'Any row order is fine.'}</span>
        </div>
      )}
      <div class="live-out" aria-live="polite" data-testid="live-out">
        {error && <p class="run-error">{error}</p>}
        {check && (
          <>
            <p class={ok ? 'run-ok' : 'run-error'} data-testid="check-message">
              {ok ? `Matches the expected result (${check.ms} ms).` : check.comparison.message}
            </p>
            {check.actual && check.actual.columns.length > 0 && (
              <ResultTable table={check.actual} caption="Your result" mark={ok ? undefined : check.comparison.row} />
            )}
            {!ok && !revealed && <ResultTable table={check.expected} caption="Expected" />}
          </>
        )}
        {revealed && <p class="muted">The solution is in the editor. It's due again next session.</p>}
      </div>
    </div>
  );
}
