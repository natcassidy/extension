// Plain constants shared by the app and the schema. No Zod here, so importing
// these never pulls the validator into the new-tab bundle.
export const SKILLS = ['java', 'aws', 'sql', 'math', 'french', 'research'] as const;
export const FOODS = ['coffee', 'cloud', 'cracker', 'pie', 'croissant', 'ink'] as const;
export const CARD_TYPES = ['multiple_choice', 'what_does_this_print', 'vocab'] as const;

export type Skill = (typeof SKILLS)[number];
export type Food = (typeof FOODS)[number];

/** Each skill has exactly one food. */
export const FOOD_FOR_SKILL: Record<Skill, Food> = {
  java: 'coffee',
  aws: 'cloud',
  sql: 'cracker',
  math: 'pie',
  french: 'croissant',
  research: 'ink',
};
