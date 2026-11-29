import { describe, expect, it } from 'vitest';
import type { Trait } from '../src/content/schema.ts';
import type { PipEvent } from '../src/engine/events.ts';
import {
  chooseShown,
  computePip,
  decayFreshness,
  pendingReveals,
  stageForReps,
  tierForFood,
  traitProgress,
  wakingMs,
} from '../src/engine/pip.ts';
import traitsJson from '../content/traits.json';
import { answered, card, rules } from './helpers.ts';

// The Stage 2 tests below use the skill traits; tests/game.test.ts covers the rest of the catalogue.
const traits = (traitsJson.traits as Trait[]).filter((t) => t.family === 'skill' && (t.tier ?? 0) <= 2);
const config = { rules, traits };
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** Sunday 29 Nov 2026, 18:00 local time. */
const T0 = new Date(2026, 10, 29, 18, 0, 0).getTime();

/** n answers of one skill, a minute apart, ending at `end`. */
function run(skill: Parameters<typeof card>[1], n: number, end: number, correct = true): PipEvent[] {
  const c = card('x', skill, 1);
  return Array.from({ length: n }, (_, i) => answered(c, correct, end - (n - 1 - i) * MIN));
}

describe('growth', () => {
  it('stage thresholds follow the rules', () => {
    expect(stageForReps(0, rules)).toBe('egg');
    expect(stageForReps(rules.egg.cracksToHatch - 1, rules)).toBe('egg');
    expect(stageForReps(rules.egg.cracksToHatch, rules)).toBe('hatchling');
    expect(stageForReps(rules.growth.fledgling, rules)).toBe('fledgling');
    expect(stageForReps(rules.growth.songbird, rules)).toBe('songbird');
  });

  it('the egg hatches after 5 cards, right or wrong', () => {
    const four = run('sql', 4, T0, false);
    expect(computePip(four, T0, config).stage).toBe('egg');
    const five = run('sql', 5, T0, false);
    const s = computePip(five, T0, config);
    expect(s.stage).toBe('hatchling');
    expect(s.stageAt.hatchling).toBe(five[4]!.ts);
  });

  it('records when each stage was reached', () => {
    const events = run('aws', rules.growth.songbird, T0);
    const s = computePip(events, T0, config);
    expect(s.stage).toBe('songbird');
    expect(s.stageAt.fledgling).toBe(events[rules.growth.fledgling - 1]!.ts);
    expect(s.stageAt.songbird).toBe(events[rules.growth.songbird - 1]!.ts);
  });

  it('a stage once shown is kept even if thresholds rise later', () => {
    const events: PipEvent[] = [...run('aws', 10, T0 - HOUR), { v: 1, ts: T0 - HOUR + 1, type: 'stage_reached', stage: 'fledgling' }];
    expect(computePip(events, T0, config).stage).toBe('fledgling');
  });
});

