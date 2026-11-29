import { describe, expect, it } from 'vitest';
import type { Card, Priority, Skill } from '../src/content/schema.ts';
import { cards as realCards } from '../src/content/data.ts';
import { pickNextCard } from '../src/engine/picker.ts';
import { seededRng } from '../src/engine/rng.ts';
import { emptySession, sessionState, type SessionState } from '../src/engine/stats.ts';
import { cardSize } from '../src/engine/schedule.ts';
import type { PipEvent } from '../src/engine/events.ts';
import { answered, card, rules } from './helpers.ts';

const allSteady: Record<Skill, Priority> = { java: 'steady', aws: 'steady', sql: 'steady', math: 'steady', french: 'steady', research: 'steady' };
const fresh = (): SessionState => emptySession(rules);
const quickCards = realCards.filter((c) => cardSize(c, rules) !== 'long');

describe('pickNextCard', () => {
  it('opens every session with an easy card (difficulty 1) across many seeds', () => {
    for (let seed = 0; seed < 500; seed++) {
      const c = pickNextCard({ cards: realCards, session: fresh(), priority: rules.defaultPriority, rules, rng: seededRng(seed) });
      expect(c?.difficulty).toBe(1);
    }
  });

  it('never repeats a card within a session until the deck runs out', () => {
    const rng = seededRng(42);
    const events: PipEvent[] = [];
    let t = 1_000_000;
    const ids = new Set<string>();
    for (let i = 0; i < quickCards.length; i++) {
      const s = sessionState(events, t, rules);
      const c = pickNextCard({ cards: quickCards, session: s, priority: rules.defaultPriority, rules, rng })!;
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      events.push(answered(c, true, t));
      t += 20_000;
    }
    expect(ids.size).toBe(quickCards.length);
    // Deck exhausted: it starts over but not with the card just shown.
    const s = sessionState(events, t, rules);
    const next = pickNextCard({ cards: quickCards, session: s, priority: rules.defaultPriority, rules, rng });
    expect(next).not.toBeNull();
    expect(next!.id).not.toBe(s.lastCardId);
  });

  it('ramps difficulty up as the session goes well', () => {
    const rng = seededRng(7);
    const events: PipEvent[] = [];
    let t = 1_000_000;
    const picked: number[] = [];
    for (let i = 0; i < 5; i++) {
      const s = sessionState(events, t, rules);
      const c = pickNextCard({ cards: realCards, session: s, priority: allSteady, rules, rng })!;
      picked.push(c.difficulty);
      events.push(answered(c, true, t));
      t += 20_000;
    }
    expect(picked[0]).toBe(1);
    for (let i = 1; i < picked.length; i++) expect(picked[i]!).toBeLessThanOrEqual(i + 1);
    expect(picked[picked.length - 1]!).toBeGreaterThan(1);
  });

  it('prefers the easier card on a tie and never jumps above the target when it can avoid it', () => {
    const deck = [card('d1', 'sql', 1), card('d3', 'sql', 3)];
    const s = { ...fresh(), target: 2 };
    for (let seed = 0; seed < 50; seed++) {
      expect(pickNextCard({ cards: deck, session: s, priority: allSteady, rules, rng: seededRng(seed) })!.difficulty).toBe(1);
    }
  });

  it('weights skills by the priority dial', () => {
    const deck: Card[] = [];
    for (let i = 0; i < 30; i++) deck.push(card(`a${i}`, 'aws', 1), card(`f${i}`, 'french', 1));
    const priority: Record<Skill, Priority> = { ...allSteady, aws: 'main', french: 'treat' };
    const rng = seededRng(1);
    let aws = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      if (pickNextCard({ cards: deck, session: fresh(), priority, rules, rng })!.skill === 'aws') aws++;
    }
    const expected = rules.priorityWeights.main! / (rules.priorityWeights.main! + rules.priorityWeights.treat!);
    expect(aws / n).toBeGreaterThan(expected - 0.05);
    expect(aws / n).toBeLessThan(expected + 0.05);
  });

  it('honours the exclude list (skip)', () => {
    const deck = [card('x', 'math', 1), card('y', 'math', 1)];
    const c = pickNextCard({ cards: deck, session: fresh(), priority: allSteady, rules, rng: seededRng(3), exclude: new Set(['math-x']) });
    expect(c!.id).toBe('math-y');
  });

  it('is deterministic for a given seed', () => {
    const a = pickNextCard({ cards: realCards, session: fresh(), priority: allSteady, rules, rng: seededRng(99) });
    const b = pickNextCard({ cards: realCards, session: fresh(), priority: allSteady, rules, rng: seededRng(99) });
    expect(a!.id).toBe(b!.id);
  });

  it('returns null for an empty deck', () => {
    expect(pickNextCard({ cards: [], session: fresh(), priority: allSteady, rules, rng: seededRng(1) })).toBeNull();
  });
});
