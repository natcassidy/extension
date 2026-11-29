// Seasonal events: the December advent calendar (and the feathers that open
// missed doors), weekend raids, and night mode. All pure, computed from the
// event log; callers pass `now`. Local dates come from `new Date(ts)`.
import type { RaidInfo, Rules } from '../content/schema.ts';
import { repOf, type PipEvent } from './events.ts';
import { dayKey, dayNumber } from './habits.ts';

const DAY = 86_400_000;

// ---------- Feathers ----------

export interface Feathers {
  earned: number;
  spent: number;
  balance: number;
}

/** Pip sheds a feather for every `correctPerFeather` right answers. Only missed advent doors spend them. */
export function feathers(events: readonly PipEvent[], rules: Rules): Feathers {
  let correct = 0;
  let spent = 0;
  for (const e of events) {
    const rep = repOf(e, rules.research.difficulty);
    if (rep?.correct) correct += 1;
    else if (e.type === 'advent_opened') spent += e.cost;
  }
  const earned = Math.floor(correct / rules.advent.correctPerFeather);
  return { earned, spent, balance: Math.max(0, earned - spent) };
}

// ---------- Advent calendar ----------

export interface AdventDoor {
  door: number;
  opened: boolean;
  /** Its day has come (and it's still December). */
  available: boolean;
  /** Today's door: free. */
  today: boolean;
  /** Feathers to open it now. */
  cost: number;
}

export interface AdventState {
  /** It's December. */
  active: boolean;
  year: number;
  doors: AdventDoor[];
  opened: number;
  feathers: Feathers;
}

export function adventState(events: readonly PipEvent[], now: number, rules: Rules): AdventState {
  const d = new Date(now);
  const year = d.getFullYear();
  const active = d.getMonth() === 11;
  const date = d.getDate();
  const opened = new Set(events.flatMap((e) => (e.type === 'advent_opened' && e.year === year ? [e.door] : [])));
  const doors: AdventDoor[] = [];
  for (let door = 1; door <= rules.advent.lastDoor; door++) {
    const today = active && door === date;
    doors.push({
      door,
      opened: opened.has(door),
      available: active && door <= date,
      today,
      cost: today ? 0 : rules.advent.missedDoorFeathers,
    });
  }
  return { active, year, doors, opened: opened.size, feathers: feathers(events, rules) };
}

/** Whether a door can be opened now with the feathers in hand. */
export function canOpenDoor(state: AdventState, door: number): boolean {
  const d = state.doors[door - 1];
  return !!d && d.available && !d.opened && d.cost <= state.feathers.balance;
}

// ---------- Weekend raids ----------

/** Local date (YYYY-MM-DD) of the Saturday of the weekend `ts` falls in, or null on a weekday. */
export function weekendOf(ts: number): string | null {
  const d = new Date(ts);
  const dow = d.getDay();
  if (dow !== 0 && dow !== 6) return null;
  const sat = new Date(d);
  sat.setDate(d.getDate() - (dow === 0 ? 1 : 0));
  return dayKey(sat.getTime());
}

/** Midnight at the start of a YYYY-MM-DD local date. */
function startOf(key: string): number {
  const [y, m, day] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, day).getTime();
}

export interface RaidState {
  raid: RaidInfo;
  /** Times this monster has been beaten before (rematches after the whole set). */
  round: number;
  hp: number;
  /** Hits so far (right answers on weekends since the last win), capped at hp. */
  damage: number;
  /** Health reached zero; the win waits to be shown. */
  beaten: boolean;
  /** It's the weekend now, so the monster is by the nest. */
  here: boolean;
  /** This weekend's monster has already been beaten and shown. */
  wonThisWeekend: boolean;
  /** Saturday of the current or next weekend. */
  weekend: string;
  /** Saturday of the weekend the final hit landed, once beaten (logged with the win). */
  beatenOn: string | null;
}

