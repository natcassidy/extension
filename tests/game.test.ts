import { describe, expect, it } from 'vitest';
import type { BossInfo, DailyQuestInfo, Trait } from '../src/content/schema.ts';
import type { PipEvent } from '../src/engine/events.ts';
import { activeBoss, bossResult, bossStatus, dailyQuests, isoWeek, minuteBank, offerableBosses, pickBossCards } from '../src/engine/game.ts';
import { habitStats } from '../src/engine/habits.ts';
import { chooseShown, computePip, speciesFor, traitLook, traitProgress } from '../src/engine/pip.ts';
import { seededRng } from '../src/engine/rng.ts';
import { comboMultiplier, computeStats } from '../src/engine/stats.ts';
import traitsJson from '../content/traits.json';
import questsJson from '../content/quests.json';
import bossesJson from '../content/bosses.json';
import lootJson from '../content/loot.json';
import { answered, card, rules } from './helpers.ts';

const traits = traitsJson.traits as Trait[];
const byId = new Map(traits.map((t) => [t.id, t]));
const palettes = lootJson.palettes.map((p) => p.id);
const config = { rules, traits, palettes };
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** Monday 30 Nov 2026, 19:00 local. */
const T0 = new Date(2026, 10, 30, 19, 0).getTime();

type SkillId = Parameters<typeof card>[1];
function run(skill: SkillId, n: number, start: number, correct = true, extra: Partial<PipEvent> = {}): PipEvent[] {
  const c = card('x', skill, 1);
  return Array.from({ length: n }, (_, i) => ({ ...answered(c, correct, start + i * MIN), ...extra }) as PipEvent);
}
const life = (kind: 'video' | 'code' | 'reading', ts: number, published = false): PipEvent => ({ v: 1, ts, type: 'life_win_logged', kind, ...(published ? { published } : {}) });

describe('the catalogue', () => {
  it('has 107 traits across nine families, as the plan lists', () => {
    expect(traits).toHaveLength(107);
    const count = (f: string) => traits.filter((t) => t.family === f).length;
    expect([count('skill'), count('life'), count('pair'), count('grand'), count('habit'), count('voice'), count('nest'), count('rare'), count('seasonal')]).toEqual([
      24, 9, 15, 5, 16, 8, 12, 10, 8,
    ]);
  });

  it('every pair of skills has exactly one combo', () => {
    const pairs = traits.filter((t) => t.family === 'pair').map((t) => [...t.parents!].sort().join('+'));
    expect(new Set(pairs).size).toBe(15);
  });

  it('only secrets carry riddles, and nothing is earned by failing or being away (except Comeback Kid)', () => {
    for (const t of traits) if (t.riddle) expect(t.family).toBe('rare');
    const json = JSON.stringify(traits.map((t) => [t.how, t.when]));
    expect(json).not.toMatch(/miss|wrong|skip/i);
  });
});

describe('habit counters', () => {
  it('counts days, times of day, weekends and sittings', () => {
    const sat = new Date(2026, 10, 28, 8, 0).getTime(); // Saturday 8 AM
    const events = [...run('sql', 3, sat), ...run('sql', 2, sat + DAY + 15 * HOUR), ...run('aws', 20, T0)];
    const s = habitStats(events, rules);
    expect(s.activeDays).toBe(3);
    expect(s.earlyDays).toBe(1);
    expect(s.nightDays).toBe(1); // Sunday 23:00
    expect(s.weekends).toBe(1);
    expect(s.bestSitting).toBe(20);
    expect(s.bestCombo).toBe(20);
    expect(s.combos8).toBe(1);
    expect(s.warmupCards).toBe(3 + 2 + 3);
  });

  it('a miss resets the combo; a long gap starts a new sitting', () => {
    const events = [...run('sql', 5, T0), ...run('sql', 1, T0 + 10 * MIN, false), ...run('sql', 3, T0 + 11 * MIN), ...run('sql', 4, T0 + 3 * HOUR)];
    const s = habitStats(events, rules);
    expect(s.bestCombo).toBe(5);
    expect(s.bestSitting).toBe(9);
  });

  it('counts comebacks after a week away', () => {
    const events = [...run('sql', 2, T0), ...run('sql', 2, T0 + 8 * DAY)];
    expect(habitStats(events, rules).comebacks).toBe(1);
  });

  it('caps life wins per kind per day', () => {
    const events = Array.from({ length: 5 }, (_, i) => life('code', T0 + i * MIN));
    expect(habitStats(events, rules)['life:code']).toBe(rules.lifeWins.perDayCap);
  });
});

