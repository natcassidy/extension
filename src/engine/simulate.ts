// A balancing simulator: feeds the Pip engine fake events for N days and
// records a snapshot per day. Pure and seeded, so the same inputs always give
// the same run. Used by scripts/simulate.ts and the simulator tests.
import { SKILLS, type Skill } from '../content/constants.ts';
import type { Priority, RaidInfo, Rules, Trait, UnlockInfo } from '../content/schema.ts';
import type { PipEvent } from './events.ts';
import { freshReveals, revealEvent } from './moments.ts';
import { computePip, pendingReveals, type Look, type PipState } from './pip.ts';
import { computeStats } from './stats.ts';
import { pickWeighted, seededRng } from './rng.ts';

export interface Profile {
  name: string;
  /** Cards on an active day. */
  cardsPerDay: number;
  /** Chance that any given day is active. */
  activeChance: number;
  /** Share of answers that are right. */
  accuracy: number;
  /** Share of reps that are research quests (ink drops), when research is in the mix. */
  researchShare?: number;
  /** Chance of logging a life win on an active day. */
  lifeWinChance?: number;
  /** Chance an active day includes a weekly boss attempt (at most one win per boss per week). */
  bossChance?: number;
  /** Toll visits on an active day (each answered with a card). */
  tollPerDay?: number;
  /** Local hours sessions start at, picked at random. */
  hours?: readonly number[];
}

/** The plan's three balancing profiles. Life wins, bosses and toll visits are modest guesses. */
export const PROFILES: Record<string, Profile> = {
  light: { name: 'light', cardsPerDay: 3, activeChance: 0.75, accuracy: 0.75, researchShare: 0.05, lifeWinChance: 0.15, bossChance: 0, tollPerDay: 0.3, hours: [19, 20, 21, 22] },
  steady: { name: 'steady', cardsPerDay: 15, activeChance: 0.85, accuracy: 0.75, researchShare: 0.06, lifeWinChance: 0.3, bossChance: 0.1, tollPerDay: 0.5, hours: [8, 12, 19, 20, 21, 22] },
  binge: { name: 'binge', cardsPerDay: 40, activeChance: 0.9, accuracy: 0.75, researchShare: 0.06, lifeWinChance: 0.5, bossChance: 0.25, tollPerDay: 1, hours: [8, 12, 13, 19, 20, 21, 22] },
};

/** Card types with rough shares and sizes, so habit traits see a realistic mix (Stage 6: mostly hands-on, choice capped near 1 in 5). */
const TYPES: readonly [type: string, weight: number, seconds: number][] = [
  ['multiple_choice', 6, 15],
  ['scenario', 9, 30],
  ['lookalike', 5, 15],
  ['what_does_this_print', 12, 25],
  ['spot_the_bug', 12, 30],
  ['fill_in', 8, 20],
  ['name_it', 6, 15],
  ['sort_it', 5, 30],
  ['lightning', 4, 25],
  ['vocab', 5, 10],
  ['conjugation', 3, 15],
  ['listening', 2, 15],
  ['dialogue', 2, 15],
  ['craft', 4, 60],
  ['sql_query', 12, 90],
  ['js_function', 3, 240],
];

export interface SimOptions {
  profile: Profile;
  days: number;
  seed: number;
  rules: Rules;
  traits: readonly Trait[];
  /** Loot palette ids, so palette drops happen as in the app. */
  palettes?: readonly string[];
  priority: Record<Skill, Priority>;
  /** Skills that come up as cards. Research comes from quests instead (researchShare). */
  skills?: readonly Skill[];
  /** Inclusive day ranges with no activity at all, e.g. a holiday. */
  breaks?: readonly [from: number, to: number][];
  /** Local start date (day 1, midnight). */
  start?: Date;
  /** Stage 5: weekend raids and gradual unlocks, as in the app. */
  raids?: readonly RaidInfo[];
  unlocks?: readonly UnlockInfo[];
}

export interface DaySnapshot {
  day: number;
  active: boolean;
  reps: number;
  stage: PipState['stage'];
  /** Traits revealed so far (what the user has seen). */
  traits: number;
  /** Traits earned by the rules, revealed or still waiting for their moment. */
  earned: number;
  /** Traits revealed today. */
  newTraits: string[];
  /**
   * Anything new today: traits, a raid monster beaten, unlocks, an advent
   * door. What keeps Pip interesting past the first two months.
   */
  newThings: string[];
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
  const p = o.profile;
  const bossWeeks = new Set<string>();
  const start = new Date(o.start ?? new Date(2026, 0, 5));
  start.setHours(0, 0, 0, 0);
  const events: PipEvent[] = [];
  const snapshots: DaySnapshot[] = [];
  const config = { rules: o.rules, traits: o.traits, palettes: o.palettes ?? [] };
  let earnedBefore = new Set<string>();

