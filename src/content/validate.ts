// Shared content validation, used by the CLI validator and the unit tests.
import {
  bossesFileSchema,
  raidsFileSchema,
  unlocksFileSchema,
  lootFileSchema,
  questsFileSchema,
  speciesFileSchema,
  cardFileSchema,
  examFileSchema,
  linesFileSchema,
  rulesSchema,
  skillsFileSchema,
  traitsFileSchema,
  SKILLS,
  type Card,
  type Line,
} from './schema.ts';
import { LINE_SITUATIONS, VOICES } from './constants.ts';

/** Situations that need at least 10 variants so lines don't repeat too soon. */
const MANY_VARIANTS = ['greeting', 'hungry', 'win', 'miss', 'late_night', 'wake', 'chirp'] as const;
const MAX_WORDS = 11; // "under 12 words"
/** Pillars 4 and 5: curiosity, not obligation; no guilt. */
const BANNED = [/\byou should\b/i, /\bdon'?t forget\b/i, /\byou must\b/i, /\bwhere were you\b/i, /\bmissed you\b/i, /\babandon/i, /\blonely\b/i];

export interface ValidationResult {
  errors: string[];
  cardCount: number;
  summary: string;
}

export function validateContent(input: {
  cardFiles: Record<string, unknown>;
  rules: unknown;
  skills: unknown;
  traits?: unknown;
  lines?: unknown;
  exam?: unknown;
  species?: unknown;
  loot?: unknown;
  quests?: unknown;
  bosses?: unknown;
  raids?: unknown;
  unlocks?: unknown;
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

  if (input.exam !== undefined) {
    const exam = examFileSchema.safeParse(input.exam);
    if (!exam.success) for (const issue of exam.error.issues) errors.push(`exam.json: ${issue.path.join('.')}: ${issue.message}`);
  }

  const prompts = new Map<string, string>();
  for (const c of cards) {
    const key = `${c.prompt}\u0000${c.code?.text ?? ''}\u0000${c.speak?.text ?? ''}`;
    if (prompts.has(key)) errors.push(`cards "${prompts.get(key)}" and "${c.id}" ask the same thing`);
    prompts.set(key, c.id);
  }

  // The French track opens with a placement: at least two cards per level.
  if (cards.some((c) => c.skill === 'french')) {
    for (const level of ['a2', 'b1', 'b2']) {
      const n = cards.filter((c) => c.skill === 'french' && c.tags.includes('placement') && c.tags.includes(`cefr:${level}`)).length;
      if (n < 2) errors.push(`French placement needs at least 2 cards tagged cefr:${level} and placement (has ${n})`);
    }
  }

  const simple: [string, unknown, { safeParse: (d: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } } }][] = [
    ['species.json', input.species, speciesFileSchema],
    ['loot.json', input.loot, lootFileSchema],
    ['quests.json', input.quests, questsFileSchema],
    ['bosses.json', input.bosses, bossesFileSchema],
    ['raids.json', input.raids, raidsFileSchema],
    ['unlocks.json', input.unlocks, unlocksFileSchema],
  ];
  for (const [file, data, schema] of simple) {
    if (data === undefined) continue;
    const r = schema.safeParse(data);
    if (!r.success) for (const issue of r.error!.issues) errors.push(`${file}: ${issue.path.map(String).join('.')}: ${issue.message}`);
  }
  if (input.bosses !== undefined) {
    const r = bossesFileSchema.safeParse(input.bosses);
    if (r.success) {
      for (const b of r.data.bosses) {
        const n = cards.filter((c) => c.skill === b.skill && b.types.includes(c.type)).length;
        if (n < b.count) errors.push(`bosses.json: ${b.id} needs ${b.count} cards of its types, there are ${n}`);
      }
    }
  }

  if (input.raids !== undefined) {
    const r = raidsFileSchema.safeParse(input.raids);
    if (r.success && new Set(r.data.raids.map((x) => x.id)).size !== r.data.raids.length) errors.push('raids.json: raid ids must be unique');
  }
  if (input.unlocks !== undefined) {
    const r = unlocksFileSchema.safeParse(input.unlocks);
    if (r.success) {
      const types = r.data.unlocks.flatMap((u) => u.types ?? []);
      if (new Set(types).size !== types.length) errors.push('unlocks.json: a card type is unlocked twice');
      // Pillar 2: the very first cards need an easy, always-open type for every skill with cards.
      for (const skill of SKILLS) {
        const own = cards.filter((c) => c.skill === skill);
        if (own.length > 0 && !own.some((c) => !types.includes(c.type) && c.difficulty <= 2)) {
          errors.push(`unlocks.json: ${skill} has no easy card of a type open from level 1`);
        }
      }
    }
  }

  if (input.traits !== undefined) errors.push(...validateTraits(input.traits));
  if (input.lines !== undefined) errors.push(...validateLines(input.lines));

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

export function validateTraits(data: unknown): string[] {
  const errors: string[] = [];
  const parsed = traitsFileSchema.safeParse(data);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.push(`traits.json: ${issue.path.join('.')}: ${issue.message}`);
    return errors;
  }
  const ids = new Set<string>();
  for (const t of parsed.data.traits) {
    if (ids.has(t.id)) errors.push(`traits.json: duplicate trait id "${t.id}"`);
    ids.add(t.id);
    if (t.family === 'skill') {
      if (!t.skill || !t.tier) {
        errors.push(`traits.json: ${t.id}: skill traits need a skill and a tier`);
        continue;
      }
      const w = t.when as { tier?: Record<string, number> };
      if (!w.tier || w.tier[t.skill] !== t.tier || Object.keys(w.tier).length !== 1) {
        errors.push(`traits.json: ${t.id}: a tier ${t.tier} ${t.skill} trait should unlock at {"tier":{"${t.skill}":${t.tier}}}`);
      }
    }
  }
  return errors;
}

export function lineText(line: Line): string {
  return typeof line === 'string' ? line : line.text;
}

export function validateLines(data: unknown): string[] {
  const errors: string[] = [];
  const parsed = linesFileSchema.safeParse(data);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.push(`lines.json: ${issue.path.join('.')}: ${issue.message}`);
    return errors;
  }
  const lines = parsed.data.lines;
  for (const v of VOICES) {
    if (v === 'chatty') continue; // Chatty is the everyday library above.
    const lib = parsed.data.voices?.[v];
    for (const sit of ['greeting', 'win', 'miss'] as const) {
      const list = lib?.[sit] ?? [];
      if (list.length < 10) errors.push(`lines.json: voice "${v}" has ${list.length} ${sit} lines; write at least 10`);
      checkList(`${v}.${sit}`, list, errors, v === 'bilingue');
    }
  }
  for (const s of LINE_SITUATIONS) {
    if (!lines[s]) errors.push(`lines.json: missing situation "${s}"`);
  }
  for (const s of MANY_VARIANTS) {
    const n = lines[s]?.length ?? 0;
    if (n < 10) errors.push(`lines.json: "${s}" has ${n} lines; write at least 10`);
  }
  const french = (lines.bonjour_morning?.length ?? 0) + (lines.bonjour_afternoon?.length ?? 0) + (lines.bonjour_evening?.length ?? 0);
  if (french < 10) errors.push(`lines.json: the Bonjour greetings have ${french} lines; write at least 10`);
  for (const [situation, list] of Object.entries(lines)) checkList(situation, list ?? [], errors, situation.startsWith('bonjour_'));
  return errors;
}

function checkList(situation: string, list: readonly Line[], errors: string[], french: boolean): void {
  const seen = new Set<string>();
  for (const line of list) {
    const text = lineText(line);
    const words = text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    if (words > MAX_WORDS) errors.push(`lines.json: ${situation}: "${text}" has ${words} words; keep it under 12`);
    for (const b of BANNED) if (b.test(text)) errors.push(`lines.json: ${situation}: "${text}" sounds like pressure or guilt`);
    if (seen.has(text)) errors.push(`lines.json: ${situation}: duplicate line "${text}"`);
    seen.add(text);
    if (french && typeof line === 'string') errors.push(`lines.json: ${situation}: French lines need an English hint ({"text","en"})`);
  }
}
