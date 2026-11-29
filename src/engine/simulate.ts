// A balancing simulator: feeds the Pip engine fake events for N days and
// records a snapshot per day. Pure and seeded, so the same inputs always give
// the same run. Used by scripts/simulate.ts and the simulator tests.
import { SKILLS, type Skill } from '../content/constants.ts';
import type { Priority, Rules, Trait } from '../content/schema.ts';
import type { PipEvent } from './events.ts';
import { computePip, type Look, type PipState } from './pip.ts';
import { pickWeighted, seededRng } from './rng.ts';

export interface Profile {
  name: string;
  /** Cards on an active day. */
  cardsPerDay: number;
  /** Chance that any given day is active. */
  activeChance: number;
  /** Share of answers that are right. */
  accuracy: number;
}

export const PROFILES: Record<string, Profile> = {
  light: { name: 'light', cardsPerDay: 3, activeChance: 0.75, accuracy: 0.75 },
  steady: { name: 'steady', cardsPerDay: 15, activeChance: 0.85, accuracy: 0.75 },
  binge: { name: 'binge', cardsPerDay: 40, activeChance: 0.9, accuracy: 0.75 },
};

export interface SimOptions {
  profile: Profile;
  days: number;
  seed: number;
  rules: Rules;
  traits: readonly Trait[];
  priority: Record<Skill, Priority>;
  /** Skills that have cards. Research has none until Stage 3. */
  skills?: readonly Skill[];
  /** Inclusive day ranges with no activity at all, e.g. a holiday. */
  breaks?: readonly [from: number, to: number][];
  /** Local start date (day 1, midnight). */
  start?: Date;
}

export interface DaySnapshot {
  day: number;
  active: boolean;
  reps: number;
  stage: PipState['stage'];
  traits: number;
  newTraits: string[];
  looks: Record<Skill, Look>;
  freshness: Record<Skill, number>;
  fullness: number;
}

export interface SimResult {
  events: PipEvent[];
  snapshots: DaySnapshot[];
  final: PipState;
}

export function simulate(o: SimOptions): SimResult {
  const rng = seededRng(o.seed);
  const skills = o.skills ?? SKILLS.filter((s) => s !== 'research');
  const start = new Date(o.start ?? new Date(2026, 0, 5));
  start.setHours(0, 0, 0, 0);
  const events: PipEvent[] = [];
  const snapshots: DaySnapshot[] = [];
  const config = { rules: o.rules, traits: o.traits };
  let earnedBefore = new Set<string>();

  for (let day = 1; day <= o.days; day++) {
    const date = new Date(start);
    date.setDate(start.getDate() + day - 1);
    const onBreak = o.breaks?.some(([a, b]) => day >= a && day <= b) ?? false;
    const active = !onBreak && (day === 1 || rng() < o.profile.activeChance);
    if (active) {
      // One evening session between 19:00 and 21:59, cards about a minute apart.
      const t0 = new Date(date);
      t0.setHours(19 + Math.floor(rng() * 3), Math.floor(rng() * 60), 0, 0);
      for (let i = 0; i < o.profile.cardsPerDay; i++) {
        const skill = pickWeighted(skills, (s) => o.rules.priorityWeights[o.priority[s]] ?? 0, rng)!;
        events.push({
          v: 1,
          ts: t0.getTime() + i * 60_000 + Math.floor(rng() * 30_000),
          type: 'card_answered',
          cardId: `${skill}-sim`,
          skill,
          difficulty: 1 + Math.floor(rng() * 3),
          correct: rng() < o.profile.accuracy,
          choice: 0,
          ms: 4000,
        });
      }
    }
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 0, 0);
    const s = computePip(events, endOfDay.getTime(), config);
    const ids = new Set(s.earned.map((e) => e.id));
    snapshots.push({
      day,
      active,
      reps: s.reps,
      stage: s.stage,
      traits: s.earned.length,
      newTraits: [...ids].filter((id) => !earnedBefore.has(id)),
      looks: s.looks,
      freshness: s.freshness,
      fullness: s.fullness,
    });
    earnedBefore = ids;
  }

  const last = snapshots.at(-1);
  const endTs = new Date(start).setDate(start.getDate() + o.days) - 60_000;
  return { events, snapshots, final: last ? computePip(events, endTs, config) : computePip([], endTs, config) };
}

/** First day a stage was reached, or null. */
export function dayReached(snaps: readonly DaySnapshot[], stage: PipState['stage']): number | null {
  const order = ['egg', 'hatchling', 'fledgling', 'songbird'];
  return snaps.find((s) => order.indexOf(s.stage) >= order.indexOf(stage))?.day ?? null;
}

/** Longest run of days without a new trait, counted from the first trait to the end. */
export function longestDrySpell(snaps: readonly DaySnapshot[]): number {
  const days = snaps.filter((s) => s.newTraits.length > 0).map((s) => s.day);
  if (days.length === 0) return snaps.length;
  let longest = 0;
  for (let i = 1; i < days.length; i++) longest = Math.max(longest, days[i]! - days[i - 1]!);
  return Math.max(longest, snaps.length - days.at(-1)!);
}