describe('traits', () => {
  it('tiers unlock at 10, 50, 150 and 400 food', () => {
    expect(rules.tiers).toEqual([10, 50, 150, 400]);
    expect(tierForFood(9, rules)).toBe(0);
    expect(tierForFood(10, rules)).toBe(1);
    expect(tierForFood(50, rules)).toBe(2);
    expect(tierForFood(400, rules)).toBe(4);
  });

  it('no traits before Pip is a fledgling, then they arrive at once', () => {
    const hatchling = run('java', 20, T0);
    const s = computePip(hatchling, T0, config);
    expect(s.tiers.java).toBe(1);
    expect(s.earned).toEqual([]);

    const events = [...run('java', 20, T0 - 200 * MIN), ...run('sql', 12, T0 - 100 * MIN), ...run('sql', rules.growth.fledgling - 32, T0, false)];
    const f = computePip(events, T0, config);
    expect(f.stage).toBe('fledgling');
    const reachedAt = f.stageAt.fledgling;
    expect(f.earned.map((e) => e.id)).toEqual(['caffeinated', 'tidy']);
    expect(f.earned.find((e) => e.id === 'caffeinated')!.at).toBe(reachedAt);
  });

  it('earns tier 1 and tier 2 traits for each skill', () => {
    const events = (['java', 'aws', 'sql', 'math', 'french', 'research'] as const).flatMap((s, i) =>
      run(s, 50, T0 - (5 - i) * DAY),
    );
    const s = computePip(events, T0, config);
    expect(s.earned).toHaveLength(12);
    expect(new Set(s.earned.map((e) => e.id))).toEqual(new Set(traits.map((t) => t.id)));
  });

  it('wrong answers count as reps but not food', () => {
    const events = [...run('math', 120, T0, false)];
    const s = computePip(events, T0, config);
    expect(s.reps).toBe(120);
    expect(s.food.math).toBe(0);
    expect(s.earned).toEqual([]);
  });

  it('a revealed trait is earned forever, even if its rule changes', () => {
    const events: PipEvent[] = [...run('aws', 5, T0 - MIN), { v: 1, ts: T0, type: 'trait_unlocked', traitId: 'beret' }];
    expect(computePip(events, T0, config).earned.map((e) => e.id)).toEqual(['beret']);
    // Unknown trait ids (removed from the catalogue) are ignored.
    const gone: PipEvent[] = [{ v: 1, ts: T0, type: 'trait_unlocked', traitId: 'no-such-trait' }];
    expect(computePip(gone, T0, config).earned).toEqual([]);
  });

  it('shows one trait per slot: higher tier wins, then the newest', () => {
    const shown = chooseShown(
      [
        { id: 'dotted', at: 1 },
        { id: 'geometric-plumage', at: 2 },
        { id: 'inky', at: 3 },
        { id: 'spectacles', at: 4 },
        { id: 'monocle', at: 5 },
      ],
      traits,
    );
    expect(shown.plumage).toBe('geometric-plumage');
    expect(shown.face).toBe('monocle');
    expect(chooseShown([{ id: 'geometric-plumage', at: 1 }, { id: 'dotted', at: 2 }], traits).plumage).toBe('geometric-plumage');
  });

  it('reports progress toward a locked trait', () => {
    const s = computePip([...run('french', 4, T0 - DAY), ...run('sql', rules.growth.fledgling, T0)], T0, config);
    const beret = traits.find((t) => t.id === 'beret')!;
    expect(traitProgress(beret, s, rules)).toEqual({ kind: 'food', food: 'croissant', have: 4, need: 50 });
    const egg = computePip(run('french', 4, T0), T0, config);
    expect(traitProgress(beret, egg, rules)).toMatchObject({ kind: 'stage', stage: 'fledgling', have: 4 });
    const tidy = traits.find((t) => t.id === 'tidy')!;
    expect(traitProgress(tidy, s, rules)).toBeNull();
  });
});

describe('reveals', () => {
  it('lists stages and traits whose reveal has not been shown', () => {
    const events = run('java', rules.growth.fledgling, T0);
    const s = computePip(events, T0, config);
    expect(pendingReveals(s, events)).toEqual([
      { kind: 'stage', stage: 'hatchling' },
      { kind: 'stage', stage: 'fledgling' },
      { kind: 'trait', traitId: 'caffeinated' },
      { kind: 'trait', traitId: 'espresso-shot' },
    ]);
    const seen: PipEvent[] = [
      ...events,
      { v: 1, ts: T0, type: 'stage_reached', stage: 'hatchling' },
      { v: 1, ts: T0, type: 'stage_reached', stage: 'fledgling' },
      { v: 1, ts: T0, type: 'trait_unlocked', traitId: 'caffeinated' },
    ];
    expect(pendingReveals(computePip(seen, T0, config), seen)).toEqual([{ kind: 'trait', traitId: 'espresso-shot' }]);
  });
});

