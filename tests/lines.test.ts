import { describe, expect, it } from 'vitest';
import type { Lines, Trait } from '../src/content/schema.ts';
import { validateLines, validateTraits } from '../src/content/validate.ts';
import { pickLine, situationFor, bonjourFor } from '../src/engine/lines.ts';
import { computePip } from '../src/engine/pip.ts';
import { seededRng } from '../src/engine/rng.ts';
import linesJson from '../content/lines.json';
import traitsJson from '../content/traits.json';
import { answered, card, rules } from './helpers.ts';

const lines = linesJson.lines as Lines;
const config = { rules, traits: traitsJson.traits as Trait[] };
const at = (h: number, m = 0) => new Date(2026, 10, 29, h, m).getTime();

describe('line library', () => {
  it('passes validation', () => {
    expect(validateLines(linesJson)).toEqual([]);
  });

  it('rejects long, guilt-tripping or untranslated lines', () => {
    const bad = structuredClone(linesJson) as { lines: Record<string, unknown[]> };
    bad.lines.win!.push('This line is far too long because it keeps going on and on and on.');
    bad.lines.miss!.push("Don't forget me tomorrow!");
    bad.lines.bonjour_evening!.push('Bonsoir !');
    bad.lines.hungry = bad.lines.hungry!.slice(0, 3);
    const errors = validateLines(bad).join('\n');
    expect(errors).toMatch(/under 12/);
    expect(errors).toMatch(/pressure or guilt/);
    expect(errors).toMatch(/English hint/);
    expect(errors).toMatch(/"hungry" has 3 lines/);
  });

  it('trait catalogue passes validation and catches mismatched tiers', () => {
    expect(validateTraits(traitsJson)).toEqual([]);
    const bad = structuredClone(traitsJson);
    bad.traits[0]!.when = { tier: { java: 2 } };
    expect(validateTraits(bad).join()).toMatch(/should unlock at/);
  });
});

describe('pickLine', () => {
  it('does not repeat a line until several others have been said', () => {
    const rng = seededRng(7);
    const recent: string[] = [];
    const said = Array.from({ length: 40 }, () => pickLine(lines, 'win', recent, rng)!.text);
    for (let i = 1; i < said.length; i++) {
      const window = said.slice(Math.max(0, i - 6), i);
      expect(window).not.toContain(said[i]);
    }
  });

  it('French lines come with their English meaning', () => {
    const l = pickLine(lines, 'bonjour_morning', [], seededRng(1))!;
    expect(l.en).toBeTruthy();
  });
});

describe('situationFor', () => {
  const c = card('a', 'french', 1);
  const fed = (n: number, end: number) => Array.from({ length: n }, (_, i) => answered(c, true, end - (n - i) * 60_000));

  it('an egg says nothing and a hatchling only chirps', () => {
    expect(situationFor('open', computePip(fed(2, at(18)), at(18), config), at(18), rules)).toBeNull();
    const h = computePip(fed(6, at(18)), at(18), config);
    expect(situationFor('win', h, at(18), rules)).toBe('chirp');
  });

  it('a sleeping bird has no greeting; late night and hunger change it', () => {
    const events = fed(rules.growth.fledgling, at(18));
    expect(situationFor('open', computePip(events, at(18), config), at(18), rules)).toBe('bonjour_evening');
    expect(situationFor('open', computePip(events, at(22, 30), config), at(22, 30), rules)).toBeNull();
    expect(situationFor('wake', computePip(events, at(22, 30), config), at(22, 30), rules)).toBe('wake');
    expect(situationFor('miss', computePip(events, at(18, 5), config), at(18, 5), rules)).toBe('miss');
  });

  it('Bonjour greetings follow the time of day', () => {
    expect(bonjourFor(at(8))).toBe('bonjour_morning');
    expect(bonjourFor(at(14))).toBe('bonjour_afternoon');
    expect(bonjourFor(at(20))).toBe('bonjour_evening');
  });
});
