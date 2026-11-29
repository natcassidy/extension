// Habit counters: named numbers computed from the event log, read by
// {"stat": …} trait conditions. The tracker is fed one event at a time so
// the Pip engine knows each counter's value at the moment a trait is earned.
// Pure apart from its own state: local time of day comes from `new Date(ts)`.
import { STATS, type StatName } from '../content/constants.ts';
import type { Rules } from '../content/schema.ts';
import { repOf, type PipEvent } from './events.ts';
import { hash01 } from './rng.ts';

export type HabitStats = Record<StatName, number>;

const DAY = 86_400_000;

export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Days since a fixed local epoch, for counting windows of days. */
export function dayNumber(ts: number): number {
  const d = new Date(ts);
  return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY);
}

/** Whether a right answer drops a Golden Feather. Deterministic per event. */
export function dropsGoldenFeather(e: { ts: number; cardId: string }, rules: Rules): boolean {
  return hash01(`feather:${e.ts}:${e.cardId}`) < rules.loot.goldenFeather;
}

export class HabitTracker {
  readonly stats: HabitStats = Object.fromEntries(STATS.map((s) => [s, 0])) as HabitStats;
  private days = new Set<string>();
  private dayNums = new Set<number>();
  private early = new Set<string>();
  private night = new Set<string>();
  private lunch = new Set<string>();
  private weekendKeys = new Set<string>();
  private typesByDay = new Map<string, Set<string>>();
  private monthCounts = new Map<string, number>();
  private lifeByDay = new Map<string, number>();
  private lastRep: number | null = null;
  private sessionReps = 0;
  private combo = 0;
  private run = 0;
  private hatchAt: number | null = null;
  private made = new Set<string>();
  private doors = new Map<number, Set<number>>();
  private rules: Rules;

  constructor(rules: Rules) {
    this.rules = rules;
  }

  /** Pip hatched at this time (for the hatch-day anniversary). */
  setHatch(ts: number): void {
    this.hatchAt ??= ts;
  }

  bump(stat: StatName, by = 1): void {
    this.stats[stat] += by;
  }

  add(e: PipEvent): void {
    const s = this.stats;
    switch (e.type) {
      case 'toll_shown':
        s.tollVisits += 1;
        return;
      case 'pun_laughed':
        s.punsLaughed += 1;
        return;
      case 'exam_passed':
        s.examPassed = 1;
        return;
      case 'boss_finished':
        if (!e.won) return;
        if (e.bossId.startsWith('practice-')) s.practiceBeaten += 1;
        else s.bossesBeaten += 1;
        if (e.hints === 0) s.bossNoHints += 1;
        return;
      case 'card_made':
        this.made.add(e.card.id);
        s.cardsMade = this.made.size;
        return;
      case 'advent_opened': {
        const set = this.doors.get(e.year) ?? new Set<number>();
        set.add(e.door);
        this.doors.set(e.year, set);
        s.adventDoors = Math.max(s.adventDoors, set.size);
        return;
      }
      case 'life_win_logged': {
        const key = `${e.kind}:${dayKey(e.ts)}`;
        const n = (this.lifeByDay.get(key) ?? 0) + 1;
        this.lifeByDay.set(key, n);
        if (n <= this.rules.lifeWins.perDayCap) s[`life:${e.kind}`] += 1;
        if (e.kind === 'video' && e.published) s['life:published'] += 1;
        return;
      }
    }
    const rep = repOf(e, this.rules.research.difficulty);
    if (!rep) return;
    this.addRep(e, rep.ts, rep.correct);
  }

