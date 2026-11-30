// Stage 6: hands-on formats. Typed numbers, click-the-line and sort cards,
// the card mix, and the SQL terminal's pure parts.
import { describe, expect, it } from 'vitest';
import { cardSchema, type Card } from '../src/content/schema.ts';
import { KIND_OF_TYPE } from '../src/content/constants.ts';
import { cards } from '../src/content/data.ts';
import { checkTyped, parseNumber } from '../src/engine/typed.ts';
import { mixed, pickNextCard } from '../src/engine/picker.ts';
import { seededRng } from '../src/engine/rng.ts';
import { emptySession, sessionState } from '../src/engine/stats.ts';
import type { PipEvent } from '../src/engine/events.ts';
import { boxTable, complete, parseDot } from '../src/engine/terminal.ts';
import { sortSlack } from '../src/ui/SortAnswer.tsx';
import { card, rules } from './helpers.ts';

const { choices: _c, answer: _a, ...plain } = card('k', 'java', 2);

describe('typed answers', () => {
  it('reads numbers the way people type them', () => {
    expect(parseNumber('2.5')).toBe(2.5);
    expect(parseNumber('2,5')).toBe(2.5);
    expect(parseNumber('2.5 %')).toBe(2.5);
    expect(parseNumber('~40')).toBe(40);
    expect(parseNumber('1,000')).toBe(1000);
    expect(parseNumber('-3')).toBe(-3);
    expect(parseNumber('about 3')).toBe(3);
    expect(parseNumber('1/4')).toBe(0.25);
    expect(parseNumber('three')).toBeNull();
  });

  it('accepts a number within the tolerance', () => {
    expect(checkTyped('2', ['2.5'], { tolerance: 1 }).correct).toBe(true);
    expect(checkTyped('3.5%', ['2.5'], { tolerance: 1 }).correct).toBe(true);
    expect(checkTyped('4', ['2.5'], { tolerance: 1 }).correct).toBe(false);
    expect(checkTyped('two', ['2.5'], { tolerance: 1 }).correct).toBe(false);
  });

  it('forgives a typo in a name, but only when asked', () => {
    expect(checkTyped('Gaurdduty', ['Amazon GuardDuty', 'GuardDuty'], { typos: true })).toMatchObject({ correct: true, exact: false });
    expect(checkTyped('Gaurdduty', ['GuardDuty'])).toMatchObject({ correct: false });
    expect(checkTyped('SNS', ['SQS'], { typos: true }).correct).toBe(false); // short names must be exact
    expect(checkTyped('Inspector', ['GuardDuty'], { typos: true }).correct).toBe(false);
    expect(checkTyped('Amazon ECS', ['Amazon EKS'], { typos: true }).correct).toBe(false); // a different service, one letter apart
    expect(checkTyped('Pilot lite', ['Pilot light'], { typos: true }).correct).toBe(false); // two typos in a 5-letter word
    expect(checkTyped('Transit Gatway', ['Transit Gateway'], { typos: true }).correct).toBe(true);
    expect(checkTyped('Guard Duty', ['GuardDuty'], { typos: true }).correct).toBe(true);
  });

  it('ignores punctuation in dictation, but still notices accents', () => {
    const loose = { loosePunctuation: true };
    expect(checkTyped("L'addition s'il vous plait", ["L'addition, s'il vous plaît."], loose)).toMatchObject({ correct: true, exact: false });
    expect(checkTyped('Il est quelle heure?', ['Il est quelle heure ?'], loose)).toMatchObject({ correct: true, exact: true });
    expect(checkTyped('Il est quelle heure', ['Il est quelle heure ?'])).toMatchObject({ correct: false });
    expect(checkTyped('Il est tard', ['Il est quelle heure ?'], loose).correct).toBe(false);
  });

  it('ignores spacing inside brackets and around = when matching output', () => {
    expect(checkTyped('[1,3]', ['[1, 3]']).correct).toBe(true);
    expect(checkTyped('{a=1, b=2}', ['{a=1,b=2}']).correct).toBe(true);
    expect(checkTyped('[1, 2]', ['[1, 3]']).correct).toBe(false);
  });
});

describe('new card kinds in the schema', () => {
  const code = { language: 'java' as const, text: 'int a = 1;\nint b = a / 0;\nreturn b;' };

  it('checks click-the-line cards', () => {
    const ok = { ...plain, type: 'spot_the_bug', code, lines: [2] };
    expect(cardSchema.safeParse(ok).success).toBe(true);
    expect(cardSchema.safeParse({ ...ok, lines: [4] }).success).toBe(false); // out of range
    expect(cardSchema.safeParse({ ...ok, code: undefined }).success).toBe(false); // needs code
    expect(cardSchema.safeParse({ ...ok, code: { language: 'java', text: 'a;\nb;' } }).success).toBe(false); // too short to choose
  });

  it('checks sort cards', () => {
    const sort = { buckets: ['Global', 'Regional'], items: [{ text: 'IAM', bucket: 0 }, { text: 'VPC', bucket: 1 }, { text: 'Route 53', bucket: 0 }] };
    const ok = { ...plain, type: 'sort_it', sort };
    expect(cardSchema.safeParse(ok).success).toBe(true);
    expect(cardSchema.safeParse({ ...ok, sort: { ...sort, items: sort.items.map((i) => ({ ...i, bucket: 0 })) } }).success).toBe(false); // one bucket only
    expect(cardSchema.safeParse({ ...ok, sort: { ...sort, items: [...sort.items, { text: 'S3', bucket: 2 }] } }).success).toBe(false); // no bucket 2
  });

  it('checks numeric tolerances', () => {
    expect(cardSchema.safeParse({ ...plain, id: 'java-k', type: 'estimate', accept: ['2.5'], tolerance: 1 }).success).toBe(true);
    expect(cardSchema.safeParse({ ...plain, type: 'estimate', accept: ['about two'], tolerance: 1 }).success).toBe(false);
  });

  it('lets short terminal cards in, from 20 seconds', () => {
    const sql = { dataset: 'shop', starter: '', solution: 'SELECT 1 AS one', ordered: false };
    const t = { ...plain, id: 'sql-k', skill: 'sql', food: 'cracker', type: 'sql_query', sql };
    expect(cardSchema.safeParse({ ...t, seconds: 30 }).success).toBe(true);
    expect(cardSchema.safeParse({ ...t, seconds: 10 }).success).toBe(false);
  });

  it('allows one slip in a sort of six or more', () => {
    expect(sortSlack(5)).toBe(0);
    expect(sortSlack(6)).toBe(1);
  });
});