describe('Stage 4 traits', () => {
  const grown = (more: PipEvent[]) => computePip([...run('math', rules.growth.fledgling, T0 - 30 * DAY), ...more], T0 + DAY, config);

  it('pair combos need both parents at tier 2 and fresh', () => {
    const fed = [...run('aws', 50, T0 - 5 * DAY), ...run('java', 50, T0 - 4 * DAY)];
    expect(grown(fed).earned.map((e) => e.id)).toContain('backend-bird');
    // Same food, but AWS went stale before Java caught up: no combo yet.
    const stale = [...run('aws', 50, T0 - 60 * DAY), ...run('java', 50, T0 - DAY)];
    expect(grown(stale).earned.map((e) => e.id)).not.toContain('backend-bird');
  });

  it('a combo fades with its most faded parent', () => {
    const t = byId.get('backend-bird')!;
    expect(traitLook(t, { looks: { aws: 'fresh', java: 'dusty', sql: 'fresh', math: 'fresh', french: 'fresh', research: 'fresh' } })).toBe('dusty');
    expect(traitLook(t, { looks: { aws: 'faded', java: 'dusty', sql: 'fresh', math: 'fresh', french: 'fresh', research: 'fresh' } })).toBe('faded');
  });

  it('life wins earn their traits and nest decorations', () => {
    const logs = Array.from({ length: 10 }, (_, i) => life('video', T0 - (20 - i) * DAY));
    const ids = grown([...logs, life('video', T0, true)]).earned.map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(['on-air', 'film-camera', 'premiere', 'premiere-night']));
    expect(ids).not.toContain('director');
  });

  it('reports progress for habit traits', () => {
    const s = grown([]);
    expect(traitProgress(byId.get('combo-crest')!, s, rules)).toBeNull(); // 100 right in a row
    expect(traitProgress(byId.get('voice-punny')!, s, rules)).toEqual({ kind: 'stat', stat: 'punsLaughed', have: 0, need: 10 });
  });

  it('Equilibrium needs every skill at tier 2+, within one tier', () => {
    const all = (['java', 'aws', 'sql', 'math', 'french', 'research'] as const).flatMap((k, i) => run(k, 55, T0 - (10 - i) * DAY));
    // Tier 1 everywhere isn't enough.
    const low = (['java', 'aws', 'sql', 'math', 'french', 'research'] as const).flatMap((k, i) => run(k, 12, T0 - (10 - i) * DAY));
    expect(grown(low).earned.map((e) => e.id)).not.toContain('equilibrium');
    expect(grown(all).earned.map((e) => e.id)).toContain('equilibrium');
    expect(grown(all.filter((e) => e.type !== 'card_answered' || e.skill !== 'research')).earned.map((e) => e.id)).not.toContain('equilibrium');
  });
});

describe('adulthood and moults', () => {
  it('needs 1,500 reps and 30 active days, then moults into the main food', () => {
    const days = Array.from({ length: 40 }, (_, d) => run(d < 30 ? 'math' : 'aws', 40, T0 + d * DAY)).flat();
    const s = computePip(days, T0 + 40 * DAY, config);
    expect(s.stage).toBe('adult');
    expect(s.moults).toHaveLength(1);
    // 1,500 reps arrive on day 38: the last 30 days were mostly pie.
    expect(s.species).toBe('crow');
  });

  it('Kingfisher when no food is above 30%', () => {
    const skills = ['java', 'aws', 'sql', 'math', 'french', 'research'] as const;
    const meals = skills.flatMap((k, i) => Array.from({ length: 10 }, (_, j) => ({ ts: T0 + (i * 10 + j) * MIN, food: ({ java: 'coffee', aws: 'cloud', sql: 'cracker', math: 'pie', french: 'croissant', research: 'ink' } as const)[k] })));
    expect(speciesFor(meals, T0 + DAY, rules, [{ id: 'kingfisher', name: 'K', food: 'balanced', personality: '' }, { id: 'crow', name: 'C', food: 'pie', personality: '' }])).toBe('kingfisher');
  });

  it('re-moults each season and keeps the history', () => {
    const days = Array.from({ length: 140 }, (_, d) => run(d < 100 ? 'math' : 'french', 40, T0 + d * DAY)).flat();
    const s = computePip(days, T0 + 140 * DAY, config);
    expect(s.moults.length).toBe(2);
    expect(s.moults[0]!.species).toBe('crow');
    expect(s.moults[1]!.species).toBe('parrot');
  });
});

