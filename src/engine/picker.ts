// Card engine v2: the warm-up ramp picks the difficulty, the priority dial
// picks the skill, spaced repetition picks the card within them, and longer
// cards are only offered after a win. Pure: the caller passes the session
// state, the schedule context and an RNG.
import type { Card, Priority, Rules, Skill } from '../content/schema.ts';
import { KIND_OF_TYPE, ONE_KEY_KINDS } from '../content/constants.ts';
import { pickWeighted, type Rng } from './rng.ts';
import { cardSize, scheduleWeight, type ScheduleContext } from './schedule.ts';
import type { SessionState } from './stats.ts';

export interface PickInput {
  cards: readonly Card[];
  session: SessionState;
  priority: Record<Skill, Priority>;
  rules: Rules;
  rng: Rng;
  /** Card ids to avoid right now, e.g. the card just skipped. */
  exclude?: ReadonlySet<string>;
  /** Spaced repetition, weak spots and French level. Without it every card counts as new. */
  schedule?: ScheduleContext;
}

export function pickNextCard(input: PickInput): Card | null {
  const { cards, session, rules, rng } = input;
  const blocked = (c: Card) => input.exclude?.has(c.id) ?? false;
  const size = (c: Card) => cardSize(c, rules);

  // Longer cards only follow a win (pillar 3). A long card is an offer the
  // user can wave away, so it comes now and then, never back to back.
  const shortOk = session.lastWasWin;
  const offerLong = session.lastWasWin && session.sinceLong >= rules.sizes.longGap && rng() < rules.sizes.longChance;
  if (offerLong) {
    const longPool = cards.filter((c) => size(c) === 'long' && c.difficulty <= session.target && !session.seen.has(c.id) && !blocked(c));
    const pick = pickFrom(longPool, input);
    if (pick) return pick;
  }

  const sized = cards.filter((c) => size(c) === 'tiny' || (size(c) === 'short' && shortOk));
  let pool = sized.filter((c) => !session.seen.has(c.id) && !blocked(c));
  if (pool.length === 0) {
    // Everything has been seen this session: start the deck over, but never
    // show the same card twice in a row.
    pool = sized.filter((c) => c.id !== session.lastCardId && !blocked(c));
  }
  if (pool.length === 0) pool = cards.filter((c) => size(c) !== 'long');
  if (pool.length === 0) pool = [...cards];
  return pickFrom(mixed(pool, session, rules), input);
}

/**
 * The card mix: a session opens with a card answered in one keypress
 * (pillar 1), and after that choice cards stay a small share of the session
 * (rules.mix). Either filter steps aside when it would leave nothing.
 */
export function mixed(pool: readonly Card[], session: SessionState, rules: Rules): readonly Card[] {
  const kind = (c: Card) => KIND_OF_TYPE[c.type];
  let keep: Card[];
  if (session.answered === 0) keep = pool.filter((c) => ONE_KEY_KINDS.includes(kind(c)));
  else if ((session.choices + 1) / (session.answered + 1) > rules.mix.choiceMaxShare) keep = pool.filter((c) => kind(c) !== 'choice');
  else return pool;
  return keep.length > 0 ? keep : pool;
}

function pickFrom(pool: readonly Card[], { session, priority, rules, rng, schedule }: PickInput): Card | null {
  if (pool.length === 0) return null;
  const target = session.target;
  const weight = (s: Skill) => rules.priorityWeights[priority[s]] ?? 0;

  // Warm-up: only consider skills that have a card at or below the target,
  // so a session never opens with a hard card. Fall back to any skill.
  const skills = unique(pool.map((c) => c.skill));
  const easySkills = skills.filter((s) => pool.some((c) => c.skill === s && c.difficulty <= target));
  const candidates = easySkills.length > 0 ? easySkills : skills;
  const skill = pickWeighted(candidates, weight, rng) ?? pickWeighted(candidates, () => 1, rng);
  if (!skill) return null;

  // Within the skill: cards in the window just at or below the target. If
  // there are none, the card closest to the target, the easier one on a tie:
  // the ramp may lag behind, but it never jumps ahead.
  const inSkill = pool.filter((c) => c.skill === skill);
  let finalists = inSkill.filter((c) => c.difficulty <= target && c.difficulty >= target - rules.srs.window);
  if (finalists.length === 0) {
    const score = (c: Card) => Math.abs(c.difficulty - target) * 2 + (c.difficulty > target ? 1 : 0);
    const best = Math.min(...inSkill.map(score));
    finalists = inSkill.filter((c) => score(c) === best);
  }

  // Spaced repetition decides among them: missed and due cards first, then
  // new ones, weak spots boosted.
  if (schedule) return pickWeighted(finalists, (c) => scheduleWeight(c, schedule, rules), rng) ?? null;
  return finalists[Math.floor(rng() * finalists.length)] ?? null;
}

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}
