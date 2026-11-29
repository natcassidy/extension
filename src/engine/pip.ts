// The Pip engine: a pure function from the event log to Pip's state.
// No side effects and no clock reads: callers pass `now`. Local time of day
// (waking hours, late night) comes from `new Date(ts)`, so it follows the
// user's time zone.
import {
  FOOD_FOR_SKILL,
  RARITIES,
  SKILLS,
  STAGES,
  type Food,
  type Skill,
  type Slot,
  type Species,
  type Stage,
  type StatName,
} from '../content/constants.ts';
import type { Condition, Rules, SpeciesInfo, Trait } from '../content/schema.ts';
import { isCardEvent, repOf, type PipEvent } from './events.ts';
import { HabitTracker, dayNumber, type HabitStats } from './habits.ts';
import { hash01 } from './rng.ts';

export type Mood = 'asleep' | 'sleepy' | 'hungry' | 'happy' | 'content';
export type Look = 'fresh' | 'dusty' | 'faded';

export interface EarnedTrait {
  id: string;
  /** When it was earned. */
  at: number;
}

export interface Moult {
  species: Species;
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
  /** The trait shown in each slot (one per slot), by the automatic rule. */
  shown: Partial<Record<Slot, string>>;
  /** Time of the last card (answered or skipped), or null. */
  lastActivity: number | null;
  /** Habit counters at `now`. */
  stats: HabitStats;
  /** Adult moults, oldest first. The last one is the current species. */
  moults: Moult[];
  species: Species | null;
  /** Loot palettes found, oldest first. */
  palettes: EarnedTrait[];
}