/**
 * The raid monster now. Every right answer on a Saturday or Sunday is a hit.
 * A monster that isn't beaten stays, wounded, until a later weekend: missing
 * a weekend costs nothing. One win per weekend; the next monster comes the
 * weekend after. Hits count from `from` (when raids open, e.g. at fledgling).
 */
export function raidState(events: readonly PipEvent[], now: number, rules: Rules, raids: readonly RaidInfo[], from: number | null): RaidState | null {
  if (raids.length === 0 || from === null) return null;
  const wins = events.filter((e): e is Extract<PipEvent, { type: 'raid_won' }> => e.type === 'raid_won');
  const lastWin = wins.at(-1);
  const weekendNow = weekendOf(now);
  const wonThisWeekend = !!lastWin && weekendNow !== null && lastWin.weekend === weekendNow;
  // The monster on show: the one just beaten this weekend, or the next one.
  const index = wonThisWeekend ? wins.length - 1 : wins.length;
  const raid = raids[index % raids.length]!;
  const round = Math.floor(index / raids.length);
  const since = Math.max(from, wonThisWeekend ? (wins.at(-2)?.ts ?? -Infinity) : (lastWin?.ts ?? -Infinity));
  const until = wonThisWeekend ? lastWin!.ts : now;

  let damage = 0;
  let firstHitWeekend: string | null = null;
  let beatenOn: string | null = null;
  let hp: number | null = null;
  for (const e of events) {
    if (e.ts <= since || e.ts > until) continue;
    const rep = repOf(e, rules.research.difficulty);
    if (!rep?.correct) continue;
    const w = weekendOf(e.ts);
    if (w === null) continue;
    if (firstHitWeekend === null) {
      firstHitWeekend = w;
      hp = raidHp(events, startOf(w), rules);
    }
    damage += 1;
    if (beatenOn === null && damage >= hp!) beatenOn = w;
  }
  let weekend = weekendNow;
  if (weekend === null) {
    const next = new Date(now);
    next.setDate(next.getDate() + ((6 - next.getDay() + 7) % 7));
    weekend = dayKey(next.getTime());
  }
  hp ??= raidHp(events, startOf(weekend), rules);
  return {
    raid,
    round,
    hp,
    damage: Math.min(damage, hp),
    beaten: !wonThisWeekend && damage >= hp,
    here: weekendNow !== null,
    wonThisWeekend,
    weekend,
    beatenOn: wonThisWeekend ? lastWin!.weekend : beatenOn,
  };
}

/** About one active day of right answers (from the days before `at`), clamped. */
export function raidHp(events: readonly PipEvent[], at: number, rules: Rules): number {
  const r = rules.raids;
  const from = at - r.lookbackDays * DAY;
  let correct = 0;
  const days = new Set<number>();
  for (const e of events) {
    if (e.ts < from || e.ts >= at) continue;
    const rep = repOf(e, rules.research.difficulty);
    if (!rep) continue;
    days.add(dayNumber(e.ts));
    if (rep.correct) correct += 1;
  }
  const pace = days.size > 0 ? correct / days.size : 0;
  return Math.max(r.minHp, Math.min(r.maxHp, Math.round(pace * r.hpPerActiveDay)));
}

/** Monsters beaten, oldest first (for the journal). */
export function raidsWon(events: readonly PipEvent[]): { raidId: string; at: number }[] {
  return events.flatMap((e) => (e.type === 'raid_won' ? [{ raidId: e.raidId, at: e.ts }] : []));
}

// ---------- Night mode ----------

export type NightSetting = 'auto' | 'on' | 'off';

/** The darker palette: from lateNightHour until Pip wakes, unless the user chose otherwise. */
export function isNightMode(now: number, rules: Rules, setting: NightSetting): boolean {
  if (setting !== 'auto') return setting === 'on';
  const h = new Date(now).getHours();
  return h >= rules.day.lateNightHour || h < rules.day.wakeHour;
}
