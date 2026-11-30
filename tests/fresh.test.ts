// Stage 5: seasonal events, unlocks, the weekly letter and your own cards.
import { describe, expect, it } from 'vitest';
import { pipConfig, raids, skills, unlocks } from '../src/content/data.ts';
import type { PipEvent, UserCard } from '../src/engine/events.ts';
import { habitStats } from '../src/engine/habits.ts';
import { unreadLetter, weeklyLetter, mondayOf } from '../src/engine/letter.ts';
import { computePip } from '../src/engine/pip.ts';
import { adventState, canOpenDoor, feathers, isNightMode, raidHp, raidState, weekendOf } from '../src/engine/seasonal.ts';
import { computeStats } from '../src/engine/stats.ts';
import { lockedTypes, nextUnlock, openUnlocks, pendingUnlocks, screenOpen } from '../src/engine/unlocks.ts';
import { asCard, cardsMade, checkUserCard, newUserCardId, userCards } from '../src/engine/userCards.ts';
import { rules } from './helpers.ts';

const MIN = 60_000;
const DAY = 86_400_000;
let id = 1;
const ans = (ts: number, correct = true, skill: 'aws' | 'sql' | 'french' = 'aws'): PipEvent => ({
  id: id++,
  v: 1,
  ts,
  type: 'card_answered',
  cardId: `${skill}-c${id}`,
  skill,
  difficulty: 2,
  correct,
  choice: 0,
  ms: 4000,
});
const many = (from: number, n: number, correct = true, skill: 'aws' | 'sql' | 'french' = 'aws') => Array.from({ length: n }, (_, i) => ans(from + i * MIN, correct, skill));

describe('feathers', () => {
  it('drops one per 10 right answers, and only missed doors spend them', () => {
    const ev = [...many(1000, 25), ...many(1000 + 30 * MIN, 5, false)];
    expect(feathers(ev, rules)).toEqual({ earned: 2, spent: 0, balance: 2 });
    ev.push({ v: 1, ts: 1000 + 40 * MIN, type: 'advent_opened', year: 2026, door: 1, cost: 2, cardId: 'x', xp: 20 });
    expect(feathers(ev, rules).balance).toBe(0);
  });
});

describe('advent calendar', () => {
  const dec5 = new Date(2026, 11, 5, 20, 0).getTime();

  it('only runs in December, a door a day up to the 24th', () => {
    expect(adventState([], new Date(2026, 10, 30).getTime(), rules).active).toBe(false);
    const s = adventState([], dec5, rules);
    expect(s.active).toBe(true);
    expect(s.doors).toHaveLength(24);
    expect(s.doors.filter((d) => d.available)).toHaveLength(5);
    expect(s.doors[4]).toMatchObject({ today: true, cost: 0 });
    expect(s.doors[0]!.cost).toBe(rules.advent.missedDoorFeathers);
    expect(adventState([], new Date(2026, 11, 28).getTime(), rules).doors.every((d) => d.available && !d.today)).toBe(true);
  });

  it('today is free; a missed door needs feathers', () => {
    const s = adventState([], dec5, rules);
    expect(canOpenDoor(s, 5)).toBe(true);
    expect(canOpenDoor(s, 1)).toBe(false);
    expect(canOpenDoor(s, 6)).toBe(false);
    const rich = adventState(many(dec5 - DAY, 40), dec5, rules);
    expect(canOpenDoor(rich, 1)).toBe(true);
  });

  it('all 24 doors in one December earn Advent Star', () => {
    const ev: PipEvent[] = [];
    for (let door = 1; door <= 24; door++) {
      const ts = new Date(2026, 11, door, 20, 0).getTime();
      ev.push(ans(ts), { v: 1, ts, type: 'advent_opened', year: 2026, door, cost: 0, cardId: 'aws-x', xp: 20 });
    }
    expect(habitStats(ev, rules).adventDoors).toBe(24);
    expect(computeStats(ev, Date.now(), rules).xp).toBeGreaterThan(24 * 20);
    const pip = computePip([...many(new Date(2026, 10, 1).getTime(), 80), ...ev], new Date(2026, 11, 25).getTime(), pipConfig);
    expect(pip.earned.map((e) => e.id)).toContain('advent-star');
  });
});