  for (let day = 1; day <= o.days; day++) {
    const date = new Date(start);
    date.setDate(start.getDate() + day - 1);
    const onBreak = o.breaks?.some(([a, b]) => day >= a && day <= b) ?? false;
    const active = !onBreak && (day === 1 || rng() < o.profile.activeChance);
    if (active) {
      // One sitting a day, cards about a minute apart.
      const hours = p.hours ?? [19, 20, 21];
      const t0 = new Date(date);
      t0.setHours(hours[Math.floor(rng() * hours.length)]!, Math.floor(rng() * 50), 0, 0);
      let ts = t0.getTime();
      const card = (at?: 'toll') => {
        ts += 45_000 + Math.floor(rng() * 30_000);
        if (rng() < (p.researchShare ?? 0) && !at) {
          events.push({ v: 1, ts, type: 'research_logged', videoId: 'v', questionId: null, kind: 'quote', text: 'q' });
          return;
        }
        const skill = pickWeighted(skills, (s) => o.rules.priorityWeights[o.priority[s]] ?? 0, rng)!;
        const [cardType, , seconds] = pickWeighted(TYPES, (t) => t[1], rng)!;
        events.push({
          v: 1,
          ts,
          type: 'card_answered',
          cardId: `${skill}-sim-${Math.floor(rng() * 1e6)}`,
          skill,
          difficulty: 1 + Math.floor(rng() * 3),
          correct: rng() < p.accuracy,
          choice: 0,
          ms: 2000 + Math.floor(rng() * 12_000),
          cardType,
          seconds,
          ...(at ? { at } : {}),
        });
      };
      for (let i = 0; i < p.cardsPerDay; i++) {
        card();
        // December: today's advent door, opened with the first card of the day.
        if (i === 0 && date.getMonth() === 11 && date.getDate() <= o.rules.advent.lastDoor) {
          events.push({ v: 1, ts, type: 'advent_opened', year: date.getFullYear(), door: date.getDate(), cost: 0, cardId: 'sim', xp: o.rules.advent.xp });
        }
      }
      if (rng() < (p.lifeWinChance ?? 0)) {
        ts += 60_000;
        events.push({ v: 1, ts, type: 'life_win_logged', kind: (['video', 'code', 'reading'] as const)[Math.floor(rng() * 3)]! });
      }
      const week = `${Math.floor((day - 1) / 7)}`;
      if (rng() < (p.bossChance ?? 0) && !bossWeeks.has(week)) {
        ts += 60_000;
        const won = rng() < 0.6;
        if (won) bossWeeks.add(week);
        events.push({ v: 1, ts, type: 'boss_finished', bossId: 'aws-mini-exam', week, won, correct: won ? 4 : 2, total: 5, hints: 0, xp: won ? 100 : 0 });
      }
      const tolls = Math.floor(p.tollPerDay ?? 0) + (rng() < (p.tollPerDay ?? 0) % 1 ? 1 : 0);
      for (let i = 0; i < tolls; i++) {
        ts += 3_600_000;
        events.push({ v: 1, ts, type: 'toll_shown', site: 'reddit.com' });
        card('toll');
      }
      events.sort((x, y) => x.ts - y.ts);
      // At the end of the sitting the user watches whatever reveals are ready,
      // as in the app (trait reveals come in paced moments).
      const at = events.at(-1)!.ts + 60_000;
      const state = computePip(events, at, config);
      for (const r of pendingReveals(state, events, { now: at, rules: o.rules, traits: o.traits })) {
        if (r.kind === 'trait') events.push({ v: 1, ts: at, type: 'trait_unlocked', traitId: r.traitId });
        else if (r.kind === 'stage') events.push({ v: 1, ts: at, type: 'stage_reached', stage: r.stage });
      }
      if (o.raids || o.unlocks) {
        const after = computePip(events, at, config);
        const level = computeStats(events, at, o.rules).level.level;
        for (const r of freshReveals(events, at, after, level, { rules: o.rules, raids: o.raids ?? [], unlocks: o.unlocks ?? [] })) {
          events.push({ v: 1, ts: at, ...revealEvent(r, o.rules) } as PipEvent);
        }
      }
    }
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 0, 0);
    const s = computePip(events, endOfDay.getTime(), config);
    const ids = new Set(events.flatMap((e) => (e.type === 'trait_unlocked' ? [e.traitId] : [])));
    const dayStart = date.getTime();
    const others = events.flatMap((e) => {
      if (e.ts < dayStart || e.ts > endOfDay.getTime()) return [];
      if (e.type === 'raid_won') return [`raid:${e.raidId}`];
      if (e.type === 'feature_unlocked' && !e.silent) return e.ids.map((id) => `unlock:${id}`);
      if (e.type === 'advent_opened') return [`door:${e.door}`];
      return [];
    });
    snapshots.push({
      day,
      active,
      reps: s.reps,
      stage: s.stage,
      traits: ids.size,
      earned: s.earned.length,
      newTraits: [...ids].filter((id) => !earnedBefore.has(id)),
      newThings: [...[...ids].filter((id) => !earnedBefore.has(id)), ...others],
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
  const order = ['egg', 'hatchling', 'fledgling', 'songbird', 'adult'];
  return snaps.find((s) => order.indexOf(s.stage) >= order.indexOf(stage))?.day ?? null;
}

/** Days with at least one new trait, in order. */
export function traitDays(snaps: readonly DaySnapshot[]): number[] {
  return snaps.filter((s) => s.newTraits.length > 0).map((s) => s.day);
}

/** Longest run of days without anything new (traits, raids, unlocks, doors), from the first new thing to the end. */
export function longestQuiet(snaps: readonly DaySnapshot[]): number {
  const days = snaps.filter((s) => s.newThings.length > 0).map((s) => s.day);
  if (days.length === 0) return snaps.length;
  let longest = 0;
  for (let i = 1; i < days.length; i++) longest = Math.max(longest, days[i]! - days[i - 1]!);
  return Math.max(longest, snaps.length - days.at(-1)!);
}

/** Longest run of days without a new trait, counted from the first trait to the end. */
export function longestDrySpell(snaps: readonly DaySnapshot[]): number {
  const days = snaps.filter((s) => s.newTraits.length > 0).map((s) => s.day);
  if (days.length === 0) return snaps.length;
  let longest = 0;
  for (let i = 1; i < days.length; i++) longest = Math.max(longest, days[i]! - days[i - 1]!);
  return Math.max(longest, snaps.length - days.at(-1)!);
}
