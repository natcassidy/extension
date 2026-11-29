// Validates every content file against its schema. Runs in CI and before each build.
// Usage: node --experimental-strip-types scripts/validate-cards.ts
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateContent } from '../src/content/validate.ts';

const root = join(import.meta.dirname, '..', 'content');
const cardDir = join(root, 'cards');
const read = (p: string): unknown => JSON.parse(readFileSync(p, 'utf8'));

const cardFiles = Object.fromEntries(
  readdirSync(cardDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f, read(join(cardDir, f))]),
);

const result = validateContent({
  cardFiles,
  rules: read(join(root, 'rules.json')),
  skills: read(join(root, 'skills.json')),
  traits: read(join(root, 'traits.json')),
  lines: read(join(root, 'lines.json')),
  exam: read(join(root, 'exam.json')),
  species: read(join(root, 'species.json')),
  loot: read(join(root, 'loot.json')),
  quests: read(join(root, 'quests.json')),
  bosses: read(join(root, 'bosses.json')),
  raids: read(join(root, 'raids.json')),
  unlocks: read(join(root, 'unlocks.json')),
});

if (result.errors.length > 0) {
  console.error(`Content validation failed with ${result.errors.length} error(s):`);
  for (const e of result.errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`Content OK: ${result.cardCount} cards (${result.summary}), traits and lines.`);