describe('weekend raids', () => {
  // Monday Nov 30 2026; Saturday Dec 5.
  const mon = new Date(2026, 10, 30, 19, 0).getTime();
  const sat = new Date(2026, 11, 5, 10, 0).getTime();
  const sun = new Date(2026, 11, 6, 10, 0).getTime();
  const nextSat = new Date(2026, 11, 12, 10, 0).getTime();

  it('knows the weekend', () => {
    expect(weekendOf(sat)).toBe('2026-12-05');
    expect(weekendOf(sun)).toBe('2026-12-05');
    expect(weekendOf(mon)).toBeNull();
  });

  it('sets health from your own pace, clamped', () => {
    expect(raidHp([], sat, rules)).toBe(rules.raids.minHp);
    const steady = [0, 1, 2, 3].flatMap((d) => many(mon + d * DAY, 12));
    expect(raidHp(steady, new Date(2026, 11, 5).getTime(), rules)).toBe(Math.round(12 * rules.raids.hpPerActiveDay));
    const binge = [0, 1].flatMap((d) => many(mon + d * DAY, 60));
    expect(raidHp(binge, new Date(2026, 11, 5).getTime(), rules)).toBe(rules.raids.maxHp);
  });

  it('right answers on the weekend are hits; weekday answers are not', () => {
    const week = [0, 1, 2].flatMap((d) => many(mon + d * DAY, 8));
    const s = raidState([...week, ...many(sat, 5)], sat + 10 * MIN, rules, raids, 0)!;
    expect(s.raid.id).toBe(raids[0]!.id);
    expect(s.here).toBe(true);
    expect(s.hp).toBe(Math.round(8 * rules.raids.hpPerActiveDay));
    expect(s.damage).toBe(5);
    expect(s.beaten).toBe(false);
    const won = raidState([...week, ...many(sat, 5), ...many(sun, 3)], sun + 10 * MIN, rules, raids, 0)!;
    expect(won.beaten).toBe(true);
    expect(won.beatenOn).toBe('2026-12-05');
  });

  it('a monster that is not beaten waits, wounded, for the next weekend', () => {
    const week = [0, 1, 2].flatMap((d) => many(mon + d * DAY, 8));
    const ev = [...week, ...many(sat, 4)];
    const tuesday = raidState(ev, mon + 8 * DAY, rules, raids, 0)!;
    expect(tuesday.here).toBe(false);
    expect(tuesday.damage).toBe(4);
    const later = raidState([...ev, ...many(nextSat, 4)], nextSat + 10 * MIN, rules, raids, 0)!;
    expect(later.raid.id).toBe(raids[0]!.id);
    expect(later.damage).toBe(later.hp);
    expect(later.beaten).toBe(true);
  });

  it('one win per weekend; the next monster comes the weekend after', () => {
    const week = [0, 1, 2].flatMap((d) => many(mon + d * DAY, 8));
    const ev: PipEvent[] = [...week, ...many(sat, 8), { v: 1, ts: sat + 9 * MIN, type: 'raid_won', raidId: raids[0]!.id, weekend: '2026-12-05', xp: 50 }];
    const sameDay = raidState([...ev, ...many(sat + 20 * MIN, 20)], sat + 60 * MIN, rules, raids, 0)!;
    expect(sameDay.wonThisWeekend).toBe(true);
    expect(sameDay.beaten).toBe(false);
    expect(sameDay.raid.id).toBe(raids[0]!.id);
    const next = raidState(ev, nextSat, rules, raids, 0)!;
    expect(next.raid.id).toBe(raids[1]!.id);
    expect(next.damage).toBe(0);
    expect(computeStats(ev, nextSat, rules).xp).toBeGreaterThanOrEqual(50);
  });

  it('hits only count once raids have opened', () => {
    expect(raidState(many(sat, 10), sat + 20 * MIN, rules, raids, null)).toBeNull();
    expect(raidState(many(sat, 10), sat + 20 * MIN, rules, raids, sat + 5 * MIN)!.damage).toBe(4);
  });
});

describe('night mode', () => {
  it('turns on from 10 PM until Pip wakes, unless the user chose', () => {
    const at = (h: number) => new Date(2026, 11, 1, h, 30).getTime();
    expect(isNightMode(at(22), rules, 'auto')).toBe(true);
    expect(isNightMode(at(3), rules, 'auto')).toBe(true);
    expect(isNightMode(at(12), rules, 'auto')).toBe(false);
    expect(isNightMode(at(12), rules, 'on')).toBe(true);
    expect(isNightMode(at(23), rules, 'off')).toBe(false);
  });
});

describe('gradual unlocks', () => {
  it('opens card types and screens by level', () => {
    const l1 = openUnlocks(1, [], unlocks);
    expect(lockedTypes(l1, unlocks).has('js_function')).toBe(true);
    // Hands-on cards are open from the start (Stage 6).
    for (const t of ['multiple_choice', 'sql_query', 'spot_the_bug', 'what_does_this_print', 'fill_in', 'sort_it'] as const) {
      expect(lockedTypes(l1, unlocks).has(t)).toBe(false);
    }
    expect(screenOpen('exam', l1, unlocks)).toBe(false);
    const l99 = openUnlocks(99, [], unlocks);
    expect(lockedTypes(l99, unlocks).size).toBe(0);
    expect(screenOpen('teach', l99, unlocks)).toBe(true);
  });

  it('lists what is new until shown, and what comes next', () => {
    expect(pendingUnlocks(3, [], unlocks).map((u) => u.id)).toEqual(['exam-screen', 'listening']);
    const shown: PipEvent[] = [{ v: 1, ts: 1, type: 'feature_unlocked', ids: ['exam-screen', 'listening'] }];
    expect(pendingUnlocks(3, shown, unlocks)).toEqual([]);
    expect(nextUnlock(3, shown, unlocks)?.level).toBe(4);
  });

  it('a found unlock stays open even below its level', () => {
    const ev: PipEvent[] = [{ v: 1, ts: 1, type: 'feature_unlocked', ids: ['live-code'] }];
    expect(lockedTypes(openUnlocks(1, ev, unlocks), unlocks).has('js_function')).toBe(false);
  });
});

