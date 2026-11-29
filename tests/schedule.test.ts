import { describe, expect, it } from 'vitest';
import type { Card, Priority, Skill } from '../src/content/schema.ts';
import type { PipEvent } from '../src/engine/events.ts';
import { pickNextCard } from '../src/engine/picker.ts';
import { seededRng } from '../src/engine/rng.ts';
import {
  cardMemory,
  cardSize,
  frenchProgress,
  recallState,
  scheduleContext,
  tagAccuracy,
  weakTags,
} from '../src/engine/schedule.ts';
import { emptySession, sessionState } from '../src/engine/stats.ts';
import { answered, card, rules, sized } from './helpers.ts';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 2, 19, 0).getTime();
const allSteady: Record<Skill, Priority> = { java: 'steady', aws: 'steady', sql: 'steady', math: 'steady', french: 'steady', research: 'steady' };
const tagged = (c: Card, ...tags: string[]): Card => ({ ...c, tags });

describe('Leitner memory', () => {
  it('moves cards up a box on a right answer and back to box 1 on a miss', () => {
    const c = card('a', 'sql', 1);
    const m1 = cardMemory([answered(c, true, T0)], rules).get(c.id)!;
    expect(m1.box).toBe(2);
    expect(m1.due).toBe(T0 + rules.srs.intervalsDays[1]! * DAY);
    const m2 = cardMemory([answered(c, true, T0), answered(c, true, T0 + 2 * DAY)], rules).get(c.id)!;
    expect(m2.box).toBe(3);
    const m3 = cardMemory([answered(c, true, T0), answered(c, true, T0 + 2 * DAY), answered(c, false, T0 + 9 * DAY)], rules).get(c.id)!;
    expect(m3.box).toBe(1);
    expect(m3.due).toBe(T0 + 9 * DAY); // box 1: due again next session
    const first = cardMemory([answered(c, false, T0)], rules).get(c.id)!;
    expect(first.box).toBe(1);
  });

  it('never climbs past the last box', () => {
    const c = card('a', 'sql', 1);
    const events = Array.from({ length: 20 }, (_, i) => answered(c, true, T0 + i * 100 * DAY));
    expect(cardMemory(events, rules).get(c.id)!.box).toBe(rules.srs.intervalsDays.length);
  });

  it('reports new, missed, due and not-due cards', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((x) => card(x, 'aws', 1));
    const mem = cardMemory([answered(a!, false, T0), answered(b!, true, T0), answered(c!, true, T0 - 5 * DAY)], rules);
    const now = T0 + DAY / 2;
    expect(recallState(a!, mem, now)).toBe('missed');
    expect(recallState(b!, mem, now)).toBe('notDue');
    expect(recallState(c!, mem, now)).toBe('due');
    expect(recallState(d!, mem, now)).toBe('new');
  });
});

describe('weak spots', () => {
  it('flags tags answered below the threshold once there are enough answers', () => {
    const good = [1, 2, 3, 4].map((i) => tagged(card(`g${i}`, 'aws', 1), 'aws-domain:1'));
    const bad = [1, 2, 3, 4].map((i) => tagged(card(`b${i}`, 'aws', 1), 'aws-domain:4'));
    const events: PipEvent[] = [];
    good.forEach((c, i) => events.push(answered(c, true, T0 + i)));
    bad.forEach((c, i) => events.push(answered(c, i === 0, T0 + 10 + i)));
    const byId = new Map([...good, ...bad].map((c) => [c.id, c]));
    const stats = tagAccuracy(events, byId, rules.weakSpots.window);
    expect(stats.get('aws-domain:4')!.accuracy).toBe(0.25);
    expect(weakTags(stats, rules)).toEqual(['aws-domain:4']);
  });
});

describe('French level', () => {
  const fr = (id: string, level: string, placement = false): Card => ({
    ...card(id, 'french', 1),
    speak: { text: 'bonjour', lang: 'fr-FR' },
    tags: [`cefr:${level}`, ...(placement ? ['placement'] : [])],
  });
  const deck = [fr('p1', 'a2', true), fr('p2', 'a2', true), fr('p3', 'b1', true), fr('p4', 'b1', true), fr('x1', 'b1'), fr('x2', 'b2')];

  it('starts at A2 and moves up once a level is solid', () => {
    expect(frenchProgress([], deck, rules).level).toBe('a2');
    expect(frenchProgress([], deck, rules).placementLeft).toBe(4);
    const events = [answered(deck[0]!, true, T0), answered(deck[1]!, true, T0 + 1)];
    const p = frenchProgress(events, deck, rules);
    expect(p.level).toBe('b1');
    expect(p.placementLeft).toBe(2);
    const more = [...events, answered(deck[2]!, true, T0 + 2), answered(deck[3]!, false, T0 + 3)];
    expect(frenchProgress(more, deck, rules).level).toBe('b1'); // 1 of 2 at B1 is not solid
  });

  it('prefers placement cards first, then cards at the current level', () => {
    const ctx = scheduleContext([], deck, T0, rules);
    let placement = 0;
    const rng = seededRng(5);
    for (let i = 0; i < 400; i++) {
      const c = pickNextCard({ cards: deck, session: emptySession(rules), priority: allSteady, rules, rng, schedule: ctx })!;
      if (c.tags.includes('placement')) placement++;
    }
    expect(placement / 400).toBeGreaterThan(0.85);
  });
});

