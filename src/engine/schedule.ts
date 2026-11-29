// Spaced repetition and the other signals the picker mixes in: Leitner boxes
// per card, weak-spot tags, card sizes and the French level. All pure,
// computed from the event log, so the rules can change and be recomputed.
import { FRENCH_LEVELS, type CardSize, type FrenchLevel } from '../content/constants.ts';
import type { Card, Rules } from '../content/schema.ts';
import type { PipEvent } from './events.ts';

const DAY = 86_400_000;

export function cardSize(card: Pick<Card, 'seconds'>, rules: Rules): CardSize {
  if (card.seconds <= rules.sizes.tinyMaxSeconds) return 'tiny';
  if (card.seconds <= rules.sizes.shortMaxSeconds) return 'short';
  return 'long';
}

export interface CardMemory {
  /** Leitner box, 1..intervals. A miss sends a card back to box 1. */
  box: number;
  /** Time of the last answer. */
  last: number;
  /** When the card is due for review again. */
  due: number;
  answered: number;
  correct: number;
  /** Whether the most recent answer was right. */
  lastCorrect: boolean;
}

export type Memory = ReadonlyMap<string, CardMemory>;

/**
 * Leitner boxes from the event log. A new card answered right starts in box
 * 2, wrong in box 1. Right moves a card up a box, wrong sends it back to
 * box 1. Box n is due intervalsDays[n-1] days after the answer.
 */
export function cardMemory(events: readonly PipEvent[], rules: Rules): Map<string, CardMemory> {
  const intervals = rules.srs.intervalsDays;
  const top = intervals.length;
  const mem = new Map<string, CardMemory>();
  for (const e of events) {
    if (e.type !== 'card_answered') continue;
    const m = mem.get(e.cardId) ?? { box: 0, last: 0, due: 0, answered: 0, correct: 0, lastCorrect: false };
    m.box = e.correct ? Math.min(top, Math.max(1, m.box) + 1) : 1;
    m.last = e.ts;
    m.due = e.ts + intervals[m.box - 1]! * DAY;
    m.answered += 1;
    if (e.correct) m.correct += 1;
    m.lastCorrect = e.correct;
    mem.set(e.cardId, m);
  }
  return mem;
}

export type Recall = 'missed' | 'due' | 'new' | 'notDue';

/** Where a card stands for review right now. */
export function recallState(card: Pick<Card, 'id'>, memory: Memory, now: number): Recall {
  const m = memory.get(card.id);
  if (!m) return 'new';
  if (!m.lastCorrect) return 'missed';
  return m.due <= now ? 'due' : 'notDue';
}

/** Tags worth tracking for weak spots: AWS domains and topic tags, not CEFR levels or "placement". */
export function trackedTags(card: Pick<Card, 'tags'>): string[] {
  return card.tags.filter((t) => !t.startsWith('cefr:') && t !== 'placement');
}

export interface TagStat {
  answered: number;
  correct: number;
  accuracy: number;
}

/** Accuracy per tag over each tag's last `window` answers. */
export function tagAccuracy(
  events: readonly PipEvent[],
  cardById: ReadonlyMap<string, Pick<Card, 'tags'>>,
  window: number,
): Map<string, TagStat> {
  const recent = new Map<string, boolean[]>();
  for (const e of events) {
    if (e.type !== 'card_answered') continue;
    const card = cardById.get(e.cardId);
    if (!card) continue;
    for (const t of trackedTags(card)) {
      const list = recent.get(t) ?? [];
      list.push(e.correct);
      if (list.length > window) list.shift();
      recent.set(t, list);
    }
  }
  const out = new Map<string, TagStat>();
  for (const [t, list] of recent) {
    const correct = list.filter(Boolean).length;
    out.set(t, { answered: list.length, correct, accuracy: correct / list.length });
  }
  return out;
}

