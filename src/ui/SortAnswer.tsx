// Sort it and lightning rounds: one item at a time, one keypress (or click)
// per item to drop it in a bucket. Each drop is marked right or wrong at
// once; the card counts as right with every item sorted, or all but one when
// there are six or more.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import type { Outcome } from './CardPanel.tsx';

interface Props {
  card: Card;
  answered: boolean;
  onOutcome: (o: Outcome, from: HTMLElement | null) => void;
}

/** Mistakes allowed for a card with this many items. */
export function sortSlack(items: number): number {
  return items >= 6 ? 1 : 0;
}

export function SortAnswer({ card, answered, onOutcome }: Props) {
  const { buckets, items } = card.sort!;
  const [picks, setPicks] = useState<number[]>([]);
  const bucketRow = useRef<HTMLDivElement>(null);
  const done = picks.length >= items.length;
  const current = items[picks.length];

  const drop = (b: number) => {
    if (answered || done || b < 0 || b >= buckets.length) return;
    const next = [...picks, b];
    setPicks(next);
    if (next.length === items.length) {
      const wrong = next.filter((p, i) => p !== items[i]!.bucket).length;
      const from = bucketRow.current?.querySelector<HTMLElement>(`[data-bucket="${b}"]`) ?? null;
      onOutcome({ correct: wrong <= sortSlack(items.length), sorted: next.length - wrong }, from);
    }
  };

  const keys = useRef(drop);
  keys.current = drop;
  useEffect(() => {
    if (answered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      let b = -1;
      if (/^[1-4]$/.test(e.key)) b = Number(e.key) - 1;
      else if (buckets.length === 2 && e.key === 'ArrowLeft') b = 0;
      else if (buckets.length === 2 && e.key === 'ArrowRight') b = 1;
      if (b < 0) return;
      e.preventDefault();
      keys.current(b);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [answered, buckets.length]);

  const showAll = answered || done;
  return (
    <div class="sort">
      {!showAll && current && (
        <p class="sort-current" aria-live="polite" data-testid="sort-item">
          <span class="sort-count">
            {picks.length + 1}/{items.length}
          </span>{' '}
          {current.text}
        </p>
      )}
      {!showAll && (
        <div class="sort-buckets" ref={bucketRow} role="group" aria-label="Buckets">
          {buckets.map((name, b) => (
            <button key={name} type="button" class="tile" data-bucket={b} data-testid={`bucket-${b + 1}`} onClick={() => drop(b)}>
              <span class="key" aria-hidden="true">
                {buckets.length === 2 ? (b === 0 ? '1 ◂' : '2 ▸') : b + 1}
              </span>
              {name}
            </button>
          ))}
        </div>
      )}
      <ol class="sort-log" aria-label="Sorted so far">
        {items.map((item, i) => {
          const p = picks[i];
          if (p === undefined && !showAll) return null;
          const ok = p === item.bucket;
          return (
            <li key={item.text} class={p === undefined ? 'missed' : ok ? 'correct' : 'wrong'}>
              <span class="mark" aria-hidden="true">
                {p === undefined ? '·' : ok ? '✓' : '✗'}
              </span>
              <span class="sort-text">{item.text}</span>
              <span class="sort-bucket">
                {buckets[item.bucket]}
                {p !== undefined && !ok && <span class="sort-was"> (you: {buckets[p]})</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
