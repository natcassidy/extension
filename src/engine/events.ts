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
  /** Index into the card's original (unshuffled) choices; -1 for typed and live cards. */
  choice: number;
  /** Time from card shown to answer, in ms. */
  ms: number;
  /** Live code cards: how many checks it took. */
  attempts?: number;
  /** True when the user asked to see the solution (counts as a miss). */
  revealed?: boolean;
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

/** A longer card (or research quest) was offered after a win and the user said "not now". */
export interface OfferDeclinedEvent extends EventBase {
  type: 'offer_declined';
  cardId: string;
  skill: Skill;
}

// ---------- Research quests ----------

export interface ResearchVideoAddedEvent extends EventBase {
  type: 'research_video_added';
  videoId: string;
  topic: string;
}

export interface ResearchQuestionAddedEvent extends EventBase {
  type: 'research_question_added';
  videoId: string;
  questionId: string;
  text: string;
}

/** The user finished a research quest: found a source, answered a question or logged a quote. */
export interface ResearchLoggedEvent extends EventBase {
  type: 'research_logged';
  videoId: string;
  questionId: string | null;
  kind: 'source' | 'answer' | 'quote';
  /** The answer, the quote, or a note about the source. */
  text: string;
  /** Where it came from: a title and (optionally) a link. */
  title?: string;
  url?: string;
}

/** The user marked a video as done (it leaves the quest rotation; its inbox is kept). */
export interface ResearchVideoDoneEvent extends EventBase {
  type: 'research_video_done';
  videoId: string;
}

export type ResearchEvent = ResearchVideoAddedEvent | ResearchQuestionAddedEvent | ResearchLoggedEvent | ResearchVideoDoneEvent;
export type CardEvent = CardAnsweredEvent | CardSkippedEvent | OfferDeclinedEvent;
export type PipEvent = CardEvent | TraitUnlockedEvent | StageReachedEvent | ResearchEvent;

/** Events that are something the user did with a card (they keep a session going). */
export function isCardEvent(e: PipEvent): e is CardEvent | ResearchLoggedEvent {
  return e.type === 'card_answered' || e.type === 'card_skipped' || e.type === 'offer_declined' || e.type === 'research_logged';
}

/** One rep: an answered card or a logged research quest. Research quests always count as a win. */
export interface Rep {
  ts: number;
  cardId: string;
  skill: Skill;
  difficulty: number;
  correct: boolean;
}

/** The rep in an event, if it is one. Research quests are worth a correct card of `researchDifficulty`. */
export function repOf(e: PipEvent, researchDifficulty: number): Rep | null {
  if (e.type === 'card_answered') return e;
  if (e.type === 'research_logged') {
    return { ts: e.ts, cardId: questCardId(e.videoId, e.questionId, e.kind), skill: 'research', difficulty: researchDifficulty, correct: true };
  }
  return null;
}

export function questCardId(videoId: string, questionId: string | null, kind: string): string {
  return `research-${videoId}-${questionId ?? 'video'}-${kind}`;
}
export type PipEventInput = DistributiveOmit<PipEvent, 'id' | 'v' | 'ts'>;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
