import { describe, expect, it } from 'vitest';
import type { Trait } from '../src/content/schema.ts';
import { PROFILES, dayReached, simulate } from '../src/engine/simulate.ts';
import traitsJson from '../content/traits.json';
import { rules } from './helpers.ts';

const traits = traitsJson.traits as Trait[];
const sim = (profile: keyof typeof PROFILES, seed = 1, breaks?: [number, number][]) =>
  simulate({ profile: PROFILES[profile]!, days: 60, seed, rules, traits, priority: rules.defaultPriority, breaks });

describe('60-day simulation', () => {
  it.each([1, 2, 3])('steady profile grows believably (seed %i)', (seed) => {
    const { snapshots, final } = sim('steady', seed);
    expect(dayReached(snapshots, 'hatchling')).toBe(1);
    expect(dayReached(snapshots, 'fledgling')).toBeGreaterThanOrEqual(5);
    expect(dayReached(snapshots, 'fledgling')).toBeLessThanOrEqual(14);
    expect(dayReached(snapshots, 'songbird')).toBeGreaterThanOrEqual(25);
    expect(dayReached(snapshots, 'songbird')).toBeLessThanOrEqual(55);
    // Every skill with cards reaches at least tier 1 and shows a trait.
    expect(final.earned.length).toBeGreaterThanOrEqual(8);
  });

  it('light users hatch in the first week; binge users get every Stage 2 trait with cards', () => {
    expect(dayReached(sim('light').snapshots, 'hatchling')).toBeLessThanOrEqual(7);
    const binge = sim('binge').final;
    expect(binge.earned.length).toBe(traits.filter((t) => t.skill !== 'research').length);
  });

  it('never goes backwards: stages and traits only grow', () => {
    const order = ['egg', 'hatchling', 'fledgling', 'songbird'];
    const { snapshots } = sim('steady', 1, [[20, 40]]);
    for (let i = 1; i < snapshots.length; i++) {
      expect(order.indexOf(snapshots[i]!.stage)).toBeGreaterThanOrEqual(order.indexOf(snapshots[i - 1]!.stage));
      expect(snapshots[i]!.traits).toBeGreaterThanOrEqual(snapshots[i - 1]!.traits);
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