describe('card mix', () => {
  const choice = (id: string): Card => card(id, 'java', 1);
  const typed = (id: string): Card => ({ ...card(id, 'java', 1), type: 'fill_in', choices: undefined, answer: undefined, accept: ['x'] });
  const line = (id: string): Card => ({ ...card(id, 'java', 1), type: 'spot_the_bug', choices: undefined, answer: undefined, code: { language: 'java', text: 'a\nb\nc' }, lines: [2] });
  const pool = [choice('c1'), choice('c2'), typed('t1'), line('l1')];
  const answeredAs = (c: Card, ts: number): PipEvent => ({ id: ts, v: 1, ts, type: 'card_answered', cardId: c.id, skill: c.skill, difficulty: 1, correct: true, choice: 0, ms: 2000, cardType: c.type });

  it('opens a session with a one-keypress card', () => {
    const first = mixed(pool, emptySession(rules), rules);
    expect(first.every((c) => ['choice', 'line', 'sort'].includes(KIND_OF_TYPE[c.type]))).toBe(true);
    expect(first.some((c) => c.type === 'fill_in')).toBe(false);
  });

  it('keeps choice cards to a small share of a session', () => {
    const s = sessionState([answeredAs(choice('c1'), 1000)], 2000, rules);
    expect(s.choices).toBe(1);
    expect(mixed(pool, s, rules).some((c) => KIND_OF_TYPE[c.type] === 'choice')).toBe(false);
  });

  it('lets a choice card through when nothing else is left', () => {
    const s = sessionState([answeredAs(choice('c1'), 1000)], 2000, rules);
    expect(mixed([choice('c2')], s, rules).length).toBe(1);
  });

  it('holds the real deck to about one choice card in five over a long session', () => {
    const rng = seededRng(7);
    const events: PipEvent[] = [];
    let t = 1_000_000;
    let picked = 0;
    let choices = 0;
    for (let i = 0; i < 60; i++) {
      const s = sessionState(events, t, rules);
      const c = pickNextCard({ cards, session: s, priority: rules.defaultPriority, rules, rng });
      if (!c) break;
      picked += 1;
      if (KIND_OF_TYPE[c.type] === 'choice') choices += 1;
      events.push(answeredAs(c, t));
      t += 30_000;
    }
    expect(picked).toBe(60);
    expect(choices / picked).toBeLessThanOrEqual(rules.mix.choiceMaxShare + 0.02);
  });
});

describe('SQL terminal', () => {
  it('draws results as an ASCII table, numbers right-aligned', () => {
    const out = boxTable({ columns: ['name', 'n'], rows: [['Ada', 3], ['Ben', 12]] });
    expect(out).toBe(['+------+----+', '| name | n  |', '+------+----+', '| Ada  |  3 |', '| Ben  | 12 |', '+------+----+', '2 rows'].join('\n'));
  });

  it('cuts long results and says how many rows were left out', () => {
    const rows = Array.from({ length: 20 }, (_, i) => [i]);
    expect(boxTable({ columns: ['i'], rows }, 15)).toContain('… 5 more rows (20 in all)');
    expect(boxTable({ columns: ['x'], rows: [[null]] })).toContain('NULL');
  });

  it('parses dot commands', () => {
    expect(parseDot('.tables')).toEqual({ cmd: 'tables' });
    expect(parseDot('.schema orders')).toEqual({ cmd: 'schema', table: 'orders' });
    expect(parseDot('.schema')).toEqual({ cmd: 'schema', table: null });
    expect(parseDot('.nope')).toEqual({ cmd: 'unknown', name: 'nope' });
    expect(parseDot('SELECT 1')).toBeNull();
  });

  it('completes table names, columns and keywords', () => {
    const names = ['customers', 'categories', 'orders', 'order_items', 'customer_id'];
    expect(complete('SELECT * FROM ord', 17, names)).toEqual({ value: 'SELECT * FROM order', caret: 19, options: ['order by', 'order_items', 'orders'] });
    expect(complete('SELECT * FROM orders o JOIN cust', 32, names).options).toEqual(['customer_id', 'customers']);
    expect(complete('sel', 3, names)).toEqual({ value: 'select ', caret: 7, options: [] });
    expect(complete('SELECT o.cust', 13, names).value).toBe('SELECT o.customer');
    expect(complete('SELECT 1', 8, names).options).toEqual([]);
  });
});
