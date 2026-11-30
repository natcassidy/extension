// Card and content schemas. Used by the CI validator (scripts/validate-cards.ts)
// and the unit tests. The app imports only the inferred *types*, so Zod never
// ends up in the new-tab bundle.
import { z } from 'zod';

import {
  CARD_TYPES,
  FAMILIES,
  FOODS,
  LIFE_WINS,
  SPECIES,
  STATS,
  VOICES,
  KIND_OF_TYPE,
  FOOD_FOR_SKILL,
  LINE_SITUATIONS,
  RARITIES,
  SKILLS,
  SLOTS,
  STAGES,
  type CardKind,
  type Family,
  type Food,
  type StatName,
  type Voice,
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

/** A value a JavaScript test passes in or expects back: plain JSON. */
const jsonValue: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.number(), z.string(), z.boolean(), z.null(), z.array(jsonValue), z.record(z.string(), jsonValue)]),
);

export const cardSchema = z
  .object({
    id: z.string().regex(/^[a-z]+-[a-z0-9-]+$/, 'id must look like "skill-some-slug"'),
    skill: z.enum(SKILLS),
    type: z.enum(CARD_TYPES),
    difficulty: z.number().int().min(1).max(5),
    /** Honest time estimate in seconds: 10 s, about a minute, or 3 to 10 minutes. */
    seconds: z.number().int().min(5).max(600),
    prompt: z.string().min(5).max(400),
    /** Optional code shown under the prompt, verbatim. */
    code: z
      .object({
        language: z.enum(['java', 'sql', 'javascript', 'json', 'text']),
        text: z.string().min(1).max(1200),
      })
      .optional(),
    /** Text read aloud by the speech button (French cards). Listening cards hide it until answered. */
    speak: z.object({ text: z.string().min(1), lang: z.string().min(2) }).optional(),
    /** Choice cards: 2-4 answers, and the index of the right one. */
    choices: z.array(z.string().min(1).max(160)).min(2).max(4).optional(),
    answer: z.number().int().min(0).optional(),
    /** Typed cards: accepted answers. The first is shown as the answer. */
    accept: z.array(z.string().min(1).max(160)).min(1).optional(),
    /** Typed cards with a numeric answer: a typed number within this distance of accept[0] counts. */
    tolerance: z.number().nonnegative().optional(),
    /** Click-the-line cards: the 1-based line numbers of `code` that count as the faulty line. */
    lines: z.array(z.number().int().min(1)).min(1).max(3).optional(),
    /** Sort and lightning cards: 2-4 buckets, and items that each belong in one. */
    sort: z
      .object({
        buckets: z.array(z.string().min(1).max(24)).min(2).max(4),
        items: z
          .array(z.object({ text: z.string().min(1).max(120), bucket: z.number().int().min(0) }).strict())
          .min(3)
          .max(10),
      })
      .strict()
      .optional(),
    /** Live SQL cards. */
    sql: z
      .object({
        dataset: z.enum(['shop', 'history']),
        starter: z.string().max(600).default(''),
        /** The reference query; the user's result must match its result. */
        solution: z.string().min(10).max(1200),
        /** Whether row order matters (the prompt should say how to sort). */
        ordered: z.boolean().default(false),
      })
      .strict()
      .optional(),
    /** Live JavaScript cards: write a function, checked against visible tests. */
    js: z
      .object({
        name: z.string().regex(/^[a-zA-Z_$][\w$]*$/),
        starter: z.string().min(10).max(800),
        solution: z.string().min(10).max(1200),
        tests: z
          .array(z.object({ args: z.array(jsonValue), expected: jsonValue }).strict())
          .min(2)
          .max(12),
      })
      .strict()
      .optional(),
    /** Craft cards: service tiles, and the indices of the ones that build the pattern. */
    craft: z
      .object({
        tiles: z.array(z.string().min(2).max(40)).min(4).max(8),
        answer: z.array(z.number().int().min(0)).min(2).max(4),
      })
      .strict()
      .optional(),
    /** Shown after answering, right or wrong. Under 40 words. */
    explanation: z.string().min(10),
    food: z.enum(FOODS),
    tags: z.array(z.string().regex(/^[a-z0-9:-]+$/)).default([]),
    source,
  })
  .strict()
  .superRefine((card, ctx) => {
    const kind = KIND_OF_TYPE[card.type];
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    const only: Record<CardKind, string[]> = {
      choice: ['choices', 'answer'],
      typed: ['accept', 'tolerance'],
      line: ['lines'],
      sort: ['sort'],
      sql: ['sql'],
      js: ['js'],
      quest: [],
      craft: ['craft'],
    };
    for (const [k, fields] of Object.entries(only)) {
      if (k === kind) continue;
      for (const f of fields) if ((card as Record<string, unknown>)[f] !== undefined) issue(f, `"${card.type}" cards don't take ${f}`);
    }
    if (kind === 'quest') issue('type', 'research quests are made from your video questions, not card files');
    if (kind === 'choice') {
      if (!card.choices || card.answer === undefined) {
        issue('choices', `"${card.type}" cards need choices and an answer`);
      } else {
        if (card.answer >= card.choices.length) issue('answer', 'answer index is out of range');
        if (new Set(card.choices.map((c) => c.trim())).size !== card.choices.length) issue('choices', 'choices must be distinct');
      }
    }
    if (kind === 'typed' && !card.accept) issue('accept', `"${card.type}" cards need accepted answers`);
    if (card.tolerance !== undefined && !Number.isFinite(Number(card.accept?.[0]))) issue('tolerance', 'a tolerance needs a number as the first accepted answer');
    if (kind === 'line') {
      if (!card.code || !card.lines) issue('lines', 'click-the-line cards need code and the faulty line numbers');
      else {
        const n = card.code.text.split('\n').length;
        if (card.lines.some((l) => l > n)) issue('lines', `line number out of range (the code has ${n} lines)`);
        if (n < 3) issue('code', 'click-the-line code needs at least 3 lines to choose from');
      }
    }
    if (kind === 'sort') {
      if (!card.sort) issue('sort', 'sort cards need buckets and items');
      else {
        const { buckets, items } = card.sort;
        if (items.some((i) => i.bucket >= buckets.length)) issue('sort', 'item bucket index is out of range');
        if (new Set(items.map((i) => i.bucket)).size < 2) issue('sort', 'items should land in at least two buckets');
        if (new Set(items.map((i) => i.text.trim())).size !== items.length) issue('sort', 'items must be distinct');
      }
    }
    if (kind === 'sql' && !card.sql) issue('sql', 'live SQL cards need a dataset and a solution');
    if (kind === 'js' && !card.js) issue('js', 'live JavaScript cards need a function name, starter, solution and tests');
    if (kind === 'craft') {
      if (!card.craft) issue('craft', 'craft cards need tiles and an answer');
      else {
        const { tiles, answer } = card.craft;
        if (answer.some((i) => i >= tiles.length)) issue('craft', 'answer index is out of range');
        if (new Set(answer).size !== answer.length) issue('craft', 'answer indices must be distinct');
        if (answer.length >= tiles.length) issue('craft', 'some tiles must be wrong');
        if (new Set(tiles).size !== tiles.length) issue('craft', 'tiles must be distinct');
      }
    }
    if (card.type === 'listening' && !card.speak) issue('speak', 'listening cards need a speak entry');
    if (kind === 'js' && card.seconds < 60) issue('seconds', 'live code cards take at least a minute');
    if (kind === 'sql' && card.seconds < 20) issue('seconds', 'terminal cards take at least 20 seconds');
    if (card.food !== FOOD_FOR_SKILL[card.skill]) {
      issue('food', `skill "${card.skill}" eats "${FOOD_FOR_SKILL[card.skill]}", not "${card.food}"`);
    }
    const words = card.explanation.trim().split(/\s+/).length;
    if (words >= 40) issue('explanation', `explanation has ${words} words; keep it under 40`);
    if (!card.id.startsWith(`${card.skill}-`)) issue('id', `id must start with "${card.skill}-"`);
    if (card.skill === 'french' && !card.speak) issue('speak', 'French cards need a speak entry');
    if (card.skill === 'french' && !card.tags.some((t) => /^cefr:(a2|b1|b2)$/.test(t))) {
      issue('tags', 'French cards need a cefr:a2, cefr:b1 or cefr:b2 tag');
    }
    if (card.skill === 'aws') {
      if (!card.tags.some((t) => /^aws-domain:[1-4]$/.test(t))) issue('tags', 'AWS cards need an aws-domain:1..4 tag');
      if (!/^https:\/\/(docs\.aws\.amazon\.com|aws\.amazon\.com)\//.test(card.source.url)) {
        issue('source', 'AWS cards cite an AWS documentation page');
      }
    }
  });

