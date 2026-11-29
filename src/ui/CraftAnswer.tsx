// Craft an architecture: pick the service tiles that build the pattern, then
// check. Right only when the picked set is exactly the pattern's tiles.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import type { Outcome } from './CardPanel.tsx';

interface Props {
  card: Card;
  answered: boolean;
  onOutcome: (o: Outcome, from: HTMLElement | null) => void;
}

export function CraftAnswer({ card, answered, onOutcome }: Props) {
  const { tiles, answer } = card.craft!;
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const checkRef = useRef<HTMLButtonElement>(null);
  const right = new Set(answer);

  const toggle = (i: number) => {
    if (answered) return;
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  };
  const check = () => {
    if (answered || picked.size === 0) return;
    const correct = picked.size === right.size && [...picked].every((i) => right.has(i));
    onOutcome({ correct }, checkRef.current);
  };

  const keys = useRef({ toggle, check });
  keys.current = { toggle, check };
  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= tiles.length) {
        e.preventDefault();
        keys.current.toggle(n - 1);
      } else if (e.key === 'Enter' && el?.tagName !== 'BUTTON') {
        e.preventDefault();
        keys.current.check();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [answered, tiles.length]);

  return (
    <div class="craft">
      <p class="muted">Pick the {answer.length} pieces that build it.</p>
      <ul class="craft-tiles" aria-label="Service tiles">
        {tiles.map((t, i) => {
          const on = picked.has(i);
          let state = on ? 'on' : '';
          if (answered) state = right.has(i) ? (on ? 'correct' : 'missed') : on ? 'wrong' : 'dim';
          return (
            <li key={t}>
              <button type="button" class={`tile ${state}`} aria-pressed={on} aria-disabled={answered} data-testid={`tile-${i + 1}`} onClick={() => toggle(i)}>
                <span class="key" aria-hidden="true">
                  {i + 1}
                </span>
                {t}
                {answered && right.has(i) && <span class="sr-only"> (part of the pattern)</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {!answered && (
        <button type="button" ref={checkRef} class="btn go" disabled={picked.size === 0} onClick={check} data-testid="craft-check">
          BUILD IT ▸
        </button>
      )}
    </div>
  );
}
