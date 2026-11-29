import { describe, expect, it } from 'vitest';
import { computeStats, levelFor, sessionState, xpForEvent } from '../src/engine/stats.ts';
import { answered, card, rules, skipped } from './helpers.ts';

const MIN = 60_000;
const NOW = new Date(2026, 10, 29, 18, 0, 0).getTime();

describe('xp', () => {
  it('rewards correct answers by difficulty and still gives a little for trying', () => {
    const c = card('a', 'sql', 3);
    expect(xpForEvent(answered(c, true, NOW), rules)).toBe(rules.xp.correctBase + 3 * rules.xp.correctPerDifficulty);
    expect(xpForEvent(answered(c, false, NOW), rules)).toBe(rules.xp.wrong);
    expect(xpForEvent(skipped(c, NOW), rules)).toBe(0);
  });

  it('levels start at 1 and grow', () => {
    expect(levelFor(0, rules)).toEqual({ level: 1, into: 0, size: rules.levels.firstLevelXp });
    const l = levelFor(rules.levels.firstLevelXp, rules);
    expect(l.level).toBe(2);
    expect(l.into).toBe(0);
    expect(l.size).toBeGreaterThanOrEqual(rules.levels.firstLevelXp);
    expect(levelFor(100_000, rules).level).toBeGreaterThan(10);
  });
});

describe('computeStats', () => {
  it('derives reps, food and today from events', () => {
    const a = card('a', 'aws', 1);
    const j = card('j', 'java', 2);
    const yesterday = NOW - 24 * 60 * MIN;
    const events = [answered(a, true, yesterday), answered(j, false, NOW - 5 * MIN), answered(a, true, NOW - MIN), skipped(j, NOW)];
    const s = computeStats(events, NOW, rules);
    expect(s.reps).toBe(3);
    expect(s.correct).toBe(2);
    expect(s.foods.cloud).toBe(2);
    expect(s.foods.coffee).toBe(0);
    expect(s.perSkill.java).toEqual({ answered: 1, correct: 0, food: 0 });
    expect(s.today).toEqual({ answered: 2, correct: 1, xp: rules.xp.wrong + 10 });
    expect(s.xp).toBe(10 + rules.xp.wrong + 10);
  });

  it('cracks the egg once per card, up to the hatch count', () => {
    const c = card('a', 'math', 1);
    expect(computeStats([], NOW, rules).eggCracks).toBe(0);
    const two = [answered(c, true, NOW - 2), answered(c, false, NOW - 1)];
    expect(computeStats(two, NOW, rules).eggCracks).toBe(2);
    const many = Array.from({ length: 12 }, (_, i) => answered(c, true, NOW - i));
    expect(computeStats(many, NOW, rules).eggCracks).toBe(rules.egg.cracksToHatch);
  });
});

describe('sessionState', () => {
  const c1 = card('one', 'sql', 1);
  const c2 = card('two', 'sql', 2);
  const c3 = card('three', 'sql', 3);

  it('starts fresh at the warm-up difficulty', () => {
    const s = sessionState([], NOW, rules);
    expect(s.target).toBe(rules.warmup.start);
    expect(s.seen.size).toBe(0);
  });

  it('rises one step per correct card and eases off after a miss', () => {
    const events = [answered(c1, true, NOW - 3 * MIN), answered(c2, true, NOW - 2 * MIN), answered(c3, false, NOW - MIN)];
    const s = sessionState(events, NOW, rules);
    expect(s.target).toBe(rules.warmup.start + 2 - 1);
    expect(s.combo).toBe(0);
    expect([...s.seen]).toEqual([c1.id, c2.id, c3.id]);
    expect(s.lastCardId).toBe(c3.id);
  });

  it('caps at the max difficulty', () => {
    const events = Array.from({ length: 10 }, (_, i) => answered(card(`c${i}`, 'aws', 1), true, NOW - (10 - i) * MIN));
    expect(sessionState(events, NOW, rules).target).toBe(rules.warmup.max);
    expect(sessionState(events, NOW, rules).combo).toBe(10);
  });

  it('skips do not move the ramp but are not repeated', () => {
    const s = sessionState([skipped(c3, NOW - MIN)], NOW, rules);
    expect(s.target).toBe(rules.warmup.start);
    expect(s.seen.has(c3.id)).toBe(true);
  });

  it('a long break starts a new session with an easy card', () => {
    const gap = (rules.sessionGapMinutes + 1) * MIN;
    const events = [answered(c1, true, NOW - gap - 2 * MIN), answered(c2, true, NOW - gap - MIN)];
    const s = sessionState(events, NOW, rules);
    expect(s.target).toBe(rules.warmup.start);
    expect(s.seen.size).toBe(0);
  });

  it('a gap inside the history splits sessions', () => {
    const gap = (rules.sessionGapMinutes + 1) * MIN;
    const events = [answered(c1, true, NOW - gap - 5 * MIN), answered(c2, true, NOW - MIN)];
    const s = sessionState(events, NOW, rules);
    expect([...s.seen]).toEqual([c2.id]);
  });
});
