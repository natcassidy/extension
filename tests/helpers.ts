import type { Card, Rules } from '../src/content/schema.ts';
import type { PipEvent } from '../src/engine/events.ts';
import rulesJson from '../content/rules.json';

export const rules = rulesJson as Rules;

export function card(id: string, skill: Card['skill'], difficulty: number): Card {
  const food = { java: 'coffee', aws: 'cloud', sql: 'cracker', math: 'pie', french: 'croissant', research: 'ink' } as const;
  return {
    id: `${skill}-${id}`,
    skill,
    type: 'multiple_choice',
    difficulty,
    seconds: 10,
    prompt: 'A test prompt?',
    choices: ['a', 'b', 'c'],
    answer: 0,
    explanation: 'Because it is a test card.',
    food: food[skill],
    tags: [],
    source: { title: 'Test source', url: 'https://example.com' },
  };
}

let nextId = 1;
/** A card with a given size in seconds (and kind-appropriate fields). */
export function sized(id: string, skill: Card['skill'], difficulty: number, seconds: number): Card {
  return { ...card(id, skill, difficulty), seconds };
}

export function answered(c: Card, correct: boolean, ts: number): PipEvent {
  return { id: nextId++, v: 1, ts, type: 'card_answered', cardId: c.id, skill: c.skill, difficulty: c.difficulty, correct, choice: correct ? 0 : 1, ms: 3000 };
}
export function skipped(c: Card, ts: number): PipEvent {
  return { id: nextId++, v: 1, ts, type: 'card_skipped', cardId: c.id, skill: c.skill, difficulty: c.difficulty };
}