export const cardFileSchema = z.object({ cards: z.array(cardSchema).min(1) }).strict();

type ParsedCard = z.infer<typeof cardSchema>;
/** A research quest made at runtime from the user's video questions. */
export interface QuestInfo {
  videoId: string;
  questionId: string | null;
  kind: 'source' | 'answer' | 'quote';
}
export type Card = Omit<ParsedCard, 'sql' | 'craft' | 'sort'> & {
  craft?: { tiles: string[]; answer: number[] };
  sort?: { buckets: string[]; items: { text: string; bucket: number }[] };
  sql?: { dataset: 'shop' | 'history'; starter: string; solution: string; ordered: boolean };
  quest?: QuestInfo;
};
export type {
  CardKind,
  CardSize,
  Family,
  FrenchLevel,
  Food,
  LifeWin,
  LineSituation,
  Rarity,
  Skill,
  Slot,
  Species,
  Stage,
  StatName,
  Voice,
} from './constants.ts';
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
    /** Spaced repetition: Leitner boxes. Box n is due intervalsDays[n-1] days after its last answer. */
    srs: z
      .object({
        intervalsDays: z.array(z.number().nonnegative()).min(3).max(10),
        /** Cards this many difficulty steps below the target still count as "on target". */
        window: z.number().int().min(0).max(4),
        weights: z
          .object({ missed: z.number().positive(), due: z.number().positive(), new: z.number().positive(), notDue: z.number().positive() })
          .strict(),
      })
      .strict(),
    /** Weak spots: a tag answered below this accuracy (over the last `window` answers) gets a boost. */
    weakSpots: z
      .object({ window: z.number().int().positive(), minAnswers: z.number().int().positive(), below: z.number().min(0).max(1), boost: z.number().min(1) })
      .strict(),
    /** Card sizes, by estimated seconds. Longer cards only come after a win. */
    sizes: z
      .object({
        tinyMaxSeconds: z.number().int().positive(),
        shortMaxSeconds: z.number().int().positive(),
        /** After a win, the chance that a long card is offered... */
        longChance: z.number().min(0).max(1),
        /** ...once at least this many cards have passed since the last offer. */
        longGap: z.number().int().nonnegative(),
      })
      .strict(),
    /** Card mix: choice cards are at most this share of a session's answered cards (the first card may still be one). */
    mix: z.object({ choiceMaxShare: z.number().min(0).max(1) }).strict(),
    /** French reactivation: a level counts as solid at this accuracy over the last `window` answers. */
    french: z
      .object({
        solidAccuracy: z.number().min(0).max(1),
        minAnswers: z.number().int().positive(),
        window: z.number().int().positive(),
        levelBoost: z.number().min(1),
        placementBoost: z.number().min(1),
      })
      .strict(),
    /** Research quests: what one logged quest is worth. */
    research: z.object({ difficulty: z.number().int().min(1).max(5), quotesPerVideo: z.number().int().positive() }).strict(),
    /** Adulthood and moults: species = main food over the last windowDays. */
    adult: z
      .object({
        reps: z.number().int().positive(),
        activeDays: z.number().int().positive(),
        windowDays: z.number().int().positive(),
        /** Kingfisher when no food is above this share. */
        balancedBelow: z.number().min(0).max(1),
        /** A seasonal re-moult this many days after the last one. */
        remoultDays: z.number().int().positive(),
      })
      .strict(),
    /** The combo meter: each right answer in a row adds `step` to the XP multiplier, up to `maxMultiplier`. */
    combo: z.object({ step: z.number().nonnegative(), maxMultiplier: z.number().min(1) }).strict(),
    /** Drop rates, all shown to the user. */
    loot: z
      .object({
        goldenFeather: z.number().min(0).max(1),
        shiny: z.number().min(0).max(1),
        palette: z.number().min(0).max(1),
        rareCard: z.number().min(0).max(1),
        rareCardXp: z.number().min(1),
      })
      .strict(),
    lifeWins: z
      .object({ xp: z.number().int().nonnegative(), perDayCap: z.number().int().positive(), hunger: z.number().nonnegative() })
      .strict(),
    /** Habit trait thresholds (hours are local time). */
    habits: z
      .object({
        earlyBefore: z.number().int().min(0).max(24),
        nightFrom: z.number().int().min(0).max(24),
        lunchFrom: z.number().int().min(0).max(24),
        lunchTo: z.number().int().min(0).max(24),
        fastMs: z.number().int().positive(),
        warmupCards: z.number().int().positive(),
        comebackDays: z.number().int().positive(),
        steadyWindowDays: z.number().int().positive(),
        midnightMinutes: z.number().int().positive(),
      })
      .strict(),
    /** The Reddit toll's minute bank. */
    toll: z
      .object({
        tinyMinutes: z.number().int().nonnegative(),
        longerMinutes: z.number().int().nonnegative(),
        defaultDailyCap: z.number().int().positive(),
        defaultSkipMinutes: z.number().int().positive(),
      })
      .strict(),
    quests: z.object({ perDay: z.number().int().min(1).max(5) }).strict(),
    bosses: z.object({ offerChance: z.number().min(0).max(1) }).strict(),
    /** Trait reveals come in moments at least this many days apart (legendary drops never wait). */
    reveals: z.object({ traitGapDays: z.number().int().min(0).max(14), traitsPerMoment: z.number().int().min(1).max(20) }).strict(),
    /** The December advent calendar. A missed door costs feathers; Pip sheds one per `correctPerFeather` right answers. */
    advent: z
      .object({
        lastDoor: z.number().int().min(1).max(31),
        correctPerFeather: z.number().int().positive(),
        missedDoorFeathers: z.number().int().nonnegative(),
        xp: z.number().int().nonnegative(),
      })
      .strict(),
    /** Weekend raids: a monster's health is about one active day of right answers, clamped. */
    raids: z
      .object({
        hpPerActiveDay: z.number().positive(),
        minHp: z.number().int().positive(),
        maxHp: z.number().int().positive(),
        lookbackDays: z.number().int().positive(),
        xp: z.number().int().nonnegative(),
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
    if (r.sizes.tinyMaxSeconds >= r.sizes.shortMaxSeconds) {
      ctx.addIssue({ code: 'custom', path: ['sizes'], message: 'tinyMaxSeconds must be below shortMaxSeconds' });
    }
    if (r.srs.intervalsDays.some((d, i) => i > 0 && d < r.srs.intervalsDays[i - 1]!)) {
      ctx.addIssue({ code: 'custom', path: ['srs'], message: 'Leitner intervals must not shrink' });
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

// ---------- Exam ----------

export const examFileSchema = z
  .object({
    exam: z.string().min(3),
    name: z.string().min(3),
    guideVersion: z.string().min(1),
    checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    source,
    domains: z
      .array(
        z
          .object({
            id: z.number().int().min(1).max(4),
            name: z.string().min(3),
            short: z.string().min(2).max(14),
            weight: z.number().int().positive(),
            tasks: z.array(z.string().min(5)).min(1),
          })
          .strict(),
      )
      .length(4),
  })
  .strict()
  .refine((e) => e.domains.reduce((s, d) => s + d.weight, 0) === 100, 'domain weights must add up to 100');

export type ExamInfo = z.infer<typeof examFileSchema>;

// ---------- Traits ----------

/**
 * A trait's unlock condition, checked against the event log. Examples:
 * `{"tier":{"java":1}}`, `{"food":"coffee","gte":50}`, `{"reps":100}`,
 * `{"stage":"songbird"}`, `{"all":[...]}`, `{"any":[...]}`.
 */
export type Condition =
  | { food: Food; gte: number }
  | { stat: StatName; gte: number }
  | { fresh: Skill[] }
  | { spread: number }
  | { tier: Partial<Record<Skill, number>> }
  | { reps: number }
  | { stage: Stage }
  | { all: Condition[] }
  | { any: Condition[] };

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({ food: z.enum(FOODS), gte: z.number().int().positive() }).strict(),
    z.object({ stat: z.enum(STATS), gte: z.number().int().positive() }).strict(),
    z.object({ fresh: z.array(z.enum(SKILLS)).min(1) }).strict(),
    z.object({ spread: z.number().int().min(0).max(3) }).strict(),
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
    family: z.enum(FAMILIES),
    skill: z.enum(SKILLS).optional(),
    tier: z.number().int().min(1).max(4).optional(),
    /** Combo traits fade when any parent skill fades. */
    parents: z.array(z.enum(SKILLS)).min(2).optional(),
    /** Voice traits: which line library Pip uses. */
    voice: z.enum(VOICES).optional(),
    rarity: z.enum(RARITIES),
    slot: z.enum(SLOTS),
    /** What it looks like, for the journal. */
    look: z.string().min(5).max(90),
    /** How to earn it, in words, for the journal. */
    how: z.string().min(5).max(90),
    /** Secrets show only this riddle until found. */
    riddle: z.string().min(5).max(90).optional(),
    /** Set when the condition can't be met yet (the feature it needs is still to come). */
    waitsFor: z.string().min(5).max(60).optional(),
    when: conditionSchema,
  })
  .strict()
  .superRefine((t, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', path: [t.id], message });
    if (t.family === 'skill' && (!t.skill || !t.tier)) issue('skill traits need a skill and a tier');
    if (t.family === 'voice' && (t.slot !== 'voice' || !t.voice)) issue('voice traits sit in the voice slot and name a voice');
    if (t.family === 'nest' && t.slot !== 'nest') issue('nest decorations sit in the nest slot');
    if (t.family === 'pair' && t.parents?.length !== 2) issue('pair combos name two parent skills');
  });

export const traitsFileSchema = z.object({ traits: z.array(traitSchema).min(1) }).strict();

export interface Trait {
  id: string;
  name: string;
  family: Family;
  skill?: Skill;
  tier?: number;
  parents?: Skill[];
  voice?: Voice;
  rarity: Rarity;
  slot: Slot;
  look: string;
  how: string;
  riddle?: string;
  waitsFor?: string;
  when: Condition;
}

// ---------- Species, loot, quests, bosses ----------

export const speciesFileSchema = z
  .object({
    species: z
      .array(
        z
          .object({
            id: z.enum(SPECIES),
            name: z.string().min(2),
            /** The food that makes this species, or "balanced". */
            food: z.union([z.enum(FOODS), z.literal('balanced')]),
            personality: z.string().min(5).max(90),
          })
          .strict(),
      )
      .length(SPECIES.length),
  })
  .strict();
export type SpeciesInfo = z.infer<typeof speciesFileSchema>['species'][number];

const code = z.string().regex(/^[knufbdswroygclpe]$/);
export const lootFileSchema = z
  .object({
    palettes: z
      .array(z.object({ id: z.string().regex(/^[a-z-]+$/), name: z.string().min(2).max(20), map: z.record(code, code) }).strict())
      .min(1),
  })
  .strict();
export type PaletteLoot = z.infer<typeof lootFileSchema>['palettes'][number];

export const DAY_STATS = ['cards', 'correct', 'skills', 'combo', 'longer', 'lifeWins', 'fast'] as const;
export type DayStat = (typeof DAY_STATS)[number];
export const questsFileSchema = z
  .object({
    quests: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9-]+$/),
            text: z.string().min(5).max(50),
            stat: z.enum(DAY_STATS),
            gte: z.number().int().positive(),
            xp: z.number().int().positive(),
          })
          .strict(),
      )
      .min(3),
  })
  .strict();