describe('loot', () => {
  it('drops are deterministic and roughly at the stated rate', () => {
    const events = run('sql', 3000, T0);
    const a = computePip(events, T0 + 3000 * MIN, config);
    const b = computePip(events, T0 + 3000 * MIN, config);
    expect(a.stats.goldenFeathers).toBe(b.stats.goldenFeathers);
    expect(a.stats.goldenFeathers).toBeGreaterThan(10);
    expect(a.stats.goldenFeathers).toBeLessThan(55);
    expect(a.palettes.length).toBeGreaterThan(0);
    expect(a.palettes).toEqual(b.palettes);
  });

  it('rare cards are worth more XP, before the combo', () => {
    const c = card('x', 'sql', 2);
    const plain = computeStats([answered(c, true, T0)], T0, rules).xp;
    const rare = computeStats([{ ...answered(c, true, T0), rare: true } as PipEvent], T0, rules).xp;
    expect(rare).toBe(Math.round(plain * rules.loot.rareCardXp));
  });
});

describe('combo meter', () => {
  it('adds a step per right answer, capped, and a miss just resets it', () => {
    expect(comboMultiplier(1, rules)).toBe(1);
    expect(comboMultiplier(2, rules)).toBeCloseTo(1 + rules.combo.step);
    expect(comboMultiplier(100, rules)).toBe(rules.combo.maxMultiplier);
    const c = card('x', 'sql', 1);
    const base = rules.xp.correctBase + rules.xp.correctPerDifficulty;
    const three = computeStats([answered(c, true, T0), answered(c, true, T0 + MIN), answered(c, true, T0 + 2 * MIN)], T0 + 3 * MIN, rules).xp;
    expect(three).toBe(base + Math.round(base * 1.1) + Math.round(base * 1.2));
    const broken = computeStats([answered(c, true, T0), answered(c, false, T0 + MIN), answered(c, true, T0 + 2 * MIN)], T0 + 3 * MIN, rules).xp;
    expect(broken).toBe(base + rules.xp.wrong + base);
  });
});

describe('wardrobe', () => {
  const earned = [
    { id: 'beret', at: 1 },
    { id: 'golden-feather', at: 2 },
    { id: 'sky-architect', at: 3 },
    { id: 'voice-chatty', at: 4 },
    { id: 'voice-punny', at: 5 },
  ];
  it('auto shows the rarest per slot', () => {
    expect(chooseShown(earned, traits).head).toBe('golden-feather');
  });
  it('a pick wins, null hides the slot, unearned picks are ignored', () => {
    expect(chooseShown(earned, traits, { wardrobe: { mode: 'auto', picks: { head: 'beret' } } }).head).toBe('beret');
    expect(chooseShown(earned, traits, { wardrobe: { mode: 'auto', picks: { head: null } } }).head).toBeUndefined();
    expect(chooseShown(earned, traits, { wardrobe: { mode: 'auto', picks: { head: 'crown' } } }).head).toBe('golden-feather');
    expect(chooseShown(earned, traits, { wardrobe: { mode: 'auto', picks: { colour: 'palette:mint' } }, palettes: ['mint'] }).colour).toBe('palette:mint');
  });
  it('surprise me rotates by day and is stable within a day', () => {
    const w = { mode: 'surprise' as const, picks: {} };
    const days = Array.from({ length: 20 }, (_, i) => chooseShown(earned, traits, { wardrobe: w, day: `2026-12-${String(i + 1).padStart(2, '0')}` }).head);
    expect(new Set(days).size).toBeGreaterThan(1);
    expect(chooseShown(earned, traits, { wardrobe: w, day: '2026-12-01' })).toEqual(chooseShown(earned, traits, { wardrobe: w, day: '2026-12-01' }));
  });
});

