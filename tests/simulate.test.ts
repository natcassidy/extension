import { describe, expect, it } from 'vitest';
import type { Trait } from '../src/content/schema.ts';
import { PROFILES, dayReached, longestDrySpell, simulate, traitDays } from '../src/engine/simulate.ts';
import traitsJson from '../content/traits.json';
import lootJson from '../content/loot.json';
import { rules } from './helpers.ts';

const traits = traitsJson.traits as Trait[];
const palettes = lootJson.palettes.map((p) => p.id);
const sim = (profile: keyof typeof PROFILES, seed = 1, breaks?: [number, number][], days = 60) =>
  simulate({ profile: PROFILES[profile]!, days, seed, rules, traits, palettes, priority: rules.defaultPriority, breaks });

describe('60-day simulation', () => {
  it.each([1, 2, 3])('steady profile grows believably (seed %i)', (seed) => {
    const { snapshots, final } = sim('steady', seed);
    expect(dayReached(snapshots, 'hatchling')).toBe(1);
    expect(dayReached(snapshots, 'fledgling')).toBeGreaterThanOrEqual(2);
    expect(dayReached(snapshots, 'fledgling')).toBeLessThanOrEqual(10);
    expect(dayReached(snapshots, 'songbird')).toBeGreaterThanOrEqual(25);
    expect(dayReached(snapshots, 'songbird')).toBeLessThanOrEqual(55);
    // Every skill with cards reaches at least tier 1 and shows a trait.
    expect(final.earned.length).toBeGreaterThanOrEqual(8);
  });

  // The Stage 4 balance targets for the steady profile: a new trait about
  // every 3 to 5 days in the first two months, never a dry spell over 10 days.
  it.each([1, 2, 3, 4, 5, 6])('steady hits the balance targets (seed %i)', (seed) => {
    const { snapshots } = sim('steady', seed);
    const days = traitDays(snapshots);
    const gaps = days.slice(1).map((d, i) => d - days[i]!);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThanOrEqual(2.8);
    expect(mean).toBeLessThanOrEqual(5);
    expect(longestDrySpell(snapshots)).toBeLessThanOrEqual(10);
  });

  it('light users hatch in the first week and see a first trait within about four weeks', () => {
    const light = sim('light');
    expect(dayReached(light.snapshots, 'hatchling')).toBeLessThanOrEqual(7);
    expect(traitDays(light.snapshots)[0]).toBeLessThanOrEqual(35);
  });

  it('binge users get every tier 1 and tier 2 skill trait', () => {
    const binge = sim('binge').final;
    const ids = new Set(binge.earned.map((e) => e.id));
    for (const t of traits.filter((x) => x.family === 'skill' && (x.tier ?? 0) <= 2)) expect(ids, t.id).toContain(t.id);
  });

  it('never goes backwards: stages and traits only grow', () => {
    const order = ['egg', 'hatchling', 'fledgling', 'songbird', 'adult'];
    const { snapshots } = sim('steady', 1, [[20, 40]]);
    for (let i = 1; i < snapshots.length; i++) {
      expect(order.indexOf(snapshots[i]!.stage)).toBeGreaterThanOrEqual(order.indexOf(snapshots[i - 1]!.stage));
      expect(snapshots[i]!.traits).toBeGreaterThanOrEqual(snapshots[i - 1]!.traits);
      expect(snapshots[i]!.earned).toBeGreaterThanOrEqual(snapshots[i - 1]!.earned);
    }
  });

  it('a two-week break makes traits dusty, not gone, and a day back restores them', () => {
    const { snapshots } = sim('steady', 1, [[30, 43]]);
    const away = snapshots[42]!;
    expect(Object.values(away.looks)).toContain('dusty');
    expect(away.traits).toBe(snapshots[28]!.traits);
    const back = snapshots.slice(43).find((d) => d.active)!;
    expect(back.looks.aws).toBe('fresh');
  });

  it('is deterministic', () => {
    expect(sim('steady', 9).snapshots).toEqual(sim('steady', 9).snapshots);
  });
});
