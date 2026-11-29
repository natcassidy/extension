// Saved-data migrations. Events are checked one by one as they are read, so a
// damaged or odd record is skipped instead of breaking the page, and fields
// older versions didn't save get their defaults. `upgrade` runs once per data
// version bump and returns the events to append (it never rewrites history).
import { LIFE_WINS, SKILLS, STAGES } from '../content/constants.ts';
import type { UnlockInfo } from '../content/schema.ts';
import { EVENT_TYPES, type PipEvent, type PipEventInput } from '../engine/events.ts';

/**
 * The saved-data version. 0: anything before Stage 5 (v0.1 to v0.4).
 * 1: v0.5 (gradual unlocks, onboarding).
 */
export const DATA_VERSION = 1;

const KNOWN = new Set<string>(EVENT_TYPES);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => str(v) && (list as readonly string[]).includes(v);

/** A clean event, or null when the record can't be used. Never throws. */
export function cleanEvent(raw: unknown): PipEvent | null {
  if (!isObj(raw) || !str(raw.type) || !KNOWN.has(raw.type) || !num(raw.ts) || raw.ts <= 0) return null;
  const e: Record<string, unknown> = { ...raw, v: 1 };
  if (e.id !== undefined && !num(e.id)) delete e.id;
  const needs = (...ok: boolean[]) => ok.every(Boolean);
  switch (e.type) {
    case 'card_answered':
      if (!needs(str(e.cardId), oneOf(SKILLS, e.skill), typeof e.correct === 'boolean')) return null;
      e.difficulty = num(e.difficulty) ? e.difficulty : 1;
      e.choice = num(e.choice) ? e.choice : -1;
      e.ms = num(e.ms) && e.ms >= 0 ? e.ms : 0;
      break;
    case 'card_skipped':
      if (!needs(str(e.cardId), oneOf(SKILLS, e.skill))) return null;
      e.difficulty = num(e.difficulty) ? e.difficulty : 1;
      break;
    case 'offer_declined':
      if (!needs(str(e.cardId), oneOf(SKILLS, e.skill))) return null;
      break;
    case 'trait_unlocked':
      if (!str(e.traitId)) return null;
      break;
    case 'stage_reached':
      if (!oneOf(STAGES, e.stage)) return null;
      break;
    case 'research_video_added':
      if (!needs(str(e.videoId), str(e.topic))) return null;
      break;
    case 'research_question_added':
      if (!needs(str(e.videoId), str(e.questionId), str(e.text))) return null;
      break;
    case 'research_logged':
      if (!needs(str(e.videoId), oneOf(['source', 'answer', 'quote'] as const, e.kind))) return null;
      e.questionId = str(e.questionId) ? e.questionId : null;
      e.text = str(e.text) ? e.text : '';
      break;
    case 'research_video_done':
      if (!str(e.videoId)) return null;
      break;
    case 'life_win_logged':
      if (!oneOf(LIFE_WINS, e.kind)) return null;
      break;
    case 'species_revealed':
      if (!str(e.species)) return null;
      break;
    case 'quest_completed':
      if (!needs(str(e.questId), str(e.day))) return null;
      e.xp = num(e.xp) ? e.xp : 0;
      break;
    case 'boss_started':
      if (!needs(str(e.bossId), str(e.week), Array.isArray(e.cardIds))) return null;
      e.cardIds = (e.cardIds as unknown[]).filter(str);
      break;
    case 'boss_finished':
      if (!needs(str(e.bossId), str(e.week), typeof e.won === 'boolean')) return null;
      for (const k of ['correct', 'total', 'hints', 'xp']) e[k] = num(e[k]) ? e[k] : 0;
      break;
    case 'loot_found':
      if (!str(e.lootId)) return null;
      break;
    case 'toll_shown':
      if (!str(e.site)) return null;
      break;
    case 'toll_passed':
    case 'toll_skipped':
      if (!str(e.site)) return null;
      e.minutes = num(e.minutes) ? e.minutes : 0;
      break;
    case 'advent_opened':
      if (!needs(num(e.year), num(e.door))) return null;
      e.cost = num(e.cost) ? e.cost : 0;
      e.xp = num(e.xp) ? e.xp : 0;
      e.cardId = str(e.cardId) ? e.cardId : '';
      break;
    case 'raid_won':
      if (!needs(str(e.raidId), str(e.weekend))) return null;
      e.xp = num(e.xp) ? e.xp : 0;
      break;
    case 'feature_unlocked':
      if (!Array.isArray(e.ids)) return null;
      e.ids = (e.ids as unknown[]).filter(str);
      break;
    case 'letter_read':
      if (!str(e.week)) return null;
      break;
    case 'card_made':
      if (!isObj(e.card) || !str(e.card.id)) return null;
      break;
    case 'card_removed':
      if (!str(e.cardId)) return null;
      break;
  }
  return e as unknown as PipEvent;
}

/** Cleans a whole saved log, oldest first. Unknown or broken records are left out (and counted). */
export function migrateEvents(raw: readonly unknown[]): { events: PipEvent[]; dropped: number } {
  const events: PipEvent[] = [];
  for (const r of raw) {
    const e = cleanEvent(r);
    if (e) events.push(e);
  }
  events.sort((a, b) => a.ts - b.ts || (a.id ?? 0) - (b.id ?? 0));
  return { events, dropped: raw.length - events.length };
}

export interface UpgradeResult {
  /** Events to append, in order. */
  append: PipEventInput[];
  /** Settings fields to set. */
  settings: { onboarded?: boolean };
}

/**
 * What changes when saved data moves from version `from` to DATA_VERSION.
 * 0 → 1 (v0.5): someone who already used Pip keeps every card type and screen
 * they had (gradual unlocks only apply to new installs) and skips onboarding.
 */
export function upgrade(from: number, events: readonly PipEvent[], unlocks: readonly UnlockInfo[]): UpgradeResult {
  const out: UpgradeResult = { append: [], settings: {} };
  if (from < 1 && events.some((e) => e.type === 'card_answered')) {
    out.append.push({ type: 'feature_unlocked', ids: unlocks.map((u) => u.id), silent: true });
    out.settings.onboarded = true;
  }
  return out;
}