/** Tags answered below the weak-spot accuracy, weakest first. */
export function weakTags(stats: ReadonlyMap<string, TagStat>, rules: Rules): string[] {
  const w = rules.weakSpots;
  return [...stats]
    .filter(([, s]) => s.answered >= w.minAnswers && s.accuracy < w.below)
    .sort((a, b) => a[1].accuracy - b[1].accuracy)
    .map(([t]) => t);
}

export function cefrOf(card: Pick<Card, 'tags'>): FrenchLevel | null {
  const t = card.tags.find((x) => x.startsWith('cefr:'));
  return t ? (t.slice(5) as FrenchLevel) : null;
}

export interface FrenchProgress {
  /** The level the deck aims at: the lowest one not yet solid. */
  level: FrenchLevel;
  /** Recent accuracy per level. */
  perLevel: Record<FrenchLevel, { answered: number; accuracy: number }>;
  /** Placement cards not answered yet. */
  placementLeft: number;
}

/**
 * The French reactivation level. A level is solid once its recent accuracy
 * reaches `solidAccuracy` over at least `minAnswers` answers; the deck aims
 * at the lowest level that isn't solid yet. Placement cards (two per level)
 * are the first French cards shown, so a rusty B1 learner moves past A2
 * within the first handful of cards.
 */
export function frenchProgress(events: readonly PipEvent[], cards: readonly Card[], rules: Rules): FrenchProgress {
  const f = rules.french;
  const byId = new Map(cards.filter((c) => c.skill === 'french').map((c) => [c.id, c]));
  const recent: Record<FrenchLevel, boolean[]> = { a2: [], b1: [], b2: [] };
  const answeredIds = new Set<string>();
  for (const e of events) {
    if (e.type !== 'card_answered' || e.skill !== 'french') continue;
    answeredIds.add(e.cardId);
    const c = byId.get(e.cardId);
    const lvl = c && cefrOf(c);
    if (!lvl) continue;
    recent[lvl].push(e.correct);
    if (recent[lvl].length > f.window) recent[lvl].shift();
  }
  const perLevel = Object.fromEntries(
    FRENCH_LEVELS.map((l) => {
      const list = recent[l];
      return [l, { answered: list.length, accuracy: list.length ? list.filter(Boolean).length / list.length : 0 }];
    }),
  ) as FrenchProgress['perLevel'];
  const solid = (l: FrenchLevel) => perLevel[l].answered >= f.minAnswers && perLevel[l].accuracy >= f.solidAccuracy;
  const level = FRENCH_LEVELS.find((l) => !solid(l)) ?? 'b2';
  const placementLeft = [...byId.values()].filter((c) => c.tags.includes('placement') && !answeredIds.has(c.id)).length;
  return { level, perLevel, placementLeft };
}

/** Everything the picker needs to know beyond the session. Build it once per deal. */
export interface ScheduleContext {
  memory: Memory;
  now: number;
  weak: ReadonlySet<string>;
  french: FrenchProgress | null;
}

export function scheduleContext(events: readonly PipEvent[], cards: readonly Card[], now: number, rules: Rules): ScheduleContext {
  const byId = new Map(cards.map((c) => [c.id, c]));
  return {
    memory: cardMemory(events, rules),
    now,
    weak: new Set(weakTags(tagAccuracy(events, byId, rules.weakSpots.window), rules)),
    french: cards.some((c) => c.skill === 'french') ? frenchProgress(events, cards, rules) : null,
  };
}

/** How much the scheduler wants this card next, among cards of the right difficulty. */
export function scheduleWeight(card: Card, ctx: ScheduleContext, rules: Rules): number {
  let w = rules.srs.weights[recallState(card, ctx.memory, ctx.now)];
  if (trackedTags(card).some((t) => ctx.weak.has(t))) w *= rules.weakSpots.boost;
  if (card.skill === 'french' && ctx.french) {
    if (ctx.french.placementLeft > 0) {
      if (card.tags.includes('placement') && !ctx.memory.has(card.id)) w *= rules.french.placementBoost;
    } else if (cefrOf(card) === ctx.french.level) {
      w *= rules.french.levelBoost;
    }
  }
  return w;
}