describe('freshness', () => {
  it('halves every half-life and fades through dusty to faded', () => {
    expect(decayFreshness(100, rules.freshness.halfLifeDays * DAY, rules)).toBeCloseTo(50);
    const events = run('sql', 10, T0);
    expect(computePip(events, T0, config).looks.sql).toBe('fresh');
    const later = (d: number) => computePip(events, T0 + d * DAY, config);
    expect(later(rules.freshness.halfLifeDays - 1).looks.sql).toBe('fresh');
    expect(later(rules.freshness.halfLifeDays + 1).looks.sql).toBe('dusty');
    expect(later(rules.freshness.halfLifeDays * 3).looks.sql).toBe('faded');
    expect(later(365).looks.sql).toBe('faded');
  });

  it('two or three review cards bring a faded skill back to full', () => {
    const events = run('sql', 10, T0);
    const back = T0 + 60 * DAY;
    expect(computePip(events, back, config).looks.sql).toBe('faded');
    const two = [...events, ...run('sql', 2, back)];
    expect(computePip(two, back, config).looks.sql).toBe('fresh');
    const three = [...events, ...run('sql', 3, back)];
    expect(computePip(three, back, config).freshness.sql).toBeCloseTo(100);
  });

  it('fading never removes a trait', () => {
    const events = [...run('sql', 10, T0 - DAY), ...run('aws', rules.growth.fledgling, T0)];
    const s = computePip(events, T0 + 400 * DAY, config);
    expect(s.looks.sql).toBe('faded');
    expect(s.earned.map((e) => e.id)).toContain('tidy');
  });
});

describe('hunger and mood', () => {
  it('waking hours only count from wakeHour to sleepHour', () => {
    const midnight = new Date(2026, 10, 29, 0, 0, 0).getTime();
    expect(wakingMs(midnight, midnight + DAY, rules)).toBe((rules.day.sleepHour - rules.day.wakeHour) * HOUR);
    expect(wakingMs(midnight, midnight + 3 * DAY, rules)).toBe(3 * (rules.day.sleepHour - rules.day.wakeHour) * HOUR);
    const night = new Date(2026, 10, 29, 23, 30).getTime();
    expect(wakingMs(night, night + 6 * HOUR, rules)).toBe(0);
  });

  it('an egg is never hungry', () => {
    const s = computePip(run('sql', 2, T0), T0 + 5 * DAY, config);
    expect(s.stage).toBe('egg');
    expect(s.fullness).toBe(rules.hunger.start);
  });

  it('hunger falls over waking hours, never below zero, and cards fill Pip up', () => {
    const events = run('sql', 10, T0);
    const now = computePip(events, T0, config).fullness;
    expect(now).toBeGreaterThan(rules.hunger.start);
    const nextDay = computePip(events, T0 + DAY, config).fullness;
    expect(nextDay).toBeLessThan(now);
    expect(computePip(events, T0 + 30 * DAY, config).fullness).toBe(0);
    const fed = [...events, ...run('sql', 5, T0 + 30 * DAY)];
    expect(computePip(fed, T0 + 30 * DAY, config).fullness).toBeGreaterThan(0);
  });

  it('naps when ignored and wakes happy, even after a miss', () => {
    const events = run('sql', 10, T0);
    expect(computePip(events, T0 + MIN, config).mood).toBe('happy');
    const later = T0 + 3 * HOUR;
    expect(computePip(events, later, config).mood).toBe('asleep');
    const woke = [...events, ...run('sql', 1, later, false)];
    expect(computePip(woke, later + MIN, config).mood).toBe('happy');
  });

  it('naps sooner at night', () => {
    const late = new Date(2026, 10, 29, 23, 30).getTime();
    const events = run('sql', 10, late);
    expect(computePip(events, late + 20 * MIN, config).mood).not.toBe('asleep');
    expect(computePip(events, late + (rules.mood.nightNapAfterMinutes + 1) * MIN, config).mood).toBe('asleep');
  });

  it('is sleepy, not asleep, while you study late', () => {
    const late = new Date(2026, 10, 29, 22, 30).getTime();
    const events = run('sql', 10, late);
    expect(computePip(events, late + (rules.mood.happyMinutes + 1) * MIN, config).mood).toBe('sleepy');
  });

  it('gets hungry (peckish) but never sick or worse', () => {
    const events = run('sql', 10, T0);
    const back = T0 + 10 * DAY;
    const s = computePip([...events, ...run('sql', 1, back, false)], back + 10 * MIN, config);
    expect(s.mood).toBe('hungry');
    expect(['asleep', 'sleepy', 'hungry', 'happy', 'content']).toContain(s.mood);
  });
});

describe('determinism', () => {
  it('the same events and time give the same state', () => {
    const events = [...run('aws', 60, T0 - DAY), ...run('sql', 60, T0)];
    expect(computePip(events, T0, config)).toEqual(computePip(events, T0, config));
  });
});
