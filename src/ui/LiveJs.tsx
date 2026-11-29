import { useEffect, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import type { JsRun } from '../runners/js.ts';
import type { Outcome } from './CardPanel.tsx';
import { CodeEditor } from './CodeEditor.tsx';

interface Props {
  card: Card;
  answered: boolean;
  onOutcome: (outcome: Outcome, from: HTMLElement | null) => void;
}

const runner = () => import('../runners/js.ts');

function show(v: unknown): string {
  if (v && typeof v === 'object' && '$undefined' in v) return 'undefined';
  try {
    return JSON.stringify(v) ?? String(v);
  } catch {
    return String(v);
  }
}

/** A live JavaScript challenge: write the function, run the visible tests. */
export function LiveJs({ card, answered, onOutcome }: Props) {
  const js = card.js!;
  const [code, setCode] = useState(js.starter);
  const [run, setRun] = useState<JsRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    void runner().then((m) => m.warmJs());
  }, []);

  const go = async (e?: Event) => {
    if (busy || answered) return;
    const from = (e?.currentTarget as HTMLElement) ?? null;
    setBusy(true);
    try {
      const m = await runner();
      const result = await m.runJs(code, js.name, js.tests);
      const n = attempts + 1;
      setAttempts(n);
      setRun(result);
      if (result.ok && result.results?.every((r) => r.pass)) onOutcome({ correct: true, attempts: n }, from);
    } catch (err) {
      setRun({ ok: false, error: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const reveal = (e: Event) => {
    if (answered) return;
    setRevealed(true);
    setCode(js.solution);
    onOutcome({ correct: false, attempts, revealed: true }, e.currentTarget as HTMLElement);
  };

  const passed = run?.results?.filter((r) => r.pass).length ?? 0;
  return (
    <div class="live" data-testid="live-js">
      <CodeEditor id={`js-${card.id}`} label="Your function" language="javascript" value={code} readOnly={answered} onInput={setCode} onRun={() => void go()} />
      {!answered && (
        <div class="live-actions">
          <button type="button" class="btn go" onClick={(e) => void go(e)} disabled={busy} data-testid="run">
            {busy ? 'RUNNING…' : 'RUN TESTS'}
          </button>
          {attempts > 0 && (
            <button type="button" class="btn" onClick={reveal} data-testid="reveal">
              SHOW SOLUTION
            </button>
          )}
          <span class="muted">Runs offline in a sandbox, 2-second limit.</span>
        </div>
      )}
      <div class="live-out" aria-live="polite" data-testid="live-out">
        {run && !run.ok && <p class="run-error">{run.error}</p>}
        {run?.ok && (
          <p class={passed === js.tests.length ? 'run-ok' : 'run-error'} data-testid="check-message">
            {passed} of {js.tests.length} tests pass.
          </p>
        )}
        <table class="result tests">
          <caption>Tests</caption>
          <thead>
            <tr>
              <th scope="col">Call</th>
              <th scope="col">Expected</th>
              <th scope="col">Got</th>
            </tr>
          </thead>
          <tbody>
            {js.tests.map((t, i) => {
              const r = run?.results?.[i];
              return (
                <tr key={i} class={r ? (r.pass ? 'pass' : 'fail') : ''}>
                  <td>
                    {js.name}({t.args.map(show).join(', ')})
                  </td>
                  <td>{show(t.expected)}</td>
                  <td>{r ? (r.error ? r.error : show(r.actual)) : '…'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {revealed && <p class="muted">The solution is in the editor. It's due again next session.</p>}
      </div>
    </div>
  );
}
