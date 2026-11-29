// Picks what Pip says. Pure: callers pass the state, the time and an RNG.
import type { LineSituation, Voice } from '../content/constants.ts';
import type { Line, Lines, Rules, Trait, VoiceLines } from '../content/schema.ts';
import { isLateNight, type PipState } from './pip.ts';
import type { Rng } from './rng.ts';

export interface Spoken {
  text: string;
  /** English meaning, for French lines. */
  en?: string;
  situation: LineSituation;
}

export type Moment = 'open' | 'win' | 'miss' | 'wake';

/** Which situation fits a moment, or null when Pip says nothing (egg, asleep). */
export function situationFor(moment: Moment, state: PipState, now: number, rules: Rules): LineSituation | null {
  if (state.stage === 'egg') return null;
  if (state.stage === 'hatchling') return moment === 'open' && state.mood === 'asleep' ? null : 'chirp';
  switch (moment) {
    case 'win':
      return 'win';
    case 'miss':
      return 'miss';
    case 'wake':
      return 'wake';
    case 'open':
      if (state.mood === 'asleep') return null;
      if (isLateNight(now, rules)) return 'late_night';
      if (state.mood === 'hungry') return 'hungry';
      if (state.shown.voice === 'bonjour') return bonjourFor(now);
      return 'greeting';
  }
}

export function bonjourFor(now: number): LineSituation {
  const h = new Date(now).getHours();
  if (h >= 5 && h < 12) return 'bonjour_morning';
  if (h >= 12 && h < 18) return 'bonjour_afternoon';
  return 'bonjour_evening';
}

/** The personality voice in use: the shown voice-slot trait's voice, or Chatty. */
export function activeVoice(shown: PipState['shown'], traits: ReadonlyMap<string, Trait>): Voice {
  const id = shown.voice;
  return (id && traits.get(id)?.voice) || 'chatty';
}

/**
 * Like pickLine, but a personality voice uses its own greeting, win and miss
 * lines. Other situations (late night, waking, hungry) stay in Pip's
 * everyday voice.
 */
export function pickVoiced(lines: Lines, voices: VoiceLines, voice: Voice, situation: LineSituation, recent: string[], rng: Rng): Spoken | null {
  const lib = voice === 'chatty' ? undefined : voices[voice];
  if (lib && (situation === 'greeting' || situation === 'win' || situation === 'miss')) {
    return pickLine({ ...lines, [situation]: lib[situation] }, situation, recent, rng);
  }
  return pickLine(lines, situation, recent, rng);
}

export interface OpeningContext {
  /** The user's own logged research quotes and answers (Scholar reads them back). */
  notes: readonly string[];
  /** Chance of a pun on opening (only before Punny is earned it's a teaser). */
  punChance: number;
}

/**
 * Sometimes a trait changes what Pip says when a tab opens: Storyteller tells
 * a one-line story, Scholar reads back one of your own notes (never a fact of
 * its own), Archivist reports your stats as SQL, and now and then Pip tries
 * a pun. Returns null to use the normal greeting.
 */
export function openingExtra(state: PipState, lines: Lines, ctx: OpeningContext, recent: string[], rng: Rng): Spoken | null {
  if (state.stage === 'egg' || state.stage === 'hatchling' || state.mood === 'asleep') return null;
  const roll = rng();
  const wearing = new Set(Object.values(state.shown));
  if (wearing.has('storyteller') && roll < 0.35) return pickLine(lines, 'story', recent, rng);
  if (wearing.has('scholar') && ctx.notes.length > 0 && roll < 0.35) {
    const note = ctx.notes[Math.floor(rng() * ctx.notes.length)]!;
    const short = note.length > 70 ? `${note.slice(0, 67).trimEnd()}…` : note;
    return { text: `From your notes: “${short}”`, situation: 'greeting' };
  }
  if (wearing.has('archivist') && roll < 0.25) {
    return { text: `SELECT COUNT(*) FROM cards; -- ${state.reps}`, situation: 'greeting' };
  }
  if (rng() < ctx.punChance) return pickLine(lines, 'pun', recent, rng);
  return null;
}

/**
 * A random line from the situation that isn't one of the recently said ones,
 * so lines don't repeat too soon. `recent` is updated in place.
 */
export function pickLine(lines: Lines, situation: LineSituation, recent: string[], rng: Rng): Spoken | null {
  const list = lines[situation];
  if (!list || list.length === 0) return null;
  const text = (l: Line) => (typeof l === 'string' ? l : l.text);
  const keep = Math.min(6, list.length - 1);
  const fresh = list.filter((l) => !recent.slice(-keep).includes(text(l)));
  const pool = fresh.length > 0 ? fresh : list;
  const line = pool[Math.floor(rng() * pool.length)]!;
  recent.push(text(line));
  if (recent.length > 30) recent.splice(0, recent.length - 30);
  return typeof line === 'string' ? { text: line, situation } : { text: line.text, en: line.en, situation };
}