describe('scheduling inside the picker', () => {
  it('brings a missed card back before new ones', () => {
    const deck = [card('missed', 'sql', 1), ...Array.from({ length: 5 }, (_, i) => card(`new${i}`, 'sql', 1))];
    const events = [answered(deck[0]!, false, T0 - 2 * DAY)];
    const ctx = scheduleContext(events, deck, T0, rules);
    let hits = 0;
    const rng = seededRng(11);
    for (let i = 0; i < 600; i++) {
      if (pickNextCard({ cards: deck, session: emptySession(rules), priority: allSteady, rules, rng, schedule: ctx })!.id === 'sql-missed') hits++;
    }
    // Weight 5 against 5 new cards at weight 2: about a third of picks.
    expect(hits / 600).toBeGreaterThan(0.25);
    expect(hits / 600).toBeLessThan(0.45);
  });

  it('keeps cards that are not due yet at the back', () => {
    const deck = [card('recent', 'sql', 1), card('fresh', 'sql', 1)];
    const ctx = scheduleContext([answered(deck[0]!, true, T0 - 1000)], deck, T0, rules);
    let recent = 0;
    const rng = seededRng(2);
    for (let i = 0; i < 400; i++) {
      if (pickNextCard({ cards: deck, session: emptySession(rules), priority: allSteady, rules, rng, schedule: ctx })!.id === 'sql-recent') recent++;
    }
    expect(recent / 400).toBeLessThan(0.2);
  });
});

describe('card sizes', () => {
  const tiny = sized('tiny', 'sql', 1, 10);
  const short = sized('short', 'sql', 1, 60);
  const long = sized('long', 'sql', 1, 300);

  it('classifies cards by their estimated time', () => {
    expect([tiny, short, long].map((c) => cardSize(c, rules))).toEqual(['tiny', 'short', 'long']);
  });

  it('opens a session with a 10-second card, never a longer one', () => {
    for (let seed = 0; seed < 200; seed++) {
      const c = pickNextCard({ cards: [tiny, short, long], session: emptySession(rules), priority: allSteady, rules, rng: seededRng(seed) });
      expect(c!.id).toBe('sql-tiny');
    }
  });

  it('offers a 1-minute card only right after a win', () => {
    const afterMiss = sessionState([answered(tiny, false, T0)], T0 + 1000, rules);
    const afterWin = sessionState([answered(tiny, true, T0)], T0 + 1000, rules);
    expect(afterMiss.lastWasWin).toBe(false);
    expect(afterWin.lastWasWin).toBe(true);
    expect(pickNextCard({ cards: [tiny, short], session: afterMiss, priority: allSteady, rules, rng: seededRng(1) })!.id).toBe('sql-tiny');
    expect(pickNextCard({ cards: [tiny, short], session: afterWin, priority: allSteady, rules, rng: seededRng(1) })!.id).toBe('sql-short');
  });

  it('offers a long card now and then after a win, with a gap between offers', () => {
    const quick = Array.from({ length: 8 }, (_, i) => card(`q${i}`, 'sql', 1));
    const longOne = sized('long', 'sql', 1, 300);
    const deck = [...quick, longOne];
    const isLong = (id: string) => id === 'sql-long';
    const warm = quick.slice(0, rules.sizes.longGap).map((c, i) => answered(c, true, T0 + i * 1000));
    const s = sessionState(warm, T0 + 10_000, rules, isLong);
    expect(s.sinceLong).toBe(rules.sizes.longGap);
    let offered = 0;
    for (let seed = 0; seed < 400; seed++) {
      if (pickNextCard({ cards: deck, session: s, priority: allSteady, rules, rng: seededRng(seed) })!.id === 'sql-long') offered++;
    }
    expect(offered / 400).toBeGreaterThan(rules.sizes.longChance - 0.08);
    expect(offered / 400).toBeLessThan(rules.sizes.longChance + 0.08);

    // Right after declining an offer, no long card for a while.
    const declined = [...warm, { v: 1, ts: T0 + 20_000, type: 'offer_declined', cardId: 'sql-long', skill: 'sql' } as PipEvent];
    const s2 = sessionState(declined, T0 + 21_000, rules, isLong);
    expect(s2.sinceLong).toBe(0);
    for (let seed = 0; seed < 100; seed++) {
      expect(pickNextCard({ cards: deck, session: s2, priority: allSteady, rules, rng: seededRng(seed) })!.id).not.toBe('sql-long');
    }
  });
});