export interface PipConfig {
  rules: Rules;
  traits: readonly Trait[];
  species?: readonly SpeciesInfo[];
  /** Loot palette ids that can drop. */
  palettes?: readonly string[];
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Which species each food makes (ink and reading berries both make an owl). */
export const DEFAULT_SPECIES: readonly SpeciesInfo[] = [
  { id: 'swift', name: 'Swift', food: 'cloud', personality: '' },
  { id: 'heron', name: 'Heron', food: 'cracker', personality: '' },
  { id: 'crow', name: 'Crow', food: 'pie', personality: '' },
  { id: 'woodpecker', name: 'Woodpecker', food: 'coffee', personality: '' },
  { id: 'parrot', name: 'Parrot', food: 'croissant', personality: '' },
  { id: 'owl', name: 'Owl', food: 'ink', personality: '' },
  { id: 'kingfisher', name: 'Kingfisher', food: 'balanced', personality: '' },
];

export function stageIndex(stage: Stage): number {
  return STAGES.indexOf(stage);
}

export function stageForReps(reps: number, rules: Rules, activeDays = 0): Stage {
  if (reps >= rules.adult.reps && activeDays >= rules.adult.activeDays) return 'adult';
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
    case 'adult':
      return rules.adult.reps;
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

export interface Counts {
  reps: number;
  food: Record<Skill, number>;
  stage: Stage;
  stats: HabitStats;
  /** Freshness right now, per skill. */
  freshness: Record<Skill, number>;
}

export function checkCondition(c: Condition, counts: Counts, rules: Rules): boolean {
  if ('all' in c) return c.all.every((x) => checkCondition(x, counts, rules));
  if ('any' in c) return c.any.some((x) => checkCondition(x, counts, rules));
  if ('food' in c) return counts.food[skillOfFood(c.food)] >= c.gte;
  if ('stat' in c) return counts.stats[c.stat] >= c.gte;
  if ('fresh' in c) return c.fresh.every((s) => counts.freshness[s] >= rules.freshness.dustyBelow);
  if ('spread' in c) {
    const tiers = SKILLS.map((s) => tierForFood(counts.food[s], rules));
    // Balanced and grown: every skill at tier 2 or more, none more than `spread` tiers ahead.
    return Math.min(...tiers) >= 2 && Math.max(...tiers) - Math.min(...tiers) <= c.spread;
  }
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

/** The species for a moult at `at`: the main food of the last windowDays, or Kingfisher when balanced. */
export function speciesFor(meals: readonly { ts: number; food: Food | 'reading' }[], at: number, rules: Rules, species: readonly SpeciesInfo[]): Species {
  const from = at - rules.adult.windowDays * DAY;
  const counts = new Map<Food, number>();
  let total = 0;
  for (const m of meals) {
    if (m.ts < from || m.ts > at) continue;
    const food: Food = m.food === 'reading' ? 'ink' : m.food;
    counts.set(food, (counts.get(food) ?? 0) + 1);
    total += 1;
  }
  const balanced = species.find((s) => s.food === 'balanced')?.id ?? 'kingfisher';
  if (total === 0) return balanced;
  let best: Food | null = null;
  for (const [f, n] of counts) if (best === null || n > counts.get(best)!) best = f;
  if (counts.get(best!)! / total <= rules.adult.balancedBelow) return balanced;
  return species.find((s) => s.food === best)?.id ?? balanced;
}

export function computePip(events: readonly PipEvent[], now: number, { rules, traits, species = DEFAULT_SPECIES, palettes = [] }: PipConfig): PipState {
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
  const paletteAt = new Map<string, number>();
  const moults: Moult[] = [];
  const meals: { ts: number; food: Food | 'reading' }[] = [];
  const habits = new HabitTracker(rules);
  const gate = stageIndex(rules.traitsFromStage);
  const known = new Set(traits.map((t) => t.id));

  const rollShiny = (ts: number) => {
    if (hash01(`shiny:${ts}`) < rules.loot.shiny) habits.bump('shinyRolls');
  };
  const moult = (ts: number) => {
    moults.push({ species: speciesFor(meals, ts, rules, species), at: ts });
    rollShiny(ts);
  };

  const reach = (s: Stage, ts: number) => {
    if (stageIndex(s) <= stageIndex(stage)) return;
    for (const st of STAGES) {
      if (stageIndex(st) > stageIndex(stage) && stageIndex(st) <= stageIndex(s)) stageAt[st] ??= ts;
    }
    const wasEgg = stage === 'egg';
    stage = s;
    if (fullnessAt === null && s !== 'egg') fullnessAt = ts;
    if (wasEgg && s !== 'egg') {
      habits.setHatch(ts);
      rollShiny(ts);
    }
    if (s === 'adult' && moults.length === 0) moult(ts);
  };

  const freshNow = (ts: number) => {
    const out = perSkill(0);
    for (const k of SKILLS) out[k] = freshAt[k] === null ? 0 : decayFreshness(fresh[k], ts - freshAt[k]!, rules);
    return out;
  };

  const checkTraits = (ts: number) => {
    if (stageIndex(stage) < gate) return;
    const counts: Counts = { reps, food, stage, stats: habits.stats, freshness: freshNow(ts) };
    for (const t of traits) {
      if (!earnedAt.has(t.id) && checkCondition(t.when, counts, rules)) earnedAt.set(t.id, ts);
    }
  };

  const eat = (ts: number, amount: number) => {
    if (stage === 'egg') return;
    if (fullnessAt !== null) {
      fullness = Math.max(0, fullness - (wakingMs(fullnessAt, ts, rules) / HOUR) * rules.hunger.lossPerWakingHour);
      fullnessAt = ts;
    }
    fullness = Math.min(100, fullness + amount);
  };

  for (const event of events) {
    if (isCardEvent(event)) {
      if (lastActivity !== null && napped(lastActivity, event.ts, rules)) wokeAt = event.ts;
      lastActivity = event.ts;
    }
    habits.add(event);
    const e = repOf(event, rules.research.difficulty);
    if (e) {
      reps += 1;
      const f = rules.freshness;
      const prev = freshAt[e.skill] === null ? 0 : decayFreshness(fresh[e.skill], e.ts - freshAt[e.skill]!, rules);
      fresh[e.skill] = Math.min(100, prev + (e.correct ? f.perCorrect : f.perMiss));
      freshAt[e.skill] = e.ts;
      if (e.correct) {
        food[e.skill] += 1;
        lastCorrect = e.ts;
        meals.push({ ts: e.ts, food: FOOD_FOR_SKILL[e.skill] });
        if (event.type === 'card_answered' && palettes.length > 0 && hash01(`palette:${e.ts}:${e.cardId}`) < rules.loot.palette) {
          const left = palettes.filter((p) => !paletteAt.has(p));
          if (left.length > 0) paletteAt.set(left[Math.floor(hash01(`which:${e.ts}:${e.cardId}`) * left.length)]!, e.ts);
        }
      }
      eat(e.ts, e.correct ? rules.hunger.perCorrect : rules.hunger.perMiss);
      reach(stageForReps(reps, rules, habits.stats.activeDays), e.ts);
      const last = moults.at(-1);
      if ((stage as Stage) === 'adult' && last && e.ts - last.at >= rules.adult.remoultDays * DAY) moult(e.ts);
      checkTraits(e.ts);
    } else if (event.type === 'life_win_logged') {
      if (event.kind === 'reading') meals.push({ ts: event.ts, food: 'reading' });
      eat(event.ts, rules.lifeWins.hunger);
      checkTraits(event.ts);
    } else if (event.type === 'stage_reached') {
      // A stage once shown is kept, even if thresholds are raised later.
      reach(event.stage, event.ts);
      checkTraits(event.ts);
    } else if (event.type === 'trait_unlocked') {
      // Earned is forever: a revealed trait stays even after a rebalance.
      const id = event.traitId;
      if (!earnedAt.has(id) && known.has(id)) earnedAt.set(id, event.ts);
    } else if (event.type === 'loot_found') {
      if (!paletteAt.has(event.lootId) && palettes.includes(event.lootId)) paletteAt.set(event.lootId, event.ts);
    } else if (
      event.type === 'boss_finished' ||
      event.type === 'pun_laughed' ||
      event.type === 'exam_passed' ||
      event.type === 'toll_shown' ||
      event.type === 'card_made' ||
      event.type === 'advent_opened'
    ) {
      checkTraits(event.ts);
    }
  }

  if (fullnessAt !== null) {
    fullness = Math.max(0, fullness - (wakingMs(fullnessAt, now, rules) / HOUR) * rules.hunger.lossPerWakingHour);
  }

  const freshness = freshNow(now);
  const looks = perSkill<Look>('faded');
  for (const k of SKILLS) looks[k] = lookFor(freshness[k], rules);

  const earned = [...earnedAt].map(([id, at]) => ({ id, at })).sort((a, b) => a.at - b.at);

  return {
    stage,
    stageAt,
    reps,
    food,
    tiers: Object.fromEntries(SKILLS.map((k) => [k, tierForFood(food[k], rules)])) as Record<Skill, number>,
    fullness,
    mood: moodAt(now, { stage, fullness, lastActivity, lastCorrect, wokeAt }, rules),
    freshness,
    looks,
    earned,
    shown: chooseShown(earned, traits),
    lastActivity,
    stats: habits.stats,
    moults,
    species: moults.at(-1)?.species ?? null,
    palettes: [...paletteAt].map(([id, at]) => ({ id, at })).sort((x, y) => x.at - y.at),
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

export interface Wardrobe {
  /** 'auto': the rarest, then the newest, per slot. 'surprise': a different earned trait per slot each day. */
  mode: 'auto' | 'surprise';
  /** The user's own choice per slot: a trait id, "palette:<id>" for colour, or null to show nothing. */
  picks: Partial<Record<Slot, string | null>>;
}

export interface ShowOptions {
  wardrobe?: Wardrobe;
  /** Local date (YYYY-MM-DD) that seeds the surprise rotation. */
  day?: string;
  /** Loot palettes owned, so a "palette:<id>" pick can show. */
  palettes?: readonly string[];
}

const RARITY_RANK = Object.fromEntries(RARITIES.map((r, i) => [r, i])) as Record<Trait['rarity'], number>;

/**
 * One trait per slot. The user's wardrobe picks win; otherwise the automatic
 * rule shows the rarest, then the highest tier, then the most recently
 * earned. "Surprise me" picks a different earned trait per slot each day.
 */
export function chooseShown(earned: readonly EarnedTrait[], traits: readonly Trait[], opts: ShowOptions = {}): Partial<Record<Slot, string>> {
  const byId = new Map(traits.map((t) => [t.id, t]));
  const shown: Partial<Record<Slot, string>> = {};
  const bySlot = new Map<Slot, { t: Trait; at: number }[]>();
  for (const e of earned) {
    const t = byId.get(e.id);
    if (!t) continue;
    const list = bySlot.get(t.slot) ?? [];
    list.push({ t, at: e.at });
    bySlot.set(t.slot, list);
  }
  const rank = (x: { t: Trait; at: number }) => [RARITY_RANK[x.t.rarity], x.t.tier ?? 0, x.at];
  for (const [slot, list] of bySlot) {
    const sorted = [...list].sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      return rb[0]! - ra[0]! || rb[1]! - ra[1]! || rb[2]! - ra[2]!;
    });
    let pick = sorted[0]!.t.id;
    if (opts.wardrobe?.mode === 'surprise' && opts.day && slot !== 'voice') {
      const ids = list.map((x) => x.t.id).sort();
      pick = ids[Math.floor(hash01(`${opts.day}:${slot}`) * ids.length)]!;
    }
    shown[slot] = pick;
  }
  const picks = opts.wardrobe?.picks ?? {};
  const earnedIds = new Set(earned.map((e) => e.id));
  for (const [slot, pick] of Object.entries(picks) as [Slot, string | null][]) {
    if (pick === null) delete shown[slot];
    else if (pick.startsWith('palette:')) {
      if (slot === 'colour' && opts.palettes?.includes(pick.slice(8))) shown[slot] = pick;
    } else if (earnedIds.has(pick) && byId.get(pick)?.slot === slot) shown[slot] = pick;
  }
  return shown;
}

/** How a trait looks right now: skill traits follow their skill, combos their most faded parent. */
export function traitLook(trait: Trait, state: Pick<PipState, 'looks'>): Look {
  if (trait.parents) {
    const order: Look[] = ['fresh', 'dusty', 'faded'];
    return trait.parents.map((p) => state.looks[p]).reduce((a, b) => (order.indexOf(b) > order.indexOf(a) ? b : a), 'fresh');
  }
  return trait.skill ? state.looks[trait.skill] : 'fresh';
}

// ---------- Reveals ----------

export type Reveal =
  | { kind: 'stage'; stage: Stage }
  | { kind: 'trait'; traitId: string }
  | { kind: 'species'; species: Species; index: number }
  | { kind: 'loot'; lootId: string }
  | { kind: 'unlock'; ids: string[] }
  | { kind: 'raid'; raidId: string; weekend: string };

export interface RevealPacing {
  now: number;
  rules: Rules;
  traits: readonly Trait[];
}

/**
 * Trait reveals come in moments at least `rules.reveals.traitGapDays` days
 * apart, each showing up to `traitsPerMoment` traits (oldest first); the rest
 * wait for the next moment. A burst of traits becomes a steady trickle and
 * the gaps between new things stay short.
 * Legendary traits (lucky drops) never wait, and a moment that has started
 * today carries on all day. Returns the day number the next moment opens,
 * or null when a moment is open now.
 */
export function nextTraitMoment(events: readonly PipEvent[], p: RevealPacing): number | null {
  let last: number | null = null;
  for (const e of events) if (e.type === 'trait_unlocked') last = e.ts;
  if (last === null) return null;
  const today = dayNumber(p.now);
  const lastDay = dayNumber(last);
  if (today === lastDay || today - lastDay >= p.rules.reveals.traitGapDays) return null;
  return lastDay + p.rules.reveals.traitGapDays;
}

/**
 * Growth moments, moults, traits and loot that have happened but whose
 * reveal hasn't been shown yet. With `pacing`, traits wait for their moment
 * (see nextTraitMoment).
 */
export function pendingReveals(state: PipState, events: readonly PipEvent[], pacing?: RevealPacing): Reveal[] {
  const shownStages = new Set<string>();
  const shownTraits = new Set<string>();
  const shownLoot = new Set<string>();
  let moultsShown = 0;
  for (const e of events) {
    if (e.type === 'stage_reached') shownStages.add(e.stage);
    else if (e.type === 'trait_unlocked') shownTraits.add(e.traitId);
    else if (e.type === 'species_revealed') moultsShown += 1;
    else if (e.type === 'loot_found') shownLoot.add(e.lootId);
  }
  const waiting = pacing ? nextTraitMoment(events, pacing) !== null : false;
  const rarity = pacing ? new Map(pacing.traits.map((t) => [t.id, t.rarity])) : null;
  // A moment shows a few traits; the rest wait for the next one.
  let room = Infinity;
  if (pacing) {
    const today = dayNumber(pacing.now);
    const revealedToday = events.filter((e) => e.type === 'trait_unlocked' && dayNumber(e.ts) === today && rarity?.get(e.traitId) !== 'legendary').length;
    room = Math.max(0, pacing.rules.reveals.traitsPerMoment - revealedToday);
  }
  const out: Reveal[] = [];
  for (const s of STAGES) {
    if (s !== 'egg' && state.stageAt[s] !== null && !shownStages.has(s)) out.push({ kind: 'stage', stage: s });
  }
  state.moults.slice(moultsShown).forEach((m, i) => out.push({ kind: 'species', species: m.species, index: moultsShown + i }));
  for (const t of state.earned) {
    if (shownTraits.has(t.id)) continue;
    const lucky = rarity?.get(t.id) === 'legendary';
    if (!lucky && (waiting || room <= 0)) continue;
    if (!lucky) room -= 1;
    out.push({ kind: 'trait', traitId: t.id });
  }
  for (const p of state.palettes) if (!shownLoot.has(p.id)) out.push({ kind: 'loot', lootId: p.id });
  return out;
}

// ---------- Progress, for the journal ----------

export type Progress =
  | { kind: 'food'; food: Food; have: number; need: number }
  | { kind: 'stat'; stat: StatName; have: number; need: number }
  | { kind: 'fresh'; skills: Skill[] }
  | { kind: 'spread'; spread: number }
  | { kind: 'reps'; have: number; need: number }
  | { kind: 'stage'; stage: Stage; have: number; need: number };

/** The first unmet part of a trait's condition, with how far along it is. */
export function traitProgress(trait: Trait, state: PipState, rules: Rules): Progress | null {
  const gate = rules.traitsFromStage;
  const counts: Counts = { reps: state.reps, food: state.food, stage: state.stage, stats: state.stats, freshness: state.freshness };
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
  if ('any' in c) {
    // The option that's furthest along.
    const options = c.any.map((x) => firstUnmet(x, counts, rules)).filter((p): p is Progress => p !== null);
    const share = (p: Progress) => ('need' in p ? p.have / p.need : 0);
    return options.sort((a, b) => share(b) - share(a))[0] ?? null;
  }
  if ('food' in c) return { kind: 'food', food: c.food, have: counts.food[skillOfFood(c.food)], need: c.gte };
  if ('stat' in c) return { kind: 'stat', stat: c.stat, have: counts.stats[c.stat], need: c.gte };
  if ('fresh' in c) return { kind: 'fresh', skills: c.fresh.filter((s) => counts.freshness[s] < rules.freshness.dustyBelow) };
  if ('spread' in c) return { kind: 'spread', spread: c.spread };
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
