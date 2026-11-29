// Card and content schemas. Used by the CI validator (scripts/validate-cards.ts)
// and the unit tests. The app imports only the inferred *types*, so Zod never
// ends up in the new-tab bundle.
import { z } from 'zod';

import { CARD_TYPES, FOODS, FOOD_FOR_SKILL, SKILLS } from './constants.ts';

export { CARD_TYPES, FOODS, FOOD_FOR_SKILL, SKILLS };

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
export type { Food, Skill } from './constants.ts';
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
  })
  .strict();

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
