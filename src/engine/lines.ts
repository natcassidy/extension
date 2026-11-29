// Picks what Pip says. Pure: callers pass the state, the time and an RNG.
import type { LineSituation } from '../content/constants.ts';
import type { Line, Lines, Rules } from '../content/schema.ts';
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
