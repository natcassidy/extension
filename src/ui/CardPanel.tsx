import { useEffect, useRef } from 'preact/hooks';
import type { Card, CardType } from '../content/schema.ts';
import { KIND_OF_TYPE } from '../content/constants.ts';
import { skillInfo } from '../content/data.ts';
import { canSpeak, speak } from './fx.ts';
import { LiveJs } from './LiveJs.tsx';
import { LiveSql } from './LiveSql.tsx';
import { QuestForm, type QuestLog } from './QuestForm.tsx';
import { TypedAnswer } from './TypedAnswer.tsx';
import { CraftAnswer } from './CraftAnswer.tsx';

export interface Answer {
  /** Index into the card's original choices; -1 for typed, live and quest cards. */
  choice: number;
  correct: boolean;
  xp: number;
  /** Typed cards: what was typed, and whether it only matched without accents. */
  typed?: string;
  accentNote?: boolean;
  /** Live code cards: the solution was revealed. */
  revealed?: boolean;
}

/** What a typed, live or quest card reports when it is done. */
export interface Outcome {
  correct: boolean;
  typed?: string;
  accentNote?: boolean;
  attempts?: number;
  revealed?: boolean;
}

interface Props {
  card: Card;
  /** Display order: order[i] is the original index shown at position i. */
  order: readonly number[];
  answer: Answer | null;
  combo: number;
  onChoose: (originalIndex: number, from: HTMLElement | null) => void;
  onOutcome: (outcome: Outcome, from: HTMLElement | null) => void;
  onLog: (log: QuestLog, from: HTMLElement | null) => void;
  onNext: () => void;
  onSkip: () => void;
  /** Dealt as a rare card: a gold frame and more XP. */
  rare?: boolean;
  /** A gift-wrapped advent card. */
  gift?: boolean;
  /** Part of a boss run. */
  boss?: { name: string; index: number; total: number };
}

export const TYPE_LABEL: Record<CardType, string> = {
  multiple_choice: 'QUICK PICK',
  what_does_this_print: 'WHAT DOES THIS PRINT?',
  vocab: 'VOCAB',
  spot_the_bug: 'SPOT THE BUG',
  scenario: 'SCENARIO',
  lookalike: 'LOOKALIKES',
  listening: 'LISTENING',
  dialogue: 'MINI DIALOGUE',
  estimate: 'ESTIMATE',
  fill_in: 'FILL IT IN',
  conjugation: 'CONJUGATE',
  sql_query: 'LIVE SQL',
  js_function: 'LIVE CODE',
  research_quest: 'RESEARCH QUEST',
  craft: 'CRAFT IT',
};

export function timeLabel(seconds: number): string {
  return seconds < 60 ? `~${seconds} SEC` : `~${Math.round(seconds / 60)} MIN`;
}

