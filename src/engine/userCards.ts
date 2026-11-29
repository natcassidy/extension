// Cards the user writes ("Teach Pip"). They live in the event log, so they
// travel with exports and backups. Pure, and Zod-free so the deck can use
// them in the new-tab bundle.
import { FOOD_FOR_SKILL, SKILLS } from '../content/constants.ts';
import type { Card } from '../content/schema.ts';
import type { PipEvent, UserCard } from './events.ts';

/** The tag every user-written card carries. */
export const MINE = 'mine';

/** The user's cards now, in the order first written. Saving again replaces; removing drops. */
export function userCardList(events: readonly PipEvent[]): UserCard[] {
  const byId = new Map<string, UserCard>();
  for (const e of events) {
    if (e.type === 'card_made' && checkUserCard(e.card).length === 0) byId.set(e.card.id, e.card);
    else if (e.type === 'card_removed') byId.delete(e.cardId);
  }
  return [...byId.values()];
}

/** A user card as a deck card. Never tagged with an exam domain, so it stays out of exam scoring. */
export function asCard(u: UserCard): Card {
  return {
    id: u.id,
    skill: u.skill,
    type: u.type,
    difficulty: u.difficulty,
    seconds: u.seconds,
    prompt: u.prompt,
    ...(u.type === 'multiple_choice' ? { choices: u.choices, answer: u.answer } : { accept: u.accept }),
    explanation: u.explanation,
    food: FOOD_FOR_SKILL[u.skill],
    tags: [MINE],
    source: { title: u.source?.title?.trim() || 'Written by you', url: u.source?.url?.trim() ?? '' },
  };
}

export function userCards(events: readonly PipEvent[]): Card[] {
  return userCardList(events).map(asCard);
}

/** How many different cards the user has written (for The Teacher). */
export function cardsMade(events: readonly PipEvent[]): number {
  return new Set(events.flatMap((e) => (e.type === 'card_made' ? [e.card.id] : []))).size;
}

export function newUserCardId(skill: UserCard['skill'], ts: number): string {
  return `${skill}-mine-${ts.toString(36)}`;
}

const text = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;

/** Problems with a user card, in plain words. Empty when it's good to save. */
export function checkUserCard(u: UserCard): string[] {
  const out: string[] = [];
  if (!u || typeof u !== 'object') return ['That isn’t a card.'];
  if (!SKILLS.includes(u.skill)) out.push('Pick a skill.');
  if (typeof u.id !== 'string' || !u.id.startsWith(`${u.skill}-mine-`)) out.push('The card id is broken.');
  if (!text(u.prompt, 5, 400)) out.push('Write a question of 5 to 400 characters.');
  if (!text(u.explanation, 5, 300)) out.push('Add a short explanation (it shows after answering).');
  if (!Number.isInteger(u.difficulty) || u.difficulty < 1 || u.difficulty > 5) out.push('Difficulty goes from 1 to 5.');
  if (!Number.isInteger(u.seconds) || u.seconds < 5 || u.seconds > 600) out.push('Time is 5 to 600 seconds.');
  if (u.type === 'multiple_choice') {
    const choices = Array.isArray(u.choices) ? u.choices : [];
    if (choices.length < 2 || choices.length > 4 || !choices.every((c) => text(c, 1, 160))) out.push('Give 2 to 4 answers.');
    else if (new Set(choices.map((c) => c.trim().toLowerCase())).size !== choices.length) out.push('The answers must differ.');
    if (!Number.isInteger(u.answer) || (u.answer ?? -1) < 0 || (u.answer ?? 0) >= choices.length) out.push('Mark the right answer.');
  } else if (u.type === 'fill_in') {
    const accept = Array.isArray(u.accept) ? u.accept : [];
    if (accept.length < 1 || !accept.every((a) => text(a, 1, 120))) out.push('Give at least one accepted answer.');
  } else out.push('Cards are multiple choice or typed.');
  if (u.source?.url && !/^https?:\/\/\S+$/.test(u.source.url.trim())) out.push('The source link should start with https://');
  return out;
}
