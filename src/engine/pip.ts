// The Pip engine: a pure function from the event log to Pip's state.
// No side effects and no clock reads: callers pass `now`. Local time of day
// (waking hours, late night) comes from `new Date(ts)`, so it follows the
// user's time zone.
import { FOOD_FOR_SKILL, SKILLS, STAGES, type Food, type Skill, type Slot, type Stage } from '../content/constants.ts';
import type { Condition, Rules, Trait } from '../content/schema.ts';
import { isCardEvent, repOf, type PipEvent } from './events.ts';

export type Mood = 'asleep' | 'sleepy' | 'hungry' | 'happy' | 'content';
export type Look = 'fresh' | 'dusty' | 'faded';

export interface EarnedTrait {
  id: string;
  /** When it was earned. */
  at: number;
}

export interface PipState {
  stage: Stage;
  /** When each stage was first reached, or null. */
  stageAt: Record<Stage, number | null>;
  /** Every answered card, right or wrong. */
  reps: number;
  /** Food eaten per skill: one per correct answer. */
  food: Record<Skill, number>;
  /** 0 (no tier yet) to 4. */
  tiers: Record<Skill, number>;
  /** 0 (peckish) to 100 (stuffed). Falls slowly over waking hours. */
  fullness: number;
  mood: Mood;
  /** 0..100 per skill, halving every halfLifeDays without practice. */
  freshness: Record<Skill, number>;
  looks: Record<Skill, Look>;
  /** Earned traits in the order they were earned. Never shrinks. */
  earned: EarnedTrait[];
  /** The trait shown in each slot (one per slot). */
  shown: Partial<Record<Slot, string>>;
  /** Time of the last card (answered or skipped), or null. */
  lastActivity: number | null;
}

