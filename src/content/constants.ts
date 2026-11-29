// Plain constants shared by the app and the schema. No Zod here, so importing
// these never pulls the validator into the new-tab bundle.
export const SKILLS = ['java', 'aws', 'sql', 'math', 'french', 'research'] as const;
export const FOODS = ['coffee', 'cloud', 'cracker', 'pie', 'croissant', 'ink'] as const;
export const CARD_TYPES = ['multiple_choice', 'what_does_this_print', 'vocab'] as const;

/** Pip's growth stages in order. Adult species and legendary forms arrive in Stage 4. */
export const STAGES = ['egg', 'hatchling', 'fledgling', 'songbird'] as const;

/**
 * Trait slots in drawing order, back to front. 'base' is the bird itself and
 * is not a trait slot. 'voice' traits change what Pip says and have no art.
 */
export const SLOT_ORDER = ['aura', 'tail', 'base', 'plumage', 'feet', 'neck', 'face', 'head', 'held', 'floating'] as const;
export const SLOTS = ['aura', 'tail', 'plumage', 'feet', 'neck', 'face', 'head', 'held', 'floating', 'voice'] as const;

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;

/** Situations Pip has lines for. See content/lines.json. */
export const LINE_SITUATIONS = [
  'greeting',
  'hungry',
  'win',
  'miss',
  'late_night',
  'wake',
  'chirp',
  'hatch',
  'trait',
  'grow',
  'bonjour_morning',
  'bonjour_afternoon',
  'bonjour_evening',
] as const;

export type Skill = (typeof SKILLS)[number];
export type Food = (typeof FOODS)[number];
export type Stage = (typeof STAGES)[number];
export type Slot = (typeof SLOTS)[number];
export type Rarity = (typeof RARITIES)[number];
export type LineSituation = (typeof LINE_SITUATIONS)[number];

/** Each skill has exactly one food. */
export const FOOD_FOR_SKILL: Record<Skill, Food> = {
  java: 'coffee',
  aws: 'cloud',
  sql: 'cracker',
  math: 'pie',
  french: 'croissant',
  research: 'ink',
};

export const SKILL_FOR_FOOD = Object.fromEntries(Object.entries(FOOD_FOR_SKILL).map(([s, f]) => [f, s])) as Record<
  Food,
  Skill
>;