describe('daily quests', () => {
  const pool = questsJson.quests as DailyQuestInfo[];
  it('three different kinds of quest, the same all day', () => {
    const q = dailyQuests([], T0, pool, rules);
    expect(q).toHaveLength(3);
    expect(new Set(q.map((x) => x.info.stat)).size).toBe(3);
    expect(dailyQuests([], T0 + HOUR, pool, rules).map((x) => x.info.id)).toEqual(q.map((x) => x.info.id));
  });
  it('progress comes from today only, and completion is logged', () => {
    const qs = dailyQuests(run('sql', 12, T0 - DAY), T0, pool, rules);
    expect(qs.every((x) => x.have === 0 || x.info.stat === 'lifeWins')).toBe(true);
    const today = run('sql', 12, T0);
    const ready = dailyQuests(today, T0 + HOUR, pool, rules).filter((x) => x.ready);
    expect(ready.length).toBeGreaterThan(0);
    const logged: PipEvent = { v: 1, ts: T0 + HOUR, type: 'quest_completed', questId: ready[0]!.info.id, day: '2026-11-30', xp: ready[0]!.info.xp };
    expect(dailyQuests([...today, logged], T0 + HOUR, pool, rules).find((x) => x.info.id === ready[0]!.info.id)!.done).toBe(true);
    expect(computeStats([...today, logged], T0 + HOUR, rules).xp).toBe(computeStats(today, T0 + HOUR, rules).xp + ready[0]!.info.xp);
  });
});

describe('bosses', () => {
  const bosses = (bossesJson.bosses as BossInfo[]).map((b) => ({ ...b, byDomain: b.byDomain ?? false }));
  const mini = bosses.find((b) => b.id === 'aws-mini-exam')!;
  it('ISO weeks start on Monday', () => {
    expect(isoWeek(new Date(2026, 10, 29, 12).getTime())).toBe('2026-W48'); // Sunday
    expect(isoWeek(T0)).toBe('2026-W49'); // Monday
    expect(isoWeek(new Date(2027, 0, 1).getTime())).toBe('2026-W53');
  });

  it('a run is started, answered and finished from events', () => {
    const cards = Array.from({ length: 30 }, (_, i) => ({ ...card(`q${i}`, 'aws', 3 + (i % 3)), type: 'scenario' as const, tags: [`aws-domain:${(i % 4) + 1}`] }));
    const ids = pickBossCards(mini, cards, seededRng(1), { 1: 30, 2: 26, 3: 24, 4: 20 });
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
    const week = isoWeek(T0);
    const start: PipEvent = { v: 1, ts: T0, type: 'boss_started', bossId: mini.id, week, cardIds: ids };
    const answers = ids.map((id, i) => ({ v: 1, ts: T0 + (i + 1) * MIN, type: 'card_answered', cardId: id, skill: 'aws', difficulty: 3, correct: i !== 2, choice: 0, ms: 3000, boss: `${mini.id}@${week}` }) as PipEvent);
    const run = activeBoss([start, ...answers], T0 + 10 * MIN)!;
    expect(run.answers).toHaveLength(5);
    expect(bossResult(run, mini)).toEqual({ won: true, correct: 4, total: 5, hints: 0 });
    const done: PipEvent = { v: 1, ts: T0 + 11 * MIN, type: 'boss_finished', bossId: mini.id, week, won: true, correct: 4, total: 5, hints: 0, xp: mini.xp };
    const log = [start, ...answers, done];
    expect(activeBoss(log, T0 + 12 * MIN)).toBeNull();
    expect(bossStatus(log, T0 + 12 * MIN, bosses).find((b) => b.info.id === mini.id)!.beaten).toBe(true);
    expect(offerableBosses(log, T0 + 12 * MIN, bosses).map((b) => b.id)).not.toContain(mini.id);
    // Next week it's back.
    expect(offerableBosses(log, T0 + 8 * DAY, bosses).map((b) => b.id)).toContain(mini.id);
    // Beating it counts for the Trophy Shelf and No Peeking.
    expect(habitStats(log, rules).bossesBeaten).toBe(1);
    expect(habitStats(log, rules).bossNoHints).toBe(1);
  });

  it('an abandoned run lapses after a day, with no penalty', () => {
    const start: PipEvent = { v: 1, ts: T0, type: 'boss_started', bossId: mini.id, week: isoWeek(T0), cardIds: ['a'] };
    expect(activeBoss([start], T0 + HOUR)).not.toBeNull();
    expect(activeBoss([start], T0 + 2 * DAY)).toBeNull();
  });

  it('the practice exam is spread over the domains by weight', () => {
    const practice = bosses.find((b) => b.id === 'practice-aws')!;
    const cards = Array.from({ length: 80 }, (_, i) => ({ ...card(`q${i}`, 'aws', 3), type: 'scenario' as const, tags: [`aws-domain:${(i % 4) + 1}`] }));
    const ids = pickBossCards(practice, cards, seededRng(2), { 1: 30, 2: 26, 3: 24, 4: 20 });
    const domain = (id: string) => cards.find((c) => c.id === id)!.tags[0];
    const per = (d: number) => ids.filter((id) => domain(id) === `aws-domain:${d}`).length;
    expect([per(1), per(2), per(3), per(4)]).toEqual([6, 5, 5, 4]);
  });
});

