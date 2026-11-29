// Gradual unlocks: card types and screens open as Pip levels up, so there is
// always something new to find. Pure; the level comes from computeStats.
import type { CardType, Screen, UnlockInfo } from '../content/schema.ts';
import type { PipEvent } from './events.ts';

/** Unlock ids the user has been shown (or that an upgrade marked found). */
export function foundUnlocks(events: readonly PipEvent[]): Set<string> {
  const out = new Set<string>();
  for (const e of events) if (e.type === 'feature_unlocked') for (const id of e.ids) out.add(id);
  return out;
}

/** Open now: reached by level, or found before (earned is forever, even if levels are rebalanced). */
export function openUnlocks(level: number, events: readonly PipEvent[], unlocks: readonly UnlockInfo[]): Set<string> {
  const found = foundUnlocks(events);
  return new Set(unlocks.filter((u) => u.level <= level || found.has(u.id)).map((u) => u.id));
}

/** Card types not open yet. Types no unlock mentions are always open. */
export function lockedTypes(open: ReadonlySet<string>, unlocks: readonly UnlockInfo[]): Set<CardType> {
  const out = new Set<CardType>();
  for (const u of unlocks) if (!open.has(u.id)) for (const t of u.types ?? []) out.add(t);
  return out;
}

/** Screens open now. Screens no unlock mentions are always open. */
export function screenOpen(screen: Screen, open: ReadonlySet<string>, unlocks: readonly UnlockInfo[]): boolean {
  const u = unlocks.find((x) => x.screen === screen);
  return !u || open.has(u.id);
}

/** Unlocks reached but not shown yet, lowest level first. */
export function pendingUnlocks(level: number, events: readonly PipEvent[], unlocks: readonly UnlockInfo[]): UnlockInfo[] {
  const found = foundUnlocks(events);
  return unlocks.filter((u) => u.level <= level && !found.has(u.id)).sort((a, b) => a.level - b.level);
}

/** The next unlock still ahead, for a teaser. */
export function nextUnlock(level: number, events: readonly PipEvent[], unlocks: readonly UnlockInfo[]): UnlockInfo | null {
  const found = foundUnlocks(events);
  return [...unlocks].sort((a, b) => a.level - b.level).find((u) => u.level > level && !found.has(u.id)) ?? null;
}
