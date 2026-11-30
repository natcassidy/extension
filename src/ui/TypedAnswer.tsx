import { useEffect, useRef, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import { checkTyped } from '../engine/typed.ts';
import type { Answer, Outcome } from './CardPanel.tsx';

interface Props {
  card: Card;
  answer: Answer | null;
  onOutcome: (outcome: Outcome, from: HTMLElement | null) => void;
}

const PLACEHOLDER: Partial<Record<Card['type'], string>> = {
  what_does_this_print: 'type the output exactly',
  estimate: 'type a number',
  name_it: 'type the name',
  listening: 'type what you hear',
  vocab: 'type it in French',
};

/** A short typed answer: Enter checks it. */
export function TypedAnswer({ card, answer, onOutcome }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const answered = answer !== null;

  // Focus the box once the page has focus already (never steal it on a fresh tab).
  useEffect(() => {
    if (document.hasFocus() && document.activeElement !== document.getElementById('q')) {
      input.current?.focus({ preventScroll: true });
    }
  }, []);

  const submit = () => {
    if (answered || text.trim() === '') return;
    const r = checkTyped(text, card.accept ?? [], {
      tolerance: card.tolerance,
      typos: card.type === 'name_it',
      loosePunctuation: card.type === 'listening' || card.type === 'vocab',
    });
    onOutcome({ correct: r.correct, typed: text, accentNote: r.correct && !r.exact }, input.current);
  };

  const state = answered ? (answer.correct ? 'correct' : 'wrong') : '';
  return (
    <form
      class="typed"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label class="sr-only" for={`typed-${card.id}`}>
        Your answer
      </label>
      <input
        ref={input}
        id={`typed-${card.id}`}
        class={`typed-input ${state}`}
        type="text"
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        lang={card.skill === 'french' ? 'fr' : 'en'}
        placeholder={PLACEHOLDER[card.type] ?? 'type your answer'}
        value={text}
        readOnly={answered}
        data-testid="typed-input"
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') (e.target as HTMLInputElement).blur();
        }}
      />
      {!answered && (
        <button type="submit" class="btn go" data-testid="typed-check" disabled={text.trim() === ''}>
          CHECK
        </button>
      )}
    </form>
  );
}
