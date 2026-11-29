// Card engine v1: warm-up ramp, priority-dial skill weighting, no repeats
// within a session. Pure: the caller passes the session state and an RNG.
import type { Card, Priority, Rules, Skill } from '../content/schema.ts';
import { pickWeighted, type Rng } from './rng.ts';
import type { SessionState } from './stats.ts';

export interface PickInput {
  cards: readonly Card[];
  session: SessionState;
  priority: Record<Skill, Priority>;
  rules: Rules;
  rng: Rng;
  /** Card ids to avoid right now, e.g. the card just skipped. */
  exclude?: ReadonlySet<string>;
}

export function pickNextCard({ cards, session, priority, rules, rng, exclude }: PickInput): Card | null {
  const blocked = (c: Card) => exclude?.has(c.id) ?? false;
  let pool = cards.filter((c) => !session.seen.has(c.id) && !blocked(c));
  if (pool.length === 0) {
    // Everything has been seen this session: start the deck over, but never
    // show the same card twice in a row.
    pool = cards.filter((c) => c.id !== session.lastCardId && !blocked(c));
  }
  if (pool.length === 0) pool = [...cards];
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

  // Within the skill, take the card closest to the target. On a tie, the
  // easier card wins: the ramp may lag behind, but it never jumps ahead.
  const inSkill = pool.filter((c) => c.skill === skill);
  const score = (c: Card) => Math.abs(c.difficulty - target) * 2 + (c.difficulty > target ? 1 : 0);
  const best = Math.min(...inSkill.map(score));
  const finalists = inSkill.filter((c) => score(c) === best);
  return finalists[Math.floor(rng() * finalists.length)] ?? null;
}

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}
