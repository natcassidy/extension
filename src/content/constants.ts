// Plain constants shared by the app and the schema. No Zod here, so importing
// these never pulls the validator into the new-tab bundle.
export const SKILLS = ['java', 'aws', 'sql', 'math', 'french', 'research'] as const;
export const FOODS = ['coffee', 'cloud', 'cracker', 'pie', 'croissant', 'ink'] as const;
export const CARD_TYPES = [
  'multiple_choice',
  'what_does_this_print',
  'vocab',
  'spot_the_bug',
  'scenario',
  'lookalike',
  'listening',
  'dialogue',
  'estimate',
  'fill_in',
  'conjugation',
  'sql_query',
  'js_function',
  'research_quest',
  'craft',
  'name_it',
  'sort_it',
  'lightning',
] as const;

/**
 * How a card is answered. 'choice': pick one of 2-4 answers (options hidden
 * until you've thought of yours, except on a session's first card). 'typed':
 * type a short answer or a number. 'line': click the faulty line of code.
 * 'sort': put items into buckets one keypress at a time. 'sql' and 'js': live
 * code checked by a runner. 'quest': a research quest, logged rather than
 * graded. 'craft': pick the tiles that build an architecture.
 */
export type CardKind = 'choice' | 'typed' | 'line' | 'sort' | 'sql' | 'js' | 'quest' | 'craft';
export const KIND_OF_TYPE: Record<(typeof CARD_TYPES)[number], CardKind> = {
  multiple_choice: 'choice',
  what_does_this_print: 'typed',
  vocab: 'typed',
  spot_the_bug: 'line',
  scenario: 'choice',
  lookalike: 'choice',
  listening: 'typed',
  dialogue: 'choice',
  estimate: 'typed',
  fill_in: 'typed',
  conjugation: 'typed',
  sql_query: 'sql',
  js_function: 'js',
  research_quest: 'quest',
  craft: 'craft',
  name_it: 'typed',
  sort_it: 'sort',
  lightning: 'sort',
};

/** Kinds answered with a single click or keypress: a session's first card is one of these (pillar 1). */
export const ONE_KEY_KINDS: readonly CardKind[] = ['choice', 'line', 'sort'];

/** Card sizes: a 10-second form, about a minute, or 3 to 10 minutes. */
export type CardSize = 'tiny' | 'short' | 'long';

/** French levels used by the reactivation track (CEFR). */
export const FRENCH_LEVELS = ['a2', 'b1', 'b2'] as const;
export type FrenchLevel = (typeof FRENCH_LEVELS)[number];

/** Pip's growth stages in order. Adults moult into a species; legendary forms are traits. */
export const STAGES = ['egg', 'hatchling', 'fledgling', 'songbird', 'adult'] as const;

/** The seven adult species. */
export const SPECIES = ['swift', 'heron', 'crow', 'woodpecker', 'parrot', 'owl', 'kingfisher'] as const;

/**
 * Trait slots in drawing order, back to front. 'base' is the bird itself and
 * is not a trait slot. 'voice' traits change what Pip says and have no art.
 * 'colour' traits recolour the bird; 'nest' traits sit beside the nest.
 */
export const SLOT_ORDER = ['aura', 'tail', 'base', 'plumage', 'feet', 'neck', 'face', 'head', 'held', 'floating'] as const;
export const SLOTS = ['aura', 'tail', 'plumage', 'feet', 'neck', 'face', 'head', 'held', 'floating', 'voice', 'nest', 'colour'] as const;

/** Trait families, in the order the journal lists them. */
export const FAMILIES = ['skill', 'life', 'pair', 'grand', 'habit', 'voice', 'nest', 'rare', 'seasonal'] as const;

/** Life-win buttons. Each feeds Pip a berry of its own colour. */
export const LIFE_WINS = ['video', 'code', 'reading'] as const;

/** Personality voices (the 'voice' slot). Chatty is Pip's everyday voice. */
export const VOICES = ['chatty', 'punny', 'philosophical', 'dramatic', 'calm', 'cheeky', 'nerdy', 'bilingue'] as const;

/**
 * Counters the engine computes from the event log, for {"stat": …} trait
 * conditions. See src/engine/habits.ts for what each one counts.
 */
export const STATS = [
  'activeDays',
  'earlyDays',
  'nightDays',
  'lunchDays',
  'fastCorrect',
  'bestCombo',
  'combos8',
  'weekends',
  'steadyWindow',
  'comebacks',
  'bestSitting',
  'typesInDay',
  'tollCards',
  'tollVisits',
  'bugsSolved',
  'bestCleanRun',
  'longFinished',
  'warmupCards',
  'researchQuests',
  'lateSessions',
  'punsLaughed',
  'bossesBeaten',
  'bossNoHints',
  'practiceBeaten',
  'goldenFeathers',
  'shinyRolls',
  'cardsMade',
  'adventDoors',
  'midnightCards',
  'decemberCards',
  'newYearCards',
  'aprilBest',
  'julyBest',
  'octoberBest',
  'halloweenCards',
  'hatchdayCards',
  'examPassed',
  'life:video',
  'life:code',
  'life:reading',
  'life:published',
] as const;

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
  'pun',
  'story',
  'moult',
] as const;

export type Skill = (typeof SKILLS)[number];
export type Food = (typeof FOODS)[number];
export type Stage = (typeof STAGES)[number];
export type Slot = (typeof SLOTS)[number];
export type Rarity = (typeof RARITIES)[number];
export type LineSituation = (typeof LINE_SITUATIONS)[number];
export type Species = (typeof SPECIES)[number];
export type Family = (typeof FAMILIES)[number];
export type LifeWin = (typeof LIFE_WINS)[number];
export type Voice = (typeof VOICES)[number];
export type StatName = (typeof STATS)[number];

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