describe('minute bank', () => {
  it('a minute per card, two for longer ones, capped per day, spent at the toll', () => {
    const tiny = run('sql', 5, T0);
    expect(minuteBank(tiny, T0 + HOUR, rules, 20).balance).toBe(5);
    const longer = run('sql', 3, T0, true, { seconds: 120 } as Partial<PipEvent>);
    expect(minuteBank(longer, T0 + HOUR, rules, 20).balance).toBe(6);
    expect(minuteBank(run('sql', 50, T0), T0 + DAY / 2, rules, 20).balance).toBe(20);
    const spent: PipEvent = { v: 1, ts: T0 + HOUR, type: 'toll_passed', site: 'reddit.com', minutes: 4 };
    expect(minuteBank([...tiny, spent], T0 + 2 * HOUR, rules, 20).balance).toBe(1);
    // The cap is per day of earning, and the balance never passes it.
    const twoDays = [...run('sql', 30, T0), ...run('sql', 30, T0 + DAY)];
    const bank = minuteBank(twoDays, T0 + DAY + HOUR, rules, 20);
    expect(bank.balance).toBe(20);
    expect(bank.earnedToday).toBe(20);
  });
});

describe('reveal pacing', () => {
  const pacing = (now: number) => ({ now, rules, traits });
  const unlocked = (id: string, ts: number): PipEvent => ({ v: 1, ts, type: 'trait_unlocked', traitId: id });
  // Fed well enough that many traits are earned at once.
  const fed = [...run('sql', 60, T0 - 10 * DAY), ...run('aws', 60, T0 - 9 * DAY), ...run('math', 60, T0 - 8 * DAY)];

  it('a moment shows a few traits, oldest first; the rest wait', async () => {
    const { nextTraitMoment, pendingReveals } = await import('../src/engine/pip.ts');
    const s = computePip(fed, T0, config);
    expect(s.earned.length).toBeGreaterThan(rules.reveals.traitsPerMoment);
    const first = pendingReveals(s, fed, pacing(T0)).filter((r) => r.kind === 'trait');
    expect(first).toHaveLength(rules.reveals.traitsPerMoment);
    // Reveal them today: nothing more today, the next moment opens traitGapDays later.
    const seen = [...fed, ...first.map((r) => unlocked((r as { traitId: string }).traitId, T0))];
    expect(pendingReveals(s, seen, pacing(T0 + HOUR)).filter((r) => r.kind === 'trait')).toHaveLength(0);
    expect(nextTraitMoment(seen, pacing(T0 + DAY))).not.toBeNull();
    expect(pendingReveals(s, seen, pacing(T0 + rules.reveals.traitGapDays * DAY)).filter((r) => r.kind === 'trait')).toHaveLength(rules.reveals.traitsPerMoment);
    // Without pacing (the journal's view), every earned trait counts.
    expect(pendingReveals(s, seen).filter((r) => r.kind === 'trait').length).toBe(s.earned.length - first.length);
  });

  it('legendary drops never wait', async () => {
    const { pendingReveals } = await import('../src/engine/pip.ts');
    const s = computePip(fed, T0, config);
    const state = { ...s, earned: [...s.earned, { id: 'golden-feather', at: T0 }] };
    const seen = [...fed, unlocked(s.earned[0]!.id, T0 - DAY)];
    const out = pendingReveals(state, seen, pacing(T0)).filter((r) => r.kind === 'trait');
    expect(out).toEqual([{ kind: 'trait', traitId: 'golden-feather' }]);
  });
});
