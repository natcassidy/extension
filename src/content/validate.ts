// Shared content validation, used by the CLI validator and the unit tests.
import { cardFileSchema, rulesSchema, skillsFileSchema, SKILLS, type Card } from './schema.ts';

export interface ValidationResult {
  errors: string[];
  cardCount: number;
  summary: string;
}

export function validateContent(input: {
  cardFiles: Record<string, unknown>;
  rules: unknown;
  skills: unknown;
}): ValidationResult {
  const errors: string[] = [];
  const cards: Card[] = [];

  for (const [file, data] of Object.entries(input.cardFiles)) {
    const parsed = cardFileSchema.safeParse(data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${file}: ${formatPath(issue.path, data)}: ${issue.message}`);
      }
      continue;
    }
    cards.push(...parsed.data.cards);
  }

  const seen = new Set<string>();
  for (const c of cards) {
    if (seen.has(c.id)) errors.push(`duplicate card id "${c.id}"`);
    seen.add(c.id);
  }

  const rules = rulesSchema.safeParse(input.rules);
  if (!rules.success) {
    for (const issue of rules.error.issues) errors.push(`rules.json: ${issue.path.join('.')}: ${issue.message}`);
  }

  const skills = skillsFileSchema.safeParse(input.skills);
  if (!skills.success) {
    for (const issue of skills.error.issues) errors.push(`skills.json: ${issue.path.join('.')}: ${issue.message}`);
  } else {
    const ids = skills.data.skills.map((s) => s.id).sort();
    if (ids.join() !== [...SKILLS].sort().join()) errors.push('skills.json must list each skill exactly once');
  }

  // The warm-up ramp needs an easy card to open with.
  if (cards.length > 0 && !cards.some((c) => c.difficulty === 1)) {
    errors.push('at least one difficulty-1 card is needed for the warm-up ramp');
  }

  const counts = new Map<string, number>();
  for (const c of cards) counts.set(c.skill, (counts.get(c.skill) ?? 0) + 1);
  const summary = [...counts].map(([s, n]) => `${s} ${n}`).join(', ');

  return { errors, cardCount: cards.length, summary };
}

function formatPath(path: PropertyKey[], data: unknown): string {
  // Prefer "cards[3] (aws-some-id).field" so authors can find the card fast.
  if (path[0] === 'cards' && typeof path[1] === 'number') {
    const card = (data as { cards?: { id?: string }[] }).cards?.[path[1]];
    const rest = path.slice(2).join('.');
    return `cards[${path[1]}]${card?.id ? ` (${card.id})` : ''}${rest ? `.${rest}` : ''}`;
  }
  return path.map(String).join('.') || '(root)';
}
