import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateContent } from '../src/content/validate.ts';
import { cardSchema } from '../src/content/schema.ts';
import { cards } from '../src/content/data.ts';
import { card } from './helpers.ts';

const root = join(import.meta.dirname, '..', 'content');
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

describe('content', () => {
  it('all content files pass the schema', () => {
    const cardFiles = Object.fromEntries(readdirSync(join(root, 'cards')).map((f) => [f, read(join(root, 'cards', f))]));
    const r = validateContent({
      cardFiles,
      rules: read(join(root, 'rules.json')),
      skills: read(join(root, 'skills.json')),
      traits: read(join(root, 'traits.json')),
      lines: read(join(root, 'lines.json')),
      exam: read(join(root, 'exam.json')),
      raids: read(join(root, 'raids.json')),
      unlocks: read(join(root, 'unlocks.json')),
    });
    expect(r.errors).toEqual([]);
    expect(r.cardCount).toBeGreaterThanOrEqual(40);
  });

  it('every skill with cards has at least one easy warm-up card', () => {
    const skills = new Set(cards.map((c) => c.skill));
    for (const s of skills) expect(cards.some((c) => c.skill === s && c.difficulty === 1)).toBe(true);
  });

  it('rejects broken cards', () => {
    const good = { ...card('ok', 'aws', 1), source: { title: 'AWS docs page', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html' } };
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:2'] }).success).toBe(true);
    expect(cardSchema.safeParse({ ...good, tags: [] }).success).toBe(false); // AWS needs a domain tag
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], answer: 5 }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], food: 'pie' }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], difficulty: 6 }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], choices: ['a', 'a'] }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], extra: 1 }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], explanation: 'word '.repeat(45) }).success).toBe(false);
    expect(cardSchema.safeParse({ ...card('x', 'french', 1) }).success).toBe(false); // French needs speak
    expect(cardSchema.safeParse({ ...card('x', 'french', 1), speak: { text: 'oui', lang: 'fr-FR' } }).success).toBe(false); // and a CEFR level
    expect(cardSchema.safeParse({ ...card('x', 'french', 1), speak: { text: 'oui', lang: 'fr-FR' }, tags: ['cefr:b1'] }).success).toBe(true);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], source: { title: 'A blog', url: 'https://example.com/aws' } }).success).toBe(false); // AWS cites AWS docs
  });

  it('checks each card kind has the right fields', () => {
    const base = card('k', 'java', 1);
    const { choices: _c, answer: _a, ...noChoices } = base;
    expect(cardSchema.safeParse(noChoices).success).toBe(false); // a choice card needs choices
    expect(cardSchema.safeParse({ ...noChoices, type: 'fill_in', accept: ['x'] }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, type: 'fill_in', accept: ['x'] }).success).toBe(false); // typed cards don't take choices
    const sql = { dataset: 'shop', starter: '', solution: 'SELECT 1 AS one', ordered: false };
    expect(cardSchema.safeParse({ ...noChoices, id: 'sql-k', skill: 'sql', food: 'cracker', type: 'sql_query', seconds: 120, sql }).success).toBe(true);
    expect(cardSchema.safeParse({ ...noChoices, id: 'sql-k', skill: 'sql', food: 'cracker', type: 'sql_query', seconds: 10, sql }).success).toBe(false); // terminal cards take 20 seconds or more
    expect(cardSchema.safeParse({ ...noChoices, type: 'research_quest' }).success).toBe(false); // quests come from the user's questions
  });
});
