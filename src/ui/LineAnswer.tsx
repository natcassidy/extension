// Click the line: the card's code, one button per line. Pick the faulty one
// with a click or its number (two digits in a row for line 10 and up).
import { useEffect, useRef } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import type { Answer, Outcome } from './CardPanel.tsx';

interface Props {
  card: Card;
  answer: Answer | null;
  onOutcome: (o: Outcome, from: HTMLElement | null) => void;
}

/** How long to wait for a second digit when the code has 10 lines or more. */
const SECOND_DIGIT_MS = 600;

export function LineAnswer({ card, answer, onOutcome }: Props) {
  const lines = card.code!.text.split('\n');
  const right = new Set(card.lines ?? []);
  const answered = answer !== null;
  const list = useRef<HTMLOListElement>(null);

  const pick = (n: number) => {
    if (answered || n < 1 || n > lines.length) return;
    const from = list.current?.querySelector<HTMLElement>(`[data-line="${n}"]`) ?? null;
    onOutcome({ correct: right.has(n), choice: n }, from);
  };

  const keys = useRef(pick);
  keys.current = pick;
  useEffect(() => {
    if (answered) return;
    let pending: number | null = null;
    let timer = 0;
    const flush = () => {
      if (pending !== null) keys.current(pending);
      pending = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (!/^\d$/.test(e.key)) return;
      e.preventDefault();
      const d = Number(e.key);
      clearTimeout(timer);
      if (pending !== null) {
        const n = pending * 10 + d;
        pending = null;
        keys.current(n);
        return;
      }
      // Up to 9 lines, or a digit that can't start a two-digit line: pick now.
      if (lines.length < 10 || d * 10 > lines.length || d === 0) {
        if (d > 0) keys.current(d);
        return;
      }
      pending = d;
      timer = window.setTimeout(flush, SECOND_DIGIT_MS);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
    };
  }, [answered, lines.length]);

  const width = String(lines.length).length;
  return (
    <ol class="code code-lines" ref={list} aria-label={`${card.code!.language} code: pick the faulty line`}>
      {lines.map((text, i) => {
        const n = i + 1;
        let state = '';
        if (answered) state = right.has(n) ? 'correct' : answer.choice === n ? 'wrong' : 'dim';
        return (
          <li key={n}>
            <button
              type="button"
              class={`code-line ${state}`}
              data-line={n}
              data-testid={`line-${n}`}
              aria-disabled={answered}
              onClick={() => pick(n)}
            >
              <span class="ln" aria-hidden="true">
                {String(n).padStart(width, ' ')}
              </span>
              <code>{text === '' ? ' ' : text}</code>
              {answered && right.has(n) && <span class="sr-only"> (the faulty line)</span>}
              {answered && answer.choice === n && !right.has(n) && <span class="sr-only"> (your pick)</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
