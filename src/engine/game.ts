// The game layer around the cards: daily quests, weekly bosses and the
// toll's minute bank. All pure, computed from the event log.
import type { BossInfo, Card, DailyQuestInfo, DayStat, Rules, Skill } from '../content/schema.ts';
import { isCardEvent, repOf, type BossStartedEvent, type PipEvent } from './events.ts';
import { dayKey } from './habits.ts';
import { seededRng, hash01, shuffled, type Rng } from './rng.ts';

const DAY = 86_400_000;

// ---------- Daily quests ----------

export interface DailyQuest {
  info: DailyQuestInfo;
  have: number;
  /** Progress reached the goal. */
  ready: boolean;
  /** A quest_completed event has been logged (its XP counted). */
  done: boolean;
}

/** Today's numbers that quests ask about. */
export function dayStats(events: readonly PipEvent[], now: number, rules: Rules): Record<DayStat, number> {
  const today = dayKey(now);
  const out: Record<DayStat, number> = { cards: 0, correct: 0, skills: 0, combo: 0, longer: 0, lifeWins: 0, fast: 0 };
  const fed = new Set<Skill>();
  let combo = 0;
  let last = -Infinity;
  for (const e of events) {
    if (e.ts > now || dayKey(e.ts) !== today) continue;
    if (e.type === 'life_win_logged') {
      out.lifeWins += 1;
      continue;
    }
    if (isCardEvent(e)) {
      if (e.ts - last > rules.sessionGapMinutes * 60_000) combo = 0;
      last = e.ts;
    }
    const rep = repOf(e, rules.research.difficulty);
    if (!rep) continue;
    out.cards += 1;
    if (rep.correct) {
      out.correct += 1;
      fed.add(rep.skill);
      combo += 1;
    } else combo = 0;
    out.combo = Math.max(out.combo, combo);
    const seconds = e.type === 'card_answered' ? (e.seconds ?? 0) : rules.sizes.shortMaxSeconds + 1;
    if (seconds > rules.sizes.tinyMaxSeconds) out.longer += 1;
    if (e.type === 'card_answered' && rep.correct && e.ms > 0 && e.ms < rules.habits.fastMs) out.fast += 1;
  }
  out.skills = fed.size;
  return out;
}

/** The day's quests: `perDay` picked from the pool by the date, so they're the same all day. */
export function dailyQuests(events: readonly PipEvent[], now: number, pool: readonly DailyQuestInfo[], rules: Rules): DailyQuest[] {
  const day = dayKey(now);
  const rng = seededRng(Math.floor(hash01(`quests:${day}`) * 2 ** 31));
  const picked: DailyQuestInfo[] = [];
  for (const q of shuffled(pool, rng)) {
    // One quest per kind of number, so the three ask for different things.
    if (picked.length < rules.quests.perDay && !picked.some((p) => p.stat === q.stat)) picked.push(q);
  }
  const stats = dayStats(events, now, rules);
  const done = new Set(events.flatMap((e) => (e.type === 'quest_completed' && e.day === day ? [e.questId] : [])));
  return picked.map((info) => {
    const have = stats[info.stat];
    return { info, have: Math.min(have, info.gte), ready: have >= info.gte, done: done.has(info.id) };
  });
}

// ---------- Bosses ----------

/** ISO 8601 week of a local time, e.g. "2026-W48". Bosses reset on Mondays. */
export function isoWeek(ts: number): string {
  const d = new Date(ts);
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dow = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dow);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / DAY + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export interface BossRun {
  bossId: string;
  week: string;
  /** The tag on this run's card_answered events. */
  tag: string;
  cardIds: string[];
  startedAt: number;
  answers: { cardId: string; correct: boolean; revealed: boolean }[];
}

/** How long an unfinished run stays open before it quietly lapses (no penalty). */
const RUN_LIFETIME = DAY;

export const bossTag = (bossId: string, week: string) => `${bossId}@${week}`;

/** The boss run in progress, if any: started, not finished, not lapsed. */
export function activeBoss(events: readonly PipEvent[], now: number): BossRun | null {
  let run: BossRun | null = null;
  for (const e of events) {
    if (e.type === 'boss_started') {
      run = { bossId: e.bossId, week: e.week, tag: bossTag(e.bossId, e.week), cardIds: e.cardIds, startedAt: e.ts, answers: [] };
    } else if (e.type === 'boss_finished') {
      if (run && run.bossId === e.bossId && run.week === e.week) run = null;
    } else if (e.type === 'card_answered' && run && e.boss === run.tag) {
      if (!run.answers.some((a) => a.cardId === e.cardId)) run.answers.push({ cardId: e.cardId, correct: e.correct, revealed: !!e.revealed });
    }
  }
  if (run && now - run.startedAt > RUN_LIFETIME) return null;
  return run;
}

