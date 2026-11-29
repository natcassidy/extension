// Pure functions from the event log to everything the UI shows.
// No side effects, no clock reads: callers pass `now`.
import type { Food, Rules, Skill } from '../content/schema.ts';
import { FOOD_FOR_SKILL, SKILLS } from '../content/constants.ts';
import { isCardEvent, type PipEvent } from './events.ts';

export function xpForEvent(e: PipEvent, rules: Rules): number {
  if (e.type !== 'card_answered') return 0;
  return e.correct ? rules.xp.correctBase + rules.xp.correctPerDifficulty * e.difficulty : rules.xp.wrong;
}

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level needs in total. */
  size: number;
}

/** Level n needs firstLevelXp * growth^(n-1) XP, rounded to a multiple of 5. */
export function levelFor(xp: number, rules: Rules): LevelInfo {
  let level = 1;
  let remaining = xp;
  for (;;) {
    const size = levelSize(level, rules);
    if (remaining < size) return { level, into: remaining, size };
    remaining -= size;
    level += 1;
  }
}

function levelSize(level: number, rules: Rules): number {
  return Math.max(5, Math.round((rules.levels.firstLevelXp * rules.levels.growth ** (level - 1)) / 5) * 5);
}

export interface SessionState {
  /** Card ids shown (answered or skipped) in the current session. */
  seen: Set<string>;
  /** Difficulty the next card should aim for. */
  target: number;
  /** Correct answers in a row; a miss just resets it. */
  combo: number;
  answered: number;
  /** Id of the most recent card, so a reset pool never repeats it back to back. */
  lastCardId: string | null;
}

/**
 * The current session is the run of events with gaps shorter than
 * rules.sessionGapMinutes, ending now. A longer gap starts a fresh session,
 * which restarts the warm-up ramp with an easy card.
 */
export function sessionState(events: readonly PipEvent[], now: number, rules: Rules): SessionState {
  const gap = rules.sessionGapMinutes * 60_000;
  let start = events.length;
  let cursor = now;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (!isCardEvent(e)) continue;
    if (cursor - e.ts > gap) break;
    start = i;
    cursor = e.ts;
  }

  const w = rules.warmup;
  const state: SessionState = { seen: new Set(), target: w.start, combo: 0, answered: 0, lastCardId: null };
  for (let i = start; i < events.length; i++) {
    const e = events[i]!;
    if (!isCardEvent(e)) continue;
    state.seen.add(e.cardId);
    state.lastCardId = e.cardId;
    if (e.type === 'card_answered') {
      state.answered += 1;
      if (e.correct) {
        state.combo += 1;
        state.target = Math.min(w.max, state.target + w.stepUpOnCorrect);
      } else {
        state.combo = 0;
        state.target = Math.max(1, state.target - w.stepDownOnWrong);
      }
    }
  }
  return state;
}

export interface SkillStats {
  answered: number;
  correct: number;
  /** Food eaten: one per correct answer. */
  food: number;
}

export interface DayStats {
  answered: number;
  correct: number;
  xp: number;
}

export interface Stats {
  xp: number;
  /** Total reps: every answered card counts, right or wrong. */
  reps: number;
  correct: number;
  level: LevelInfo;
  perSkill: Record<Skill, SkillStats>;
  foods: Record<Food, number>;
  today: DayStats;
  /** 0..cracksToHatch. The egg cracks a little more with each card. */
  eggCracks: number;
}

export function computeStats(events: readonly PipEvent[], now: number, rules: Rules): Stats {
  const perSkill = Object.fromEntries(SKILLS.map((s) => [s, { answered: 0, correct: 0, food: 0 }])) as Record<
    Skill,
    SkillStats
  >;
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const dayStart = startOfDay.getTime();

  let xp = 0;
  let reps = 0;
  let correct = 0;
  const today: DayStats = { answered: 0, correct: 0, xp: 0 };

  for (const e of events) {
    if (e.type !== 'card_answered') continue;
    const gained = xpForEvent(e, rules);
    xp += gained;
    reps += 1;
    const s = perSkill[e.skill];
    s.answered += 1;
    if (e.correct) {
      correct += 1;
      s.correct += 1;
      s.food += 1;
    }
    if (e.ts >= dayStart && e.ts <= now) {
      today.answered += 1;
      today.xp += gained;
      if (e.correct) today.correct += 1;
    }
  }

  const foods = Object.fromEntries(SKILLS.map((s) => [FOOD_FOR_SKILL[s], perSkill[s].food])) as Record<Food, number>;

  return {
    xp,
    reps,
    correct,
    level: levelFor(xp, rules),
    perSkill,
    foods,
    today,
    eggCracks: Math.min(reps, rules.egg.cracksToHatch),
  };
}
