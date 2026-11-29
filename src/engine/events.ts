// Every action is an event. XP, reps and (later) Pip's state are computed from
// the event log, so rules can change and everything can be recomputed safely.
import type { Skill } from '../content/schema.ts';

interface EventBase {
  /** Assigned by IndexedDB on insert. */
  id?: number;
  /** Schema version of this event, for future migrations. */
  v: 1;
  /** Unix time in milliseconds. */
  ts: number;
}

export interface CardAnsweredEvent extends EventBase {
  type: 'card_answered';
  cardId: string;
  skill: Skill;
  difficulty: number;
  correct: boolean;
  /** Index into the card's original (unshuffled) choices. */
  choice: number;
  /** Time from card shown to answer, in ms. */
  ms: number;
}

export interface CardSkippedEvent extends EventBase {
  type: 'card_skipped';
  cardId: string;
  skill: Skill;
  difficulty: number;
}

export type PipEvent = CardAnsweredEvent | CardSkippedEvent;
export type PipEventInput = DistributiveOmit<PipEvent, 'id' | 'v' | 'ts'>;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