export interface PipConfig {
  rules: Rules;
  traits: readonly Trait[];
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function stageIndex(stage: Stage): number {
  return STAGES.indexOf(stage);
}

export function stageForReps(reps: number, rules: Rules): Stage {
  if (reps >= rules.growth.songbird) return 'songbird';
  if (reps >= rules.growth.fledgling) return 'fledgling';
  if (reps >= rules.egg.cracksToHatch) return 'hatchling';
  return 'egg';
}

/** Reps needed to reach a stage. */
export function repsForStage(stage: Stage, rules: Rules): number {
  switch (stage) {
    case 'egg':
      return 0;
    case 'hatchling':
      return rules.egg.cracksToHatch;
    case 'fledgling':
      return rules.growth.fledgling;
    case 'songbird':
      return rules.growth.songbird;
  }
}

export function tierForFood(food: number, rules: Rules): number {
  let tier = 0;
  for (const need of rules.tiers) if (food >= need) tier += 1;
  return tier;
}

/** Milliseconds of waking time (wakeHour..sleepHour, local) between a and b. */
export function wakingMs(a: number, b: number, rules: Rules): number {
  if (b <= a) return 0;
  const { wakeHour, sleepHour } = rules.day;
  let total = 0;
  const day = new Date(a);
  day.setHours(0, 0, 0, 0);
  // Walk one local day at a time; setDate copes with daylight-saving changes.
  for (let guard = 0; day.getTime() < b && guard < 5000; guard++) {
    const start = new Date(day);
    start.setHours(wakeHour, 0, 0, 0);
    const end = new Date(day);
    end.setHours(sleepHour, 0, 0, 0);
    const lo = Math.max(a, start.getTime());
    const hi = Math.min(b, end.getTime());
    if (hi > lo) total += hi - lo;
    day.setDate(day.getDate() + 1);
  }
  return total;
}

export function isNight(ts: number, rules: Rules): boolean {
  const h = new Date(ts).getHours();
  return h >= rules.day.sleepHour || h < rules.day.wakeHour;
}

export function isLateNight(ts: number, rules: Rules): boolean {
  const h = new Date(ts).getHours();
  return h >= rules.day.lateNightHour || h < rules.day.wakeHour;
}

export function decayFreshness(value: number, elapsedMs: number, rules: Rules): number {
  if (elapsedMs <= 0) return value;
  return value * 0.5 ** (elapsedMs / (rules.freshness.halfLifeDays * DAY));
}

export function lookFor(freshness: number, rules: Rules): Look {
  if (freshness < rules.freshness.fadedBelow) return 'faded';
  if (freshness < rules.freshness.dustyBelow) return 'dusty';
  return 'fresh';
}

interface Counts {
  reps: number;
  food: Record<Skill, number>;
  stage: Stage;
}

export function checkCondition(c: Condition, counts: Counts, rules: Rules): boolean {
  if ('all' in c) return c.all.every((x) => checkCondition(x, counts, rules));
  if ('any' in c) return c.any.some((x) => checkCondition(x, counts, rules));
  if ('food' in c) return counts.food[skillOfFood(c.food)] >= c.gte;
  if ('tier' in c) {
    return Object.entries(c.tier).every(([s, t]) => tierForFood(counts.food[s as Skill], rules) >= (t ?? 0));
  }
  if ('reps' in c) return counts.reps >= c.reps;
  if ('stage' in c) return stageIndex(counts.stage) >= stageIndex(c.stage);
  return false;
}

function skillOfFood(food: Food): Skill {
  return SKILLS.find((s) => FOOD_FOR_SKILL[s] === food)!;
}

const perSkill = <T>(v: T) => Object.fromEntries(SKILLS.map((s) => [s, v])) as Record<Skill, T>;

export function computePip(events: readonly PipEvent[], now: number, { rules, traits }: PipConfig): PipState {
  const food = perSkill(0);
  const fresh = perSkill(0);
  const freshAt = perSkill<number | null>(null);
  const stageAt = Object.fromEntries(STAGES.map((s) => [s, null])) as Record<Stage, number | null>;
  stageAt.egg = events[0]?.ts ?? now;

  let reps = 0;
  let stage: Stage = 'egg';
  let fullness = rules.hunger.start;
  let fullnessAt: number | null = null; // starts falling once Pip hatches
  let lastActivity: number | null = null;
  let lastCorrect: number | null = null;
  let wokeAt: number | null = null;
  const earnedAt = new Map<string, number>();
  const gate = stageIndex(rules.traitsFromStage);

  const reach = (s: Stage, ts: number) => {
    if (stageIndex(s) <= stageIndex(stage)) return;
    for (const st of STAGES) {
      if (stageIndex(st) > stageIndex(stage) && stageIndex(st) <= stageIndex(s)) stageAt[st] ??= ts;
    }
    stage = s;
    if (fullnessAt === null && s !== 'egg') fullnessAt = ts;
  };

  const checkTraits = (ts: number) => {
    if (stageIndex(stage) < gate) return;
    const counts = { reps, food, stage };
    for (const t of traits) {
      if (!earnedAt.has(t.id) && checkCondition(t.when, counts, rules)) earnedAt.set(t.id, ts);
    }
  };

  for (const event of events) {
    if (isCardEvent(event)) {
      if (lastActivity !== null && napped(lastActivity, event.ts, rules)) wokeAt = event.ts;
      lastActivity = event.ts;
    }
    const e = repOf(event, rules.research.difficulty);
    if (e) {
      if (fullnessAt !== null) {
        fullness = Math.max(0, fullness - (wakingMs(fullnessAt, e.ts, rules) / HOUR) * rules.hunger.lossPerWakingHour);
        fullnessAt = e.ts;
      }
      reps += 1;
      const f = rules.freshness;
      const prev = freshAt[e.skill] === null ? 0 : decayFreshness(fresh[e.skill], e.ts - freshAt[e.skill]!, rules);
      fresh[e.skill] = Math.min(100, prev + (e.correct ? f.perCorrect : f.perMiss));
      freshAt[e.skill] = e.ts;
      if (e.correct) {
        food[e.skill] += 1;
        lastCorrect = e.ts;
      }
      if (stage !== 'egg') {
        fullness = Math.min(100, fullness + (e.correct ? rules.hunger.perCorrect : rules.hunger.perMiss));
      }
      reach(stageForReps(reps, rules), e.ts);
      checkTraits(e.ts);
    } else if (event.type === 'stage_reached') {
      // A stage once shown is kept, even if thresholds are raised later.
      reach(event.stage, event.ts);
      checkTraits(event.ts);
    } else if (event.type === 'trait_unlocked') {
      // Earned is forever: a revealed trait stays even after a rebalance.
      const id = event.traitId;
      if (!earnedAt.has(id) && traits.some((t) => t.id === id)) earnedAt.set(id, event.ts);
    }
  }

  if (fullnessAt !== null) {
    fullness = Math.max(0, fullness - (wakingMs(fullnessAt, now, rules) / HOUR) * rules.hunger.lossPerWakingHour);
  }

  const freshness = perSkill(0);
  const looks = perSkill<Look>('faded');
  for (const s of SKILLS) {
    freshness[s] = freshAt[s] === null ? 0 : decayFreshness(fresh[s], now - freshAt[s]!, rules);
    looks[s] = lookFor(freshness[s], rules);
  }

  const earned = [...earnedAt].map(([id, at]) => ({ id, at })).sort((a, b) => a.at - b.at);

  return {
    stage,
    stageAt,
    reps,
    food,
    tiers: Object.fromEntries(SKILLS.map((s) => [s, tierForFood(food[s], rules)])) as Record<Skill, number>,
    fullness,
    mood: moodAt(now, { stage, fullness, lastActivity, lastCorrect, wokeAt }, rules),
    freshness,
    looks,
    earned,
    shown: chooseShown(earned, traits),
    lastActivity,
  };
}

function napped(last: number, next: number, rules: Rules): boolean {
  const idle = next - last;
  const m = rules.mood;
  return idle > m.napAfterMinutes * 60_000 || (isNight(next, rules) && idle > m.nightNapAfterMinutes * 60_000);
}

function moodAt(
  now: number,
  s: { stage: Stage; fullness: number; lastActivity: number | null; lastCorrect: number | null; wokeAt: number | null },
  rules: Rules,
): Mood {
  if (s.stage === 'egg') return 'content';
  if (s.lastActivity === null || napped(s.lastActivity, now, rules)) return 'asleep';
  const happyMs = rules.mood.happyMinutes * 60_000;
  const recent = Math.max(s.lastCorrect ?? -Infinity, s.wokeAt ?? -Infinity);
  if (now - recent <= happyMs) return 'happy';
  if (s.fullness < rules.hunger.hungryBelow) return 'hungry';
  if (isLateNight(now, rules)) return 'sleepy';
  return 'content';
}

/**
 * One trait per slot. Until the Stage 4 wardrobe lets the user choose, the
 * highest tier wins, and on a tie the most recently earned.
 */
export function chooseShown(earned: readonly EarnedTrait[], traits: readonly Trait[]): Partial<Record<Slot, string>> {
  const byId = new Map(traits.map((t) => [t.id, t]));
  const shown: Partial<Record<Slot, string>> = {};
  const best: Partial<Record<Slot, { tier: number; at: number }>> = {};
  for (const e of earned) {
    const t = byId.get(e.id);
    if (!t) continue;
    const tier = t.tier ?? 0;
    const cur = best[t.slot];
    if (!cur || tier > cur.tier || (tier === cur.tier && e.at >= cur.at)) {
      best[t.slot] = { tier, at: e.at };
      shown[t.slot] = t.id;
    }
  }
  return shown;
}

/** How a trait looks right now: skill traits follow their skill's freshness. */
export function traitLook(trait: Trait, state: PipState): Look {
  return trait.skill ? state.looks[trait.skill] : 'fresh';
}

// ---------- Reveals ----------

export type Reveal = { kind: 'stage'; stage: Stage } | { kind: 'trait'; traitId: string };

/** Growth moments and traits that have happened but whose reveal hasn't been shown yet. */
export function pendingReveals(state: PipState, events: readonly PipEvent[]): Reveal[] {
  const shownStages = new Set<string>();
  const shownTraits = new Set<string>();
  for (const e of events) {
    if (e.type === 'stage_reached') shownStages.add(e.stage);
    else if (e.type === 'trait_unlocked') shownTraits.add(e.traitId);
  }
  const out: Reveal[] = [];
  for (const s of STAGES) {
    if (s !== 'egg' && state.stageAt[s] !== null && !shownStages.has(s)) out.push({ kind: 'stage', stage: s });
  }
  for (const t of state.earned) if (!shownTraits.has(t.id)) out.push({ kind: 'trait', traitId: t.id });
  return out;
}

// ---------- Progress, for the journal ----------

export type Progress =
  | { kind: 'food'; food: Food; have: number; need: number }
  | { kind: 'reps'; have: number; need: number }
  | { kind: 'stage'; stage: Stage; have: number; need: number };

/** The first unmet part of a trait's condition, with how far along it is. */
export function traitProgress(trait: Trait, state: PipState, rules: Rules): Progress | null {
  const gate = rules.traitsFromStage;
  const counts = { reps: state.reps, food: state.food, stage: state.stage };
  const parts: Condition[] = [trait.when];
  if (stageIndex(state.stage) < stageIndex(gate)) parts.unshift({ stage: gate });
  return firstUnmet({ all: parts }, counts, rules);
}

function firstUnmet(c: Condition, counts: Counts, rules: Rules): Progress | null {
  if (checkCondition(c, counts, rules)) return null;
  if ('all' in c) {
    for (const x of c.all) {
      const p = firstUnmet(x, counts, rules);
      if (p) return p;
    }
    return null;
  }
  if ('any' in c) return firstUnmet(c.any[0]!, counts, rules);
  if ('food' in c) return { kind: 'food', food: c.food, have: counts.food[skillOfFood(c.food)], need: c.gte };
  if ('tier' in c) {
    for (const [s, t] of Object.entries(c.tier)) {
      const need = rules.tiers[(t ?? 1) - 1]!;
      const have = counts.food[s as Skill];
      if (have < need) return { kind: 'food', food: FOOD_FOR_SKILL[s as Skill], have, need };
    }
    return null;
  }
  if ('reps' in c) return { kind: 'reps', have: counts.reps, need: c.reps };
  if ('stage' in c) return { kind: 'stage', stage: c.stage, have: counts.reps, need: repsForStage(c.stage, rules) };
  return null;
}
