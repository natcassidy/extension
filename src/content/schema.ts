// Card and content schemas. Used by the CI validator (scripts/validate-cards.ts)
// and the unit tests. The app imports only the inferred *types*, so Zod never
// ends up in the new-tab bundle.
import { z } from 'zod';

import {
  CARD_TYPES,
  FOODS,
  FOOD_FOR_SKILL,
  LINE_SITUATIONS,
  RARITIES,
  SKILLS,
  SLOTS,
  STAGES,
  type Food,
  type LineSituation,
  type Rarity,
  type Skill,
  type Slot,
  type Stage,
} from './constants.ts';

export { CARD_TYPES, FOODS, FOOD_FOR_SKILL, SKILLS, STAGES, SLOTS };

const source = z.object({
  title: z.string().min(3),
  url: z.url({ protocol: /^https$/ }),
});

export const cardSchema = z
  .object({
    id: z.string().regex(/^[a-z]+-[a-z0-9-]+$/, 'id must look like "skill-some-slug"'),
    skill: z.enum(SKILLS),
    type: z.enum(CARD_TYPES),
    difficulty: z.number().int().min(1).max(5),
    /** Honest time estimate in seconds: 10 s, about a minute, or 3 to 10 minutes. */
    seconds: z.number().int().min(5).max(600),
    prompt: z.string().min(5).max(220),
    /** Optional code shown under the prompt, verbatim. */
    code: z
      .object({
        language: z.enum(['java', 'sql', 'javascript', 'text']),
        text: z.string().min(1).max(600),
      })
      .optional(),
    /** Text read aloud by the speech button (French cards). */
    speak: z.object({ text: z.string().min(1), lang: z.string().min(2) }).optional(),
    choices: z.array(z.string().min(1).max(120)).min(2).max(4),
    /** Index into choices of the correct answer. */
    answer: z.number().int().min(0),
    /** Shown after answering, right or wrong. Under 40 words. */
    explanation: z.string().min(10),
    food: z.enum(FOODS),
    tags: z.array(z.string().regex(/^[a-z0-9:-]+$/)).default([]),
    source,
  })
  .strict()
  .superRefine((card, ctx) => {
    if (card.answer >= card.choices.length) {
      ctx.addIssue({ code: 'custom', path: ['answer'], message: 'answer index is out of range' });
    }
    if (new Set(card.choices.map((c) => c.trim())).size !== card.choices.length) {
      ctx.addIssue({ code: 'custom', path: ['choices'], message: 'choices must be distinct' });
    }
    if (card.food !== FOOD_FOR_SKILL[card.skill]) {
      ctx.addIssue({
        code: 'custom',
        path: ['food'],
        message: `skill "${card.skill}" eats "${FOOD_FOR_SKILL[card.skill]}", not "${card.food}"`,
      });
    }
    const words = card.explanation.trim().split(/\s+/).length;
    if (words >= 40) {
      ctx.addIssue({ code: 'custom', path: ['explanation'], message: `explanation has ${words} words; keep it under 40` });
    }
    if (!card.id.startsWith(`${card.skill}-`)) {
      ctx.addIssue({ code: 'custom', path: ['id'], message: `id must start with "${card.skill}-"` });
    }
    if (card.skill === 'french' && !card.speak) {
      ctx.addIssue({ code: 'custom', path: ['speak'], message: 'French cards need a speak entry' });
    }
    if (card.skill === 'aws' && !card.tags.some((t) => /^aws-domain:[1-4]$/.test(t))) {
      ctx.addIssue({ code: 'custom', path: ['tags'], message: 'AWS cards need an aws-domain:1..4 tag' });
    }
  });

export const cardFileSchema = z.object({ cards: z.array(cardSchema).min(1) }).strict();

export type Card = z.infer<typeof cardSchema>;
export type { Food, LineSituation, Rarity, Skill, Slot, Stage } from './constants.ts';
export type CardType = (typeof CARD_TYPES)[number];

const priority = z.enum(['main', 'steady', 'treat']);

