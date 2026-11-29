import { describe, expect, it } from 'vitest';
import type { Card } from '../src/content/schema.ts';
import { cards, exam } from '../src/content/data.ts';
import { domainOf, examFocus } from '../src/engine/exam.ts';
import { cardMemory } from '../src/engine/schedule.ts';
import { answered, card, rules } from './helpers.ts';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 2, 19, 0).getTime();
const aws = (id: string, d: number): Card => ({ ...card(id, 'aws', 1), tags: [`aws-domain:${d}`] });

describe('exam focus', () => {
  const deck = [aws('a', 1), aws('b', 1), aws('c', 2), aws('d', 3), aws('e', 4)];

  it('starts at zero readiness with no answers', () => {
    const f = examFocus([], deck, cardMemory([], rules), exam, T0);
    expect(f.overall).toBe(0);
    expect(f.domains.map((d) => d.cards)).toEqual([2, 1, 1, 1]);
    expect(f.domains.every((d) => d.accuracy === null)).toBe(true);
    expect(f.weakQueue).toEqual([]);
  });

  it('grows readiness as cards climb the boxes, and queues missed cards first', () => {
    const a = deck[0]!;
    const events = [0, 2, 6, 14].map((d) => answered(a, true, T0 + d * DAY));
    events.push(answered(deck[2]!, false, T0 + 15 * DAY));
    const now = T0 + 16 * DAY;
    const f = examFocus(events, deck, cardMemory(events, rules), exam, now);
    const d1 = f.domains[0]!;
    expect(d1.readiness).toBe(0.5); // one of two cards fully solid
    expect(d1.accuracy).toBe(1);
    expect(f.domains[1]!.accuracy).toBe(0);
    expect(f.weakQueue[0]).toBe(deck[2]!.id);
    const expected = (0.5 * 30) / 100;
    expect(f.overall).toBeCloseTo(expected, 6);
  });

  it('every real AWS card belongs to exactly one exam domain', () => {
    for (const c of cards.filter((x) => x.skill === 'aws')) {
      expect(c.tags.filter((t) => t.startsWith('aws-domain:'))).toHaveLength(1);
      expect(domainOf(c)).toBeGreaterThanOrEqual(1);
    }
  });
});