export interface BossStatus {
  info: BossInfo;
  /** Beaten this week (weekly bosses) or ever (others). */
  beaten: boolean;
  /** Times won, all time. */
  wins: number;
  /** Declined or tried today: don't offer again today. */
  restingToday: boolean;
}

export function bossStatus(events: readonly PipEvent[], now: number, bosses: readonly BossInfo[]): BossStatus[] {
  const week = isoWeek(now);
  const today = dayKey(now);
  return bosses.map((info) => {
    let beaten = false;
    let wins = 0;
    let restingToday = false;
    for (const e of events) {
      if (e.type === 'boss_finished' && e.bossId === info.id) {
        if (e.won) wins += 1;
        if (e.won && (!info.weekly || e.week === week)) beaten = true;
        if (dayKey(e.ts) === today) restingToday = true;
      } else if (e.type === 'offer_declined' && e.cardId === `boss-${info.id}` && dayKey(e.ts) === today) {
        restingToday = true;
      }
    }
    return { info, beaten, wins, restingToday };
  });
}

/** Weekly bosses that could be offered after a win right now. */
export function offerableBosses(events: readonly PipEvent[], now: number, bosses: readonly BossInfo[]): BossInfo[] {
  if (activeBoss(events, now)) return [];
  return bossStatus(events, now, bosses)
    .filter((b) => b.info.weekly && !b.beaten && !b.restingToday)
    .map((b) => b.info);
}

/** Cards for a run: the boss's skill and types, at or above its difficulty, spread over AWS domains if asked. */
export function pickBossCards(boss: BossInfo, cards: readonly Card[], rng: Rng, domainWeights?: Record<number, number>): string[] {
  let pool = cards.filter((c) => c.skill === boss.skill && boss.types.includes(c.type) && c.difficulty >= boss.minDifficulty);
  if (pool.length < boss.count) {
    pool = cards.filter((c) => c.skill === boss.skill && boss.types.includes(c.type)).sort((a, b) => b.difficulty - a.difficulty);
  }
  const order = shuffled(pool, rng);
  if (!boss.byDomain || !domainWeights) return order.slice(0, boss.count).map((c) => c.id);
  // Largest remainder: each domain gets its share of the count.
  const total = Object.values(domainWeights).reduce((a, b) => a + b, 0);
  const domains = Object.keys(domainWeights).map(Number);
  const shares = domains.map((d) => ({ d, exact: (domainWeights[d]! / total) * boss.count }));
  const want = new Map(shares.map((s) => [s.d, Math.floor(s.exact)]));
  let left = boss.count - [...want.values()].reduce((a, b) => a + b, 0);
  for (const s of [...shares].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
    if (left-- <= 0) break;
    want.set(s.d, want.get(s.d)! + 1);
  }
  const domainOf = (c: Card) => Number(c.tags.find((t) => t.startsWith('aws-domain:'))?.slice(11) ?? 0);
  const out: string[] = [];
  for (const d of domains) out.push(...order.filter((c) => domainOf(c) === d).slice(0, want.get(d)).map((c) => c.id));
  for (const c of order) if (out.length < boss.count && !out.includes(c.id)) out.push(c.id);
  return shuffled(out, rng);
}

/** The result of a finished run. */
export function bossResult(run: BossRun, boss: BossInfo): { won: boolean; correct: number; total: number; hints: number } {
  const correct = run.answers.filter((a) => a.correct).length;
  return { won: correct >= boss.pass, correct, total: run.cardIds.length, hints: run.answers.filter((a) => a.revealed).length };
}

export type { BossStartedEvent };

// ---------- The toll's minute bank ----------

export interface MinuteBank {
  /** Minutes ready to spend. Never above the daily cap. */
  balance: number;
  earnedToday: number;
  cap: number;
}

/**
 * Each answered card banks a minute (two for longer cards), up to `cap`
 * minutes earned per day, and the balance never grows past `cap`. Spending
 * happens at the toll. Nothing expires.
 */
export function minuteBank(events: readonly PipEvent[], now: number, rules: Rules, cap: number): MinuteBank {
  let balance = 0;
  let earnedDay = '';
  let earned = 0;
  for (const e of events) {
    if (e.ts > now) break;
    if (e.type === 'toll_passed') {
      balance = Math.max(0, balance - e.minutes);
      continue;
    }
    const rep = repOf(e, rules.research.difficulty);
    if (!rep) continue;
    const day = dayKey(e.ts);
    if (day !== earnedDay) {
      earnedDay = day;
      earned = 0;
    }
    const seconds = e.type === 'card_answered' ? (e.seconds ?? 0) : rules.sizes.shortMaxSeconds + 1;
    const gain = Math.min(seconds > rules.sizes.tinyMaxSeconds ? rules.toll.longerMinutes : rules.toll.tinyMinutes, cap - earned);
    if (gain <= 0) continue;
    earned += gain;
    balance = Math.min(cap, balance + gain);
  }
  return { balance, earnedToday: earnedDay === dayKey(now) ? earned : 0, cap };
}
