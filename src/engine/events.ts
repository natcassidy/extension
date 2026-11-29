// Every action is an event. XP, reps and (later) Pip's state are computed from
// the event log, so rules can change and everything can be recomputed safely.
import type { Skill, Stage } from '../content/schema.ts';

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

/**
 * Logged when the reveal of a new trait has been shown. Pip's state never
 * depends on it for *whether* a trait is earned by the rules, but it keeps a
 * trait earned forever even if the rules are later rebalanced, and it tells
 * the app which reveals are still waiting to be shown.
 */
export interface TraitUnlockedEvent extends EventBase {
  type: 'trait_unlocked';
  traitId: string;
}

/** Logged when a growth moment (hatching, growing up) has been shown. */
export interface StageReachedEvent extends EventBase {
  type: 'stage_reached';
  stage: Stage;
}

export type CardEvent = CardAnsweredEvent | CardSkippedEvent;
export type PipEvent = CardEvent | TraitUnlockedEvent | StageReachedEvent;

export function isCardEvent(e: PipEvent): e is CardEvent {
  return e.type === 'card_answered' || e.type === 'card_skipped';
}
export type PipEventInput = DistributiveOmit<PipEvent, 'id' | 'v' | 'ts'>;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