export type DailyQuestInfo = z.infer<typeof questsFileSchema>['quests'][number];

export const bossesFileSchema = z
  .object({
    bosses: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9-]+$/),
            name: z.string().min(3).max(30),
            skill: z.enum(SKILLS),
            blurb: z.string().min(5).max(120),
            /** Card types it draws from. */
            types: z.array(z.enum(CARD_TYPES)).min(1),
            count: z.number().int().min(1).max(30),
            /** Right answers needed to win. */
            pass: z.number().int().min(1),
            minDifficulty: z.number().int().min(1).max(5),
            /** Weekly bosses are offered after a win until beaten that week; others start from the EXAM screen. */
            weekly: z.boolean(),
            xp: z.number().int().positive(),
            /** Spread the cards across AWS exam domains by weight. */
            byDomain: z.boolean().default(false),
          })
          .strict()
          .refine((b) => b.pass <= b.count, 'pass must not exceed count'),
      )
      .min(1),
  })
  .strict();
export type BossInfo = z.infer<typeof bossesFileSchema>['bosses'][number];

export const LIFE_WIN_KINDS = LIFE_WINS;

// ---------- Stage 5: raids and unlocks ----------

export const RAID_SHAPES = ['horned', 'blob', 'ghost', 'winged'] as const;
const spriteCode = z.string().regex(/^[knufbdswroygclpe]$/, 'a one-letter palette code');
export const raidsFileSchema = z
  .object({
    raids: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9-]+$/),
            name: z.string().min(3).max(24),
            skill: z.enum(SKILLS),
            blurb: z.string().min(5).max(60),
            shape: z.enum(RAID_SHAPES),
            body: spriteCode,
            accent: spriteCode,
          })
          .strict(),
      )
      .min(4),
  })
  .strict();
