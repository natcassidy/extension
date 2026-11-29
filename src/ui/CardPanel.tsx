import { useEffect, useRef } from 'preact/hooks';
import type { Card, CardType } from '../content/schema.ts';
import { skillInfo } from '../content/data.ts';
import { canSpeak, speak } from './fx.ts';

export interface Answer {
  /** Index into the card's original choices. */
  choice: number;
  correct: boolean;
  xp: number;
}

interface Props {
  card: Card;
  /** Display order: order[i] is the original index shown at position i. */
  order: readonly number[];
  answer: Answer | null;
  combo: number;
  onChoose: (originalIndex: number, from: HTMLElement | null) => void;
  onNext: () => void;
  onSkip: () => void;
}

const TYPE_LABEL: Record<CardType, string> = {
  multiple_choice: 'QUICK PICK',
  what_does_this_print: 'WHAT DOES THIS PRINT?',
  vocab: 'VOCAB',
};

function timeLabel(seconds: number): string {
  return seconds < 60 ? `~${seconds} SEC` : `~${Math.round(seconds / 60)} MIN`;
}

export function CardPanel({ card, order, answer, combo, onChoose, onNext, onSkip }: Props) {
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = answer !== null;

  // After answering, move focus to NEXT so Enter (or Space) continues.
  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: true });
  }, [answered]);

  return (
    <section class="panel card-panel" aria-label="Today's card" data-testid="card" data-card-id={card.id}>
      <div class="card-bar">
        <span>{skillInfo[card.skill].label.toUpperCase()}</span>
        <span class="type">{TYPE_LABEL[card.type]}</span>
        <span class="time">{timeLabel(card.seconds)}</span>
        {combo >= 2 && <span class="combo">COMBO x{combo}</span>}
      </div>

      <div class="card-body">
        <h2 class="prompt">{card.prompt}</h2>
        {card.code && (
          <pre class="code" aria-label={`${card.code.language} code`}>
            <code>{card.code.text}</code>
          </pre>
        )}
        {card.speak && canSpeak() && (
          <button type="button" class="btn speak" onClick={() => speak(card.speak!.text, card.speak!.lang)}>
            ▶ HEAR IT
          </button>
        )}

        <ol class="choices" aria-label="Answers">
          {order.map((original, pos) => {
            const isAnswer = original === card.answer;
            const isChosen = answer?.choice === original;
            let state = '';
            if (answered) state = isAnswer ? 'correct' : isChosen ? 'wrong' : 'dim';
            return (
              <li key={`${card.id}-${original}`}>
                <button
                  type="button"
                  class={`choice ${state}`}
                  aria-disabled={answered}
                  data-testid={`choice-${pos + 1}`}
                  data-correct={answered && isAnswer ? 'true' : undefined}
                  onClick={(e) => !answered && onChoose(original, e.currentTarget)}
                >
                  <span class="key" aria-hidden="true">
                    {pos + 1}
                  </span>
                  <span>{card.choices[original]}</span>
                  {answered && isAnswer && <span class="sr-only"> (correct answer)</span>}
                  {answered && isChosen && !isAnswer && <span class="sr-only"> (your answer)</span>}
                </button>
              </li>
            );
          })}
        </ol>

        <div class="feedback" aria-live="polite" data-testid="feedback">
          {answer && (
            <>
              <span class="toast" data-testid="toast">
                {answer.correct
                  ? `+${answer.xp} XP · ${skillInfo[card.skill].foodLabel.toUpperCase()} INTO THE PANTRY`
                  : `IT'S “${card.choices[card.answer]}” · +${answer.xp} XP FOR TRYING`}
              </span>
              <p class="explain">{card.explanation}</p>
              <a class="source" href={card.source.url} target="_blank" rel="noopener noreferrer">
                Source: {card.source.title}
              </a>
            </>
          )}
        </div>

        <div class="card-actions">
          {answered ? (
            <button type="button" ref={nextRef} class="btn go" onClick={onNext} data-testid="next">
              NEXT ▸
            </button>
          ) : (
            <button type="button" class="btn" onClick={onSkip} data-testid="skip">
              SKIP
            </button>
          )}
          <span class="hint" aria-hidden="true">
            {answered ? 'ENTER for the next one' : `press 1–${order.length} to answer · ESC to skip`}
          </span>
        </div>
      </div>
    </section>
  );
}