export const rulesSchema = z
  .object({
    sessionGapMinutes: z.number().positive(),
    xp: z.object({
      correctBase: z.number().int().nonnegative(),
      correctPerDifficulty: z.number().int().nonnegative(),
      wrong: z.number().int().nonnegative(),
    }),
    levels: z.object({ firstLevelXp: z.number().int().positive(), growth: z.number().min(1) }),
    priorityWeights: z.record(priority, z.number().nonnegative()),
    defaultPriority: z.record(z.enum(SKILLS), priority),
    warmup: z.object({
      start: z.number().int().min(1).max(5),
      max: z.number().int().min(1).max(5),
      stepUpOnCorrect: z.number().int().nonnegative(),
      stepDownOnWrong: z.number().int().nonnegative(),
    }),
    egg: z.object({ cracksToHatch: z.number().int().positive(), captions: z.array(z.string().min(1)).min(2) }),
    /** Reps needed for each stage after the egg (hatching uses egg.cracksToHatch). */
    growth: z.object({ fledgling: z.number().int().positive(), songbird: z.number().int().positive() }).strict(),
    /** Food needed for skill tiers 1..4. */
    tiers: z.array(z.number().int().positive()).length(4),
    /** No trait shows before this stage (the plan: hatchlings have no traits yet). */
    traitsFromStage: z.enum(STAGES),
    day: z
      .object({
        wakeHour: z.number().int().min(0).max(23),
        sleepHour: z.number().int().min(1).max(24),
        lateNightHour: z.number().int().min(0).max(24),
      })
      .strict(),
    hunger: z
      .object({
        start: z.number().min(0).max(100),
        perCorrect: z.number().nonnegative(),
        perMiss: z.number().nonnegative(),
        lossPerWakingHour: z.number().nonnegative(),
        hungryBelow: z.number().min(0).max(100),
      })
      .strict(),
    mood: z
      .object({
        /** Pip naps after this long without a card in waking hours... */
        napAfterMinutes: z.number().positive(),
        /** ...and sooner at night. */
        nightNapAfterMinutes: z.number().positive(),
        /** How long Pip stays visibly happy after a win or waking up. */
        happyMinutes: z.number().positive(),
      })
      .strict(),
    freshness: z
      .object({
        halfLifeDays: z.number().positive(),
        perCorrect: z.number().nonnegative(),
        perMiss: z.number().nonnegative(),
        dustyBelow: z.number().min(0).max(100),
        fadedBelow: z.number().min(0).max(100),
      })
      .strict(),
  })
  .strict()
  .superRefine((r, ctx) => {
    const order = [r.egg.cracksToHatch, r.growth.fledgling, r.growth.songbird];
    if (!(order[0]! < order[1]! && order[1]! < order[2]!)) {
      ctx.addIssue({ code: 'custom', path: ['growth'], message: 'stage thresholds must rise: hatch < fledgling < songbird' });
    }
    if (r.tiers.some((t, i) => i > 0 && t <= r.tiers[i - 1]!)) {
      ctx.addIssue({ code: 'custom', path: ['tiers'], message: 'tier thresholds must rise' });
    }
    if (r.freshness.fadedBelow >= r.freshness.dustyBelow) {
      ctx.addIssue({ code: 'custom', path: ['freshness'], message: 'fadedBelow must be lower than dustyBelow' });
    }
    if (r.day.wakeHour >= r.day.sleepHour) {
      ctx.addIssue({ code: 'custom', path: ['day'], message: 'wakeHour must be before sleepHour' });
    }
  });

export type Rules = z.infer<typeof rulesSchema>;
export type Priority = z.infer<typeof priority>;

export const skillsFileSchema = z
  .object({
    skills: z.array(
      z
        .object({
          id: z.enum(SKILLS),
          label: z.string().min(1),
          food: z.enum(FOODS),
          foodLabel: z.string().min(1),
        })
        .strict(),
    ),
  })
  .strict();

export type SkillInfo = z.infer<typeof skillsFileSchema>['skills'][number];

// ---------- Traits ----------

/**
 * A trait's unlock condition, checked against the event log. Examples:
 * `{"tier":{"java":1}}`, `{"food":"coffee","gte":50}`, `{"reps":100}`,
 * `{"stage":"songbird"}`, `{"all":[...]}`, `{"any":[...]}`.
 */
export type Condition =
  | { food: Food; gte: number }
  | { tier: Partial<Record<Skill, number>> }
  | { reps: number }
  | { stage: Stage }
  | { all: Condition[] }
  | { any: Condition[] };

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({ food: z.enum(FOODS), gte: z.number().int().positive() }).strict(),
    z
      .object({ tier: z.partialRecord(z.enum(SKILLS), z.number().int().min(1).max(4)) })
      .strict()
      .refine((c) => Object.keys(c.tier).length > 0, 'tier needs at least one skill'),
    z.object({ reps: z.number().int().positive() }).strict(),
    z.object({ stage: z.enum(STAGES) }).strict(),
    z.object({ all: z.array(conditionSchema).min(1) }).strict(),
    z.object({ any: z.array(conditionSchema).min(1) }).strict(),
  ]),
);

export const traitSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    name: z.string().min(2).max(30),
    family: z.enum(['skill']),
    skill: z.enum(SKILLS).optional(),
    tier: z.number().int().min(1).max(4).optional(),
    rarity: z.enum(RARITIES),
    slot: z.enum(SLOTS),
    /** What it looks like, for the journal. */
    look: z.string().min(5).max(90),
    when: conditionSchema,
  })
  .strict();

export const traitsFileSchema = z.object({ traits: z.array(traitSchema).min(1) }).strict();

export interface Trait {
  id: string;
  name: string;
  family: 'skill';
  skill?: Skill;
  tier?: number;
  rarity: Rarity;
  slot: Slot;
  look: string;
  when: Condition;
}

// ---------- Lines ----------

export const lineSchema = z.union([
  z.string().min(2),
  z.object({ text: z.string().min(2), en: z.string().min(2) }).strict(),
]);
export type Line = z.infer<typeof lineSchema>;

export const linesFileSchema = z
  .object({ lines: z.record(z.enum(LINE_SITUATIONS), z.array(lineSchema).min(1)) })
  .strict();

export type Lines = Record<LineSituation, Line[]>;