export type RaidInfo = z.infer<typeof raidsFileSchema>['raids'][number];

export const SCREENS = ['exam', 'research', 'wardrobe', 'teach'] as const;
export type Screen = (typeof SCREENS)[number];
export const unlocksFileSchema = z
  .object({
    unlocks: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9-]+$/),
            level: z.number().int().min(2).max(60),
            name: z.string().min(3).max(30),
            blurb: z.string().min(10).max(100),
            types: z.array(z.enum(CARD_TYPES)).min(1).optional(),
            screen: z.enum(SCREENS).optional(),
          })
          .strict()
          .refine((u) => u.types || u.screen, 'an unlock opens card types, a screen, or both'),
      )
      .min(1),
  })
  .strict();
export type UnlockInfo = z.infer<typeof unlocksFileSchema>['unlocks'][number];

// ---------- Lines ----------

export const lineSchema = z.union([
  z.string().min(2),
  z.object({ text: z.string().min(2), en: z.string().min(2) }).strict(),
]);
export type Line = z.infer<typeof lineSchema>;

export const VOICE_SITUATIONS = ['greeting', 'win', 'miss'] as const;
export type VoiceSituation = (typeof VOICE_SITUATIONS)[number];

export const linesFileSchema = z
  .object({
    lines: z.record(z.enum(LINE_SITUATIONS), z.array(lineSchema).min(1)),
    /** Personality voices: their own greeting, win and miss lines. */
    voices: z.partialRecord(z.enum(VOICES), z.record(z.enum(VOICE_SITUATIONS), z.array(lineSchema).min(1))).optional(),
  })
  .strict();

export type Lines = Record<LineSituation, Line[]>;
export type VoiceLines = Partial<Record<Voice, Record<VoiceSituation, Line[]>>>;