export function CardPanel({ card, order, answer, combo, onChoose, onOutcome, onLog, onNext, onSkip, rare, gift, boss }: Props) {
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = answer !== null;
  const kind = KIND_OF_TYPE[card.type];
  const hideText = card.type === 'listening' && !answered;

  // After answering, move focus to NEXT so Enter (or Space) continues.
  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: true });
  }, [answered]);

  const rightAnswer =
    kind === 'choice' ? card.choices![card.answer!]! : kind === 'typed' ? (card.accept?.[0] ?? '') : '';

  return (
    <section
      class={`panel card-panel kind-${kind}${rare ? ' rare-card' : ''}${gift ? ' gift-card' : ''}${boss ? ' boss-card' : ''}`}
      aria-label={boss ? `${boss.name}, card ${boss.index} of ${boss.total}` : rare ? 'A rare card' : "Today's card"}
      data-testid="card"
      data-card-id={card.id}
      data-kind={kind}
      data-rare={rare ? 'true' : undefined}
    >
      <div class="card-bar">
        {boss && (
          <span class="boss-tag" data-testid="boss-progress">
            BOSS {boss.index}/{boss.total}
          </span>
        )}
        {rare && <span class="rare-tag">★ RARE</span>}
        {gift && <span class="rare-tag" data-testid="gift-tag">🎁 ADVENT GIFT</span>}
        {card.tags.includes('mine') && <span class="mine-tag">YOURS</span>}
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
        {card.speak && (
          <div class="speak-row">
            {canSpeak() && (
              <button type="button" class="btn speak" onClick={() => speak(card.speak!.text, card.speak!.lang)} data-testid="speak">
                ▶ HEAR IT
              </button>
            )}
            {card.type === 'listening' && (
              <span class="muted" data-testid="speak-text">
                {hideText ? (canSpeak() ? 'Listen first; the words show after you answer.' : `“${card.speak.text}”`) : `“${card.speak.text}”`}
              </span>
            )}
          </div>
        )}

        {kind === 'choice' && (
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
                    <span>{card.choices![original]}</span>
                    {answered && isAnswer && <span class="sr-only"> (correct answer)</span>}
                    {answered && isChosen && !isAnswer && <span class="sr-only"> (your answer)</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {kind === 'typed' && <TypedAnswer key={card.id} card={card} answer={answer} onOutcome={onOutcome} />}
        {kind === 'sql' && <LiveSql key={card.id} card={card} answered={answered} onOutcome={onOutcome} />}
        {kind === 'js' && <LiveJs key={card.id} card={card} answered={answered} onOutcome={onOutcome} />}
        {kind === 'quest' && <QuestForm key={card.id} card={card} answered={answered} onLog={onLog} />}
        {kind === 'craft' && <CraftAnswer key={card.id} card={card} answered={answered} onOutcome={onOutcome} />}

        <div class="feedback" aria-live="polite" data-testid="feedback">
          {answer && (
            <>
              <span class="toast" data-testid="toast">
                {toast(card, answer, rightAnswer)}
              </span>
              <p class="explain">{card.explanation}</p>
              {kind !== 'quest' && card.source.url && (
                <a class="source" href={card.source.url} target="_blank" rel="noopener noreferrer">
                  Source: {card.source.title}
                </a>
              )}
              {kind !== 'quest' && !card.source.url && <span class="source">Source: {card.source.title}</span>}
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
              {boss ? 'PASS ON THIS ONE' : kind === 'choice' || kind === 'typed' || kind === 'craft' ? 'SKIP' : 'NOT NOW'}
            </button>
          )}
          <span class="hint" aria-hidden="true">
            {answered ? 'ENTER for the next one' : hintFor(kind, order.length)}
          </span>
        </div>
      </div>
    </section>
  );
}

function hintFor(kind: string, n: number): string {
  switch (kind) {
    case 'choice':
      return `press 1–${n} to answer · ESC to skip`;
    case 'typed':
      return 'type, then ENTER · ESC to skip';
    case 'quest':
      return 'fill in, then LOG IT';
    case 'craft':
      return 'press numbers to pick · ENTER to build';
    default:
      return 'CTRL+ENTER to run';
  }
}

function toast(card: Card, answer: Answer, right: string): string {
  const food = skillInfo[card.skill].foodLabel.toUpperCase();
  const kind = KIND_OF_TYPE[card.type];
  if (kind === 'quest') return `+${answer.xp} XP · ${food} INTO THE PANTRY · LOGGED`;
  if (answer.correct) {
    if (kind === 'craft') return `+${answer.xp} XP · BUILT IT · ${food} INTO THE PANTRY`;
    const accent = answer.accentNote ? ` · WATCH THE ACCENTS: ${right}` : '';
    return `+${answer.xp} XP · ${food} INTO THE PANTRY${accent}`;
  }
  if (kind === 'sql' || kind === 'js') return `SOLUTION SHOWN · +${answer.xp} XP FOR TRYING`;
  if (kind === 'craft') return `THE GREEN TILES BUILD IT · +${answer.xp} XP FOR TRYING`;
  return `IT'S “${right}” · +${answer.xp} XP FOR TRYING`;
}
