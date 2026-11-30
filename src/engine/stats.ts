// Pure functions from the event log to everything the UI shows.
// No side effects, no clock reads: callers pass `now`.
import type { CardType, Food, LifeWin, Rules, Skill } from '../content/schema.ts';
import { FOOD_FOR_SKILL, KIND_OF_TYPE, LIFE_WINS, SKILLS } from '../content/constants.ts';
import { isCardEvent, repOf, type PipEvent } from './events.ts';
import { dayKey } from './habits.ts';

/** XP for one event before the combo multiplier (rare cards included). */
export function xpForEvent(e: PipEvent, rules: Rules): number {
  if (e.type === 'quest_completed' || e.type === 'boss_finished' || e.type === 'advent_opened' || e.type === 'raid_won') return e.xp;
  const rep = repOf(e, rules.research.difficulty);
  if (!rep) return 0;
  const base = rep.correct ? rules.xp.correctBase + rules.xp.correctPerDifficulty * rep.difficulty : rules.xp.wrong;
  return e.type === 'card_answered' && e.rare && rep.correct ? Math.round(base * rules.loot.rareCardXp) : base;
}

/** The combo meter: 1× for the first right answer, +step for each one after, capped. */
export function comboMultiplier(combo: number, rules: Rules): number {
  if (combo <= 1) return 1;
  return Math.min(rules.combo.maxMultiplier, Math.round((1 + rules.combo.step * (combo - 1)) * 100) / 100);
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
  /** Whether the most recent answer in this session was right (longer cards only follow a win). */
  lastWasWin: boolean;
  /** Cards answered since the last long card was shown or declined (or since the session began). */
  sinceLong: number;
  /** Choice cards answered in this session (they're capped to a small share, rules.mix). */
  choices: number;
}

/** A fresh session: nothing seen, easy first card. */
export function emptySession(rules: Rules): SessionState {
  return { seen: new Set(), target: rules.warmup.start, combo: 0, answered: 0, lastCardId: null, lastWasWin: false, sinceLong: 0, choices: 0 };
}

/**
 * The current session is the run of events with gaps shorter than
 * rules.sessionGapMinutes, ending now. A longer gap starts a fresh session,
 * which restarts the warm-up ramp with an easy card.
 */
export function sessionState(
  events: readonly PipEvent[],
  now: number,
  rules: Rules,
  isLong: (cardId: string) => boolean = () => false,
): SessionState {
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
  const state = emptySession(rules);
  for (let i = start; i < events.length; i++) {
    const e = events[i]!;
    if (!isCardEvent(e)) continue;
    const rep = repOf(e, rules.research.difficulty);
    const id = rep?.cardId ?? (e as { cardId: string }).cardId;
    state.seen.add(id);
    state.lastCardId = id;
    if (e.type === 'offer_declined') {
      state.sinceLong = 0;
      continue;
    }
    if (!rep) continue;
    state.answered += 1;
    if (e.type === 'card_answered' && e.cardType && KIND_OF_TYPE[e.cardType as CardType] === 'choice') state.choices += 1;
    state.sinceLong = e.type === 'research_logged' || isLong(id) ? 0 : state.sinceLong + 1;
    state.lastWasWin = rep.correct;
    if (rep.correct) {
      state.combo += 1;
      state.target = Math.min(w.max, state.target + w.stepUpOnCorrect);
    } else {
      state.combo = 0;
      state.target = Math.max(1, state.target - w.stepDownOnWrong);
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
  /** Life wins logged, per kind. */
  berries: Record<LifeWin, number>;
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
  const berries = Object.fromEntries(LIFE_WINS.map((k) => [k, 0])) as Record<LifeWin, number>;
  const lifeByDay = new Map<string, number>();
  const gap = rules.sessionGapMinutes * 60_000;
  let combo = 0;
  let lastCardTs = -Infinity;
  const isToday = (ts: number) => ts >= dayStart && ts <= now;

  for (const event of events) {
    if (event.type === 'life_win_logged') {
      berries[event.kind] += 1;
      const key = `${event.kind}:${dayKey(event.ts)}`;
      const n = (lifeByDay.get(key) ?? 0) + 1;
      lifeByDay.set(key, n);
      if (n <= rules.lifeWins.perDayCap) {
        xp += rules.lifeWins.xp;
        if (isToday(event.ts)) today.xp += rules.lifeWins.xp;
      }
      continue;
    }
    if (event.type === 'quest_completed' || event.type === 'boss_finished' || event.type === 'advent_opened' || event.type === 'raid_won') {
      xp += event.xp;
      if (isToday(event.ts)) today.xp += event.xp;
      continue;
    }
    if (isCardEvent(event)) {
      if (event.ts - lastCardTs > gap) combo = 0;
      lastCardTs = event.ts;
    }
    const e = repOf(event, rules.research.difficulty);
    if (!e) continue;
    combo = e.correct ? combo + 1 : 0;
    const gained = e.correct ? Math.round(xpForEvent(event, rules) * comboMultiplier(combo, rules)) : xpForEvent(event, rules);
    xp += gained;
    reps += 1;
    const s = perSkill[e.skill];
    s.answered += 1;
    if (e.correct) {
      correct += 1;
      s.correct += 1;
      s.food += 1;
    }
    if (isToday(e.ts)) {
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
    berries,
    today,
    eggCracks: Math.min(reps, rules.egg.cracksToHatch),
  };
}