describe('your own cards', () => {
  const mc = (over: Partial<UserCard> = {}): UserCard => ({
    id: newUserCardId('sql', 1_700_000_000_000),
    skill: 'sql',
    type: 'multiple_choice',
    difficulty: 2,
    seconds: 10,
    prompt: 'Which clause filters groups?',
    choices: ['WHERE', 'HAVING', 'ORDER BY'],
    answer: 1,
    explanation: 'HAVING runs after GROUP BY.',
    ...over,
  });

  it('checks cards in plain words', () => {
    expect(checkUserCard(mc())).toEqual([]);
    expect(checkUserCard(mc({ choices: ['A'] }))).toContain('Give 2 to 4 answers.');
    expect(checkUserCard(mc({ answer: 7 }))).toContain('Mark the right answer.');
    expect(checkUserCard(mc({ choices: ['a', 'A'] }))).toContain('The answers must differ.');
    expect(checkUserCard(mc({ type: 'fill_in', choices: undefined, answer: undefined, accept: [] }))).toContain('Give at least one accepted answer.');
    expect(checkUserCard(mc({ source: { title: 'x', url: 'ftp://nope' } }))).toHaveLength(1);
  });

  it('become deck cards labelled as yours, outside exam scoring', () => {
    const c = asCard(mc());
    expect(c.tags).toEqual(['mine']);
    expect(c.food).toBe('cracker');
    expect(c.tags.some((t) => t.startsWith('aws-domain'))).toBe(false);
  });

  it('saving again replaces, removing drops, and The Teacher counts cards made', () => {
    const a = mc();
    const b = mc({ id: newUserCardId('sql', 1_700_000_000_001), prompt: 'Second card here?' });
    const ev: PipEvent[] = [
      { v: 1, ts: 1, type: 'card_made', card: a },
      { v: 1, ts: 2, type: 'card_made', card: b },
      { v: 1, ts: 3, type: 'card_made', card: { ...a, prompt: 'Edited prompt?' } },
      { v: 1, ts: 4, type: 'card_removed', cardId: b.id },
    ];
    expect(userCards(ev).map((c) => c.prompt)).toEqual(['Edited prompt?']);
    expect(cardsMade(ev)).toBe(2);
    expect(habitStats(ev, rules).cardsMade).toBe(2);
  });
});

describe('the weekly letter', () => {
  const cfg = { pip: pipConfig, skills, raids, nearest: '3 more croissants to Beret' };
  const lastMon = new Date(2026, 10, 23, 19, 0).getTime();
  const thisMon = new Date(2026, 10, 30, 9, 0).getTime();

  it('sums up last week in Pip’s words, with no guilt', () => {
    const ev = [...many(lastMon - 30 * DAY, 80), ...many(lastMon, 12), ...many(lastMon + DAY, 4, true, 'sql'), ...many(lastMon + 2 * DAY, 2, false, 'french')];
    ev.push({ v: 1, ts: lastMon + 3 * DAY, type: 'trait_unlocked', traitId: 'fluffy' });
    const letter = weeklyLetter(ev, thisMon, cfg)!;
    expect(letter.week).toBe('2026-W48');
    const text = [letter.greeting, ...letter.paragraphs, letter.ps, letter.signoff].join(' ');
    expect(text).toMatch(/12 cloud puffs and 4 table crackers/);
    expect(text).toMatch(/3 days/);
    expect(text).toMatch(/Fluffy/);
    expect(text).toMatch(/croissants to Beret/);
    expect(text).not.toMatch(/you should|don'?t forget|missed you/i);
    // The same letter every time.
    expect(weeklyLetter(ev, thisMon + 5 * 3_600_000, cfg)).toEqual(letter);
  });

  it('mentions a dusty skill as a tease', () => {
    const ev = [...many(lastMon - 40 * DAY, 80, true, 'sql'), ...many(lastMon, 5)];
    const letter = weeklyLetter(ev, thisMon, cfg)!;
    expect(letter.paragraphs.join(' ')).toMatch(/gathering a little dust/);
  });

  it('has nothing to say before the hatch, and is unread until opened', () => {
    expect(weeklyLetter(many(lastMon, 2), thisMon, cfg)).toBeNull();
    const ev = [...many(lastMon, 12)];
    expect(unreadLetter(ev, thisMon, cfg)).not.toBeNull();
    expect(unreadLetter([...ev, { v: 1, ts: thisMon, type: 'letter_read', week: '2026-W48' }], thisMon, cfg)).toBeNull();
    expect(mondayOf(thisMon)).toBe(new Date(2026, 10, 30).getTime());
  });
});
