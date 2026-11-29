// Every action is an event. XP, reps and (later) Pip's state are computed from
// the event log, so rules can change and everything can be recomputed safely.
import type { LifeWin, Skill, Species, Stage } from '../content/schema.ts';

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
  /** Card type, for habit traits (Explorer, Bug Hunter). */
  cardType?: string;
  /** Estimated seconds, for card size habits (Deep Diver) and the minute bank. */
  seconds?: number;
  /** Dealt as a rare card (gold frame, more XP). */
  rare?: boolean;
  /** Part of a boss run: "<bossId>@<week>". */
  boss?: string;
  /** Answered on the toll page. */
  at?: 'toll';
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

// ---------- Stage 4: the game layer ----------

/** A life win: making video progress, coding without AI, or reading. */
export interface LifeWinLoggedEvent extends EventBase {
  type: 'life_win_logged';
  kind: LifeWin;
  note?: string;
  /** Video only: the video went out. */
  published?: boolean;
}

/** A moult (adult or seasonal) whose reveal has been shown. */
export interface SpeciesRevealedEvent extends EventBase {
  type: 'species_revealed';
  species: Species;
}

/** A daily quest was finished; its XP is counted from this event. */
export interface QuestCompletedEvent extends EventBase {
  type: 'quest_completed';
  questId: string;
  /** Local date, YYYY-MM-DD. */
  day: string;
  xp: number;
}

/** A boss run was started (its cards follow, tagged with `boss`). */
export interface BossStartedEvent extends EventBase {
  type: 'boss_started';
  bossId: string;
  /** ISO week, e.g. 2026-W48, or the start date for unlimited bosses. */
  week: string;
  cardIds: string[];
}

export interface BossFinishedEvent extends EventBase {
  type: 'boss_finished';
  bossId: string;
  week: string;
  won: boolean;
  correct: number;
  total: number;
  /** Solutions revealed during the run. */
  hints: number;
  xp: number;
}

/** The user laughed at one of Pip's puns. */
export interface PunLaughedEvent extends EventBase {
  type: 'pun_laughed';
}

/** The user says they passed the AWS exam (unlocks Phoenix). */
export interface ExamPassedEvent extends EventBase {
  type: 'exam_passed';
}

/** A loot drop (palette) whose reveal has been shown: kept forever. */
export interface LootFoundEvent extends EventBase {
  type: 'loot_found';
  lootId: string;
}

/** The toll page was shown for a listed site. */
export interface TollShownEvent extends EventBase {
  type: 'toll_shown';
  site: string;
}

/** The user spent banked minutes to open a listed site. */
export interface TollPassedEvent extends EventBase {
  type: 'toll_passed';
  site: string;
  minutes: number;
}

/** The user took the "skip anyway" link. Costs nothing. */
export interface TollSkippedEvent extends EventBase {
  type: 'toll_skipped';
  site: string;
  minutes: number;
}

// ---------- Stage 5: keeping it fresh ----------

/** An advent-calendar door was opened (its gift card answered). */
export interface AdventOpenedEvent extends EventBase {
  type: 'advent_opened';
  year: number;
  /** 1 to 24. */
  door: number;
  /** Feathers spent: 0 for today's door, more for a missed one. */
  cost: number;
  cardId: string;
  xp: number;
}

/** A weekend raid monster was beaten and its reveal shown. */
export interface RaidWonEvent extends EventBase {
  type: 'raid_won';
  raidId: string;
  /** Local date of the weekend's Saturday, YYYY-MM-DD. */
  weekend: string;
  xp: number;
}

/** New card types or screens were shown to the user (or marked found by an upgrade). */
export interface FeatureUnlockedEvent extends EventBase {
  type: 'feature_unlocked';
  ids: string[];
  /** Marked found by the upgrade to 0.5 for things the user already had. */
  silent?: boolean;
}

/** Pip's weekly letter about `week` (ISO week) was opened. */
export interface LetterReadEvent extends EventBase {
  type: 'letter_read';
  week: string;
}

/** A card the user wrote. Saving again with the same id replaces it. */
export interface CardMadeEvent extends EventBase {
  type: 'card_made';
  card: UserCard;
}

export interface CardRemovedEvent extends EventBase {
  type: 'card_removed';
  cardId: string;
}

/** What a user-written card holds: multiple choice or a typed answer. */
export interface UserCard {
  id: string;
  skill: Skill;
  type: 'multiple_choice' | 'fill_in';
  difficulty: number;
  seconds: number;
  prompt: string;
  choices?: string[];
  answer?: number;
  accept?: string[];
  explanation: string;
  source?: { title: string; url?: string };
}

export type FreshEvent = AdventOpenedEvent | RaidWonEvent | FeatureUnlockedEvent | LetterReadEvent | CardMadeEvent | CardRemovedEvent;

export type GameEvent =
  | LifeWinLoggedEvent
  | SpeciesRevealedEvent
  | QuestCompletedEvent
  | BossStartedEvent
  | BossFinishedEvent
  | PunLaughedEvent
  | ExamPassedEvent
  | LootFoundEvent
  | TollShownEvent
  | TollPassedEvent
  | TollSkippedEvent;

export type ResearchEvent = ResearchVideoAddedEvent | ResearchQuestionAddedEvent | ResearchLoggedEvent | ResearchVideoDoneEvent;
export type CardEvent = CardAnsweredEvent | CardSkippedEvent | OfferDeclinedEvent;
export type PipEvent = CardEvent | TraitUnlockedEvent | StageReachedEvent | ResearchEvent | GameEvent | FreshEvent;

/** Every event type this version knows. Unknown types (from a newer version) are kept but ignored. */
export const EVENT_TYPES: readonly PipEvent['type'][] = [
  'card_answered',
  'card_skipped',
  'offer_declined',
  'trait_unlocked',
  'stage_reached',
  'research_video_added',
  'research_question_added',
  'research_logged',
  'research_video_done',
  'life_win_logged',
  'species_revealed',
  'quest_completed',
  'boss_started',
  'boss_finished',
  'pun_laughed',
  'exam_passed',
  'loot_found',
  'toll_shown',
  'toll_passed',
  'toll_skipped',
  'advent_opened',
  'raid_won',
  'feature_unlocked',
  'letter_read',
  'card_made',
  'card_removed',
];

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
