// Pip's weekly letter: a short in-character note about last week (Monday to
// Sunday): what Pip ate, what it grew, a raid won, and what's getting dusty.
// Pure: callers pass `now`, and the wording is picked by a hash of the week
// so the same letter reads the same every time it's opened.
import { SKILLS, type Skill } from '../content/constants.ts';
import type { RaidInfo, SkillInfo, Trait } from '../content/schema.ts';
import { repOf, type PipEvent } from './events.ts';
import { isoWeek } from './game.ts';
import { dayKey } from './habits.ts';
import { computePip, type PipConfig } from './pip.ts';
import { hash01 } from './rng.ts';

export interface Letter {
  /** ISO week the letter is about. */
  week: string;
  greeting: string;
  paragraphs: string[];
  ps: string | null;
  signoff: string;
}

export interface LetterConfig {
  pip: PipConfig;
  skills: readonly SkillInfo[];
  raids: readonly RaidInfo[];
  /** "3 more croissants to Beret", for the P.S. */
  nearest?: string | null;
}

const DAY = 86_400_000;

/** Local midnight on the Monday of the week `ts` falls in. */
export function mondayOf(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

const pick = <T,>(items: readonly T[], key: string): T => items[Math.floor(hash01(key) * items.length)]!;

const GREETINGS = ['Dear friend,', 'Hello from the nest!', 'Hi! It’s me, Pip.', 'Dear tab-opener,', 'Psst. A letter for you.'];
const SIGNOFFS = ['Chirps, Pip', 'Your bird, Pip', 'Fluffed up and fed, Pip', 'Tweet soon, Pip', 'With a happy hop, Pip'];
const NEW_TRAIT_TAILS = ['I keep checking my reflection.', 'Do you like it? I do.', 'I feel very fancy.', 'Who knew I could look like this?'];
const QUIET_WEEK = [
  'It was a quiet week in the nest. I tidied my feathers.',
  'A gentle week. I napped, mostly. It was nice.',
  'We had a slow week, and that’s fine. Slow birds see more.',
];

function list(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * The letter about the week before `now`'s week, or null if Pip hadn't
 * hatched by then or nothing happened at all that week.
 */
export function weeklyLetter(events: readonly PipEvent[], now: number, cfg: LetterConfig): Letter | null {
  const { rules } = cfg.pip;
  const to = mondayOf(now);
  const from = mondayOf(to - DAY);
  const week = isoWeek(from);
  const before = events.filter((e) => e.ts < to);
  const end = computePip(before, to - 1, cfg.pip);
  if (end.stage === 'egg') return null;

  const eaten = Object.fromEntries(SKILLS.map((s) => [s, 0])) as Record<Skill, number>;
  const days = new Set<string>();
  let reps = 0;
  const shownTraits: string[] = [];
  const raidsBeaten: string[] = [];
  for (const e of before) {
    if (e.ts < from) continue;
    const rep = repOf(e, rules.research.difficulty);
    if (rep) {
      reps += 1;
      days.add(dayKey(e.ts));
      if (rep.correct) eaten[rep.skill] += 1;
    } else if (e.type === 'trait_unlocked') shownTraits.push(e.traitId);
    else if (e.type === 'raid_won') raidsBeaten.push(e.raidId);
  }
  const anything = reps > 0 || shownTraits.length > 0 || raidsBeaten.length > 0;
  if (!anything && !before.some((e) => e.ts < from)) return null;

  const label = (s: Skill) => {
    const name = cfg.skills.find((x) => x.id === s)?.foodLabel.toLowerCase() ?? s;
    return name === 'pie' ? 'slices of pie' : name;
  };
  const paragraphs: string[] = [];
  const key = `letter:${week}`;

  if (reps === 0) {
    paragraphs.push(pick(QUIET_WEEK, `${key}:quiet`));
  } else {
    const fed = SKILLS.filter((s) => eaten[s] > 0).sort((a, b) => eaten[b] - eaten[a]);
    const meals = fed.slice(0, 3).map((s) => `${eaten[s]} ${label(s)}`);
    const more = fed.length > 3 ? ', plus a few other treats' : '';
    paragraphs.push(
      fed.length > 0
        ? `Last week I ate ${list(meals)}${more}. We met on ${days.size} ${days.size === 1 ? 'day' : 'days'}.`
        : `We met on ${days.size} ${days.size === 1 ? 'day' : 'days'}. Every card counts, even the tricky ones.`,
    );
  }

  const names = shownTraits.map((id) => cfg.pip.traits.find((t: Trait) => t.id === id)?.name).filter((n): n is string => !!n);
  if (names.length > 0) paragraphs.push(`New last week: ${list(names)}. ${pick(NEW_TRAIT_TAILS, `${key}:trait`)}`);

  const raidNames = raidsBeaten.map((id) => cfg.raids.find((r) => r.id === id)?.name).filter((n): n is string => !!n);
  if (raidNames.length > 0) paragraphs.push(`We chased off ${list(raidNames)} together. My wings are still tingling.`);

  // Dusty skills that have a trait to dust: a tease, never a chore.
  const dusty = SKILLS.filter((s) => end.tiers[s] >= 1 && end.looks[s] !== 'fresh');
  if (dusty.length > 0) {
    const s = pick(dusty, `${key}:dusty`);
    const trait = cfg.pip.traits.find((t) => t.family === 'skill' && t.skill === s && end.earned.some((x) => x.id === t.id));
    const thing = trait ? `My ${trait.name}` : `My ${cfg.skills.find((x) => x.id === s)?.label ?? s} feathers`;
    const food = label(s) === 'slices of pie' ? 'slice of pie' : label(s).replace(/s$/, '');
    paragraphs.push(`${thing} is gathering a little dust. One ${food} would shine it right up.`);
  }

  return {
    week,
    greeting: pick(GREETINGS, `${key}:hi`),
    paragraphs,
    ps: cfg.nearest ? `P.S. ${cfg.nearest.charAt(0).toUpperCase()}${cfg.nearest.slice(1)}. Just saying.` : null,
    signoff: pick(SIGNOFFS, `${key}:bye`),
  };
}

/** The letter, if it hasn't been opened yet. */
export function unreadLetter(events: readonly PipEvent[], now: number, cfg: LetterConfig): Letter | null {
  const letter = weeklyLetter(events, now, cfg);
  if (!letter) return null;
  return events.some((e) => e.type === 'letter_read' && e.week === letter.week) ? null : letter;
}

