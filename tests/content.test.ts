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
    });
    expect(r.errors).toEqual([]);
    expect(r.cardCount).toBeGreaterThanOrEqual(40);
  });

  it('every skill with cards has at least one easy warm-up card', () => {
    const skills = new Set(cards.map((c) => c.skill));
    for (const s of skills) expect(cards.some((c) => c.skill === s && c.difficulty === 1)).toBe(true);
  });

  it('rejects broken cards', () => {
    const good = card('ok', 'aws', 1);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:2'] }).success).toBe(true);
    expect(cardSchema.safeParse({ ...good, tags: [] }).success).toBe(false); // AWS needs a domain tag
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], answer: 5 }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], food: 'pie' }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], difficulty: 6 }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], choices: ['a', 'a'] }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], extra: 1 }).success).toBe(false);
    expect(cardSchema.safeParse({ ...good, tags: ['aws-domain:1'], explanation: 'word '.repeat(45) }).success).toBe(false);
    expect(cardSchema.safeParse({ ...card('x', 'french', 1) }).success).toBe(false); // French needs speak
  });
});