  private addRep(e: PipEvent, ts: number, correct: boolean): void {
    const s = this.stats;
    const h = this.rules.habits;
    const d = new Date(ts);
    const hour = d.getHours();
    const day = dayKey(ts);

    // Days.
    if (!this.days.has(day)) {
      this.days.add(day);
      const n = dayNumber(ts);
      this.dayNums.add(n);
      s.activeDays += 1;
      let inWindow = 0;
      for (let i = 0; i < h.steadyWindowDays; i++) if (this.dayNums.has(n - i)) inWindow += 1;
      s.steadyWindow = Math.max(s.steadyWindow, inWindow);
    }
    if (hour >= 4 && hour < h.earlyBefore && !this.early.has(day)) {
      this.early.add(day);
      s.earlyDays += 1;
    }
    if ((hour >= h.nightFrom || hour < 4) && !this.night.has(day)) {
      this.night.add(day);
      s.nightDays += 1;
    }
    if (hour >= h.lunchFrom && hour < h.lunchTo && !this.lunch.has(day)) {
      this.lunch.add(day);
      s.lunchDays += 1;
    }
    const dow = d.getDay();
    if (dow === 0 || dow === 6) {
      const sat = new Date(d);
      sat.setDate(d.getDate() - (dow === 0 ? 1 : 0));
      const key = dayKey(sat.getTime());
      if (!this.weekendKeys.has(key)) {
        this.weekendKeys.add(key);
        s.weekends += 1;
      }
    }

    // Sessions, combos and comebacks.
    const gap = this.lastRep === null ? Infinity : ts - this.lastRep;
    if (this.lastRep !== null && gap >= h.comebackDays * DAY) s.comebacks += 1;
    if (gap > this.rules.sessionGapMinutes * 60_000) {
      this.sessionReps = 0;
      this.combo = 0;
      if (hour >= this.rules.day.lateNightHour || hour < 4) s.lateSessions += 1;
    }
    this.lastRep = ts;
    this.sessionReps += 1;
    s.bestSitting = Math.max(s.bestSitting, this.sessionReps);
    if (this.sessionReps <= h.warmupCards) s.warmupCards += 1;
    if (correct) {
      this.combo += 1;
      this.run += 1;
      if (this.combo === 8) s.combos8 += 1;
    } else {
      this.combo = 0;
      this.run = 0;
    }
    s.bestCombo = Math.max(s.bestCombo, this.combo);
    s.bestCleanRun = Math.max(s.bestCleanRun, this.run);

    // Card kinds.
    const type = e.type === 'research_logged' ? 'research_quest' : e.type === 'card_answered' ? e.cardType : undefined;
    if (type) {
      const set = this.typesByDay.get(day) ?? new Set<string>();
      set.add(type);
      this.typesByDay.set(day, set);
      s.typesInDay = Math.max(s.typesInDay, set.size);
    }
    if (e.type === 'research_logged') s.researchQuests += 1;
    if (e.type === 'card_answered') {
      if (e.at === 'toll') s.tollCards += 1;
      if (correct && e.ms > 0 && e.ms < h.fastMs) s.fastCorrect += 1;
      if (correct && e.cardType === 'spot_the_bug') s.bugsSolved += 1;
      if (correct && (e.seconds ?? 0) > this.rules.sizes.shortMaxSeconds) s.longFinished += 1;
      if (correct && dropsGoldenFeather(e, this.rules)) s.goldenFeathers += 1;
    }

    // Calendar.
    const month = d.getMonth() + 1;
    const date = d.getDate();
    if (hour === 0 && d.getMinutes() < h.midnightMinutes) s.midnightCards += 1;
    if (month === 12) s.decemberCards += 1;
    if (month === 1 && date === 1) s.newYearCards += 1;
    if (month === 10 && date === 31) s.halloweenCards += 1;
    const best = { 4: 'aprilBest', 7: 'julyBest', 10: 'octoberBest' } as const;
    const stat = best[month as keyof typeof best];
    if (stat) {
      const key = `${d.getFullYear()}-${month}`;
      const n = (this.monthCounts.get(key) ?? 0) + 1;
      this.monthCounts.set(key, n);
      s[stat] = Math.max(s[stat], n);
    }
    if (this.hatchAt !== null) {
      const hd = new Date(this.hatchAt);
      if (d.getFullYear() > hd.getFullYear() && month === hd.getMonth() + 1 && date === hd.getDate()) s.hatchdayCards += 1;
    }
  }
}

/** Every counter for a whole log at once. */
export function habitStats(events: readonly PipEvent[], rules: Rules): HabitStats {
  const t = new HabitTracker(rules);
  for (const e of events) t.add(e);
  return t.stats;
}
