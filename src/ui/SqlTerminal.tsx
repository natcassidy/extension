// The SQL terminal: a sqlite3-style prompt on the card's dataset. Run any
// query you like; each one is checked against the mission, and the first one
// that returns the mission's result feeds Pip. Every query runs on a fresh
// copy of the data, so nothing you do can break it.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import { DATASETS } from '../content/datasets.ts';
import { boxTable, complete, HELP, parseDot } from '../engine/terminal.ts';
import type { Outcome } from './CardPanel.tsx';

interface Props {
  card: Card;
  answered: boolean;
  onOutcome: (outcome: Outcome, from: HTMLElement | null) => void;
}

type Line = { kind: 'cmd' | 'out' | 'error' | 'ok' | 'miss' | 'note'; text: string };

const runner = () => import('../runners/sql.ts');

/** Commands typed in any terminal this tab, newest last, for ↑ and ↓. */
const history: string[] = [];

export function SqlTerminal({ card, answered, onOutcome }: Props) {
  const sql = card.sql!;
  const ds = DATASETS[sql.dataset];
  const tables = Object.keys(ds.tables);
  const names = [...tables, ...new Set(Object.values(ds.tables).flat() as string[])];
  const [lines, setLines] = useState<Line[]>(() => [
    { kind: 'note', text: `${sql.dataset}.db · ${tables.length} tables · every query runs on a fresh copy · .help for commands` },
    { kind: 'out', text: tables.join('  ') },
  ]);
  const [input, setInput] = useState(sql.starter.trimEnd());
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const histPos = useRef(history.length);
  const box = useRef<HTMLTextAreaElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const locked = answered || revealed;

  useEffect(() => {
    void runner().then((m) => m.warmSql());
  }, []);
  useEffect(() => {
    // Only take focus when the page already has it (never on a fresh tab).
    if (document.hasFocus() && !locked) box.current?.focus({ preventScroll: true });
  }, [locked]);
  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
  }, [lines]);

  const print = (...more: Line[]) => setLines((l) => [...l, ...more]);

  const run = async (raw: string) => {
    const text = raw.trim();
    if (busy || text === '') return;
    history.push(text);
    histPos.current = history.length;
    setInput('');
    const echo: Line = { kind: 'cmd', text };
    const dot = parseDot(text);
    if (dot) {
      if (dot.cmd === 'clear') return setLines([]);
      if (dot.cmd === 'help') return print(echo, { kind: 'out', text: HELP });
      if (dot.cmd === 'mission') return print(echo, { kind: 'note', text: card.prompt });
      if (dot.cmd === 'tables') return print(echo, { kind: 'out', text: tables.join('  ') });
      if (dot.cmd === 'unknown') return print(echo, { kind: 'error', text: `Unknown command .${dot.name}. Try .help` });
    }
    setBusy(true);
    try {
      const m = await runner();
      if (dot?.cmd === 'schema') {
        const like = dot.table ? `AND name LIKE '${dot.table.replace(/'/g, "''")}'` : '';
        const t = await m.runSql(sql.dataset, `SELECT sql FROM sqlite_master WHERE type = 'table' ${like} ORDER BY name`);
        const text = t.rows.map((r) => `${String(r[0])};`).join('\n');
        print(echo, text ? { kind: 'out', text } : { kind: 'error', text: `No table matches "${dot.table}".` });
        return;
      }
      if (dot?.cmd === 'expected') {
        const t = await m.runSql(sql.dataset, sql.solution);
        print(echo, { kind: 'note', text: 'The mission wants this result:' }, { kind: 'out', text: boxTable(t) });
        return;
      }
      const check = await m.checkSql(sql.dataset, text, sql.solution, sql.ordered);
      const n = attempts + 1;
      setAttempts(n);
      const out: Line[] = [echo];
      if (check.error) out.push({ kind: 'error', text: `Error: ${check.error}` });
      else if (check.actual) out.push({ kind: 'out', text: boxTable(check.actual) });
      if (check.comparison.ok) {
        out.push({ kind: 'ok', text: `✓ That's the mission result. (${check.ms} ms)` });
        print(...out);
        if (!locked) onOutcome({ correct: true, attempts: n }, screen.current);
      } else {
        if (!check.error) out.push({ kind: 'miss', text: `✗ Not the mission result yet. ${check.comparison.message}` });
        print(...out);
      }
    } catch (err) {
      print(echo, { kind: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const reveal = (e: Event) => {
    if (locked) return;
    setRevealed(true);
    print({ kind: 'note', text: 'One way to do it:' }, { kind: 'cmd', text: sql.solution });
    onOutcome({ correct: false, attempts, revealed: true }, e.currentTarget as HTMLElement);
  };

  const onKey = (e: KeyboardEvent) => {
    const t = e.currentTarget as HTMLTextAreaElement;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void run(input);
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const c = complete(input, t.selectionStart, names);
      if (c.options.length > 0) print({ kind: 'note', text: c.options.join('  ') });
      if (c.value !== input) {
        setInput(c.value);
        requestAnimationFrame(() => t.setSelectionRange(c.caret, c.caret));
      }
    } else if (e.key === 'ArrowUp' && !input.slice(0, t.selectionStart).includes('\n') && history.length > 0) {
      e.preventDefault();
      histPos.current = Math.max(0, histPos.current - 1);
      setInput(history[histPos.current] ?? '');
    } else if (e.key === 'ArrowDown' && !input.slice(t.selectionEnd).includes('\n') && histPos.current < history.length) {
      e.preventDefault();
      histPos.current += 1;
      setInput(history[histPos.current] ?? '');
    } else if (e.key === 'Escape') {
      t.blur(); // leaves the terminal so Escape can skip
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  const rows = Math.min(8, input.split('\n').length);
  return (
    <div class="live terminal-wrap" data-testid="live-sql">
      <div class="terminal" ref={screen} onClick={() => !locked && window.getSelection()?.isCollapsed && box.current?.focus()} data-testid="terminal">
        {lines.map((l, i) => (
          <pre key={i} class={`t-${l.kind}`}>
            {l.kind === 'cmd' ? <span class="t-prompt">sqlite&gt; </span> : null}
            {l.text}
          </pre>
        ))}
        {!locked && (
          <div class="t-input-row">
            <span class="t-prompt" aria-hidden="true">
              {busy ? '...> ' : 'sqlite> '}
            </span>
            <label class="sr-only" for={`sql-${card.id}`}>
              SQL query
            </label>
            <textarea
              ref={box}
              id={`sql-${card.id}`}
              class="t-input"
              rows={rows}
              spellcheck={false}
              autocomplete="off"
              autocapitalize="off"
              data-testid="editor"
              value={input}
              onInput={(e) => setInput((e.target as HTMLTextAreaElement).value)}
              onKeyDown={onKey}
            />
          </div>
        )}
      </div>
      {!locked && (
        <div class="live-actions">
          <button type="button" class="btn go" onClick={() => void run(input)} disabled={busy || input.trim() === ''} data-testid="run">
            {busy ? 'RUNNING…' : 'RUN ⏎'}
          </button>
          {attempts > 0 && (
            <button type="button" class="btn" onClick={reveal} data-testid="reveal">
              SHOW SOLUTION
            </button>
          )}
          <span class="muted">{sql.ordered ? 'Row order matters here.' : 'Any row order is fine.'}</span>
        </div>
      )}
      <p class="sr-only" aria-live="polite" data-testid="check-message">
        {[...lines].reverse().find((l) => l.kind === 'ok' || l.kind === 'miss' || l.kind === 'error')?.text ?? ''}
      </p>
      {revealed && <p class="muted">It's due again next session.</p>}
    </div>
  );
}
