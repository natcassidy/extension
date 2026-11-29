// Upgrades between versions: saved data shaped exactly as v0.1 to v0.4 wrote
// it must load, compute and keep everything the user earned.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { pipConfig, unlocks } from '../src/content/data.ts';
import { computePip, pendingReveals } from '../src/engine/pip.ts';
import { computeStats } from '../src/engine/stats.ts';
import { openUnlocks, lockedTypes } from '../src/engine/unlocks.ts';
import { _resetForTests, appendEvent, loadEventsWithReport, replaceAllEvents } from '../src/storage/eventLog.ts';
import { makeExport, packBackup, parseImport, unpackBackup, SYNC_BUDGET } from '../src/storage/backup.ts';
import { DATA_VERSION, cleanEvent, migrateEvents, upgrade } from '../src/storage/migrate.ts';
import { normalizeSettings } from '../src/storage/settings.ts';
import type { PipEvent } from '../src/engine/events.ts';
import { rules } from './helpers.ts';

const T0 = new Date(2026, 9, 5, 19, 0).getTime();
const MIN = 60_000;

/** v0.1 (Stage 1): only card_answered and card_skipped, no cardType/seconds, settings {priority, sound}. */
function v01(): { events: Record<string, unknown>[]; settings: unknown } {
  const events: Record<string, unknown>[] = [];
  for (let i = 0; i < 12; i++) {
    events.push({ id: i + 1, v: 1, ts: T0 + i * MIN, type: 'card_answered', cardId: `aws-s3-${i}`, skill: 'aws', difficulty: 1, correct: i % 4 !== 0, choice: 0, ms: 4000 });
  }
  events.push({ id: 13, v: 1, ts: T0 + 13 * MIN, type: 'card_skipped', cardId: 'sql-x', skill: 'sql', difficulty: 2 });
  return { events, settings: { priority: { aws: 'main', sql: 'steady', math: 'steady', java: 'steady', french: 'treat', research: 'treat' }, sound: true } };
}

/** v0.2 (Stage 2): adds trait_unlocked and stage_reached. */
function v02() {
  const base = v01();
  const n = base.events.length;
  base.events.push({ id: n + 1, v: 1, ts: T0 + 20 * MIN, type: 'stage_reached', stage: 'hatchling' });
  base.events.push({ id: n + 2, v: 1, ts: T0 + 21 * MIN, type: 'trait_unlocked', traitId: 'fluffy' });
  return base;
}

/** v0.3 (Stage 3): research quests, offers, live-card fields. */
function v03() {
  const base = v02();
  const n = base.events.length;
  base.events.push(
    { id: n + 1, v: 1, ts: T0 + 30 * MIN, type: 'research_video_added', videoId: 'v1', topic: 'A topic' },
    { id: n + 2, v: 1, ts: T0 + 31 * MIN, type: 'research_question_added', videoId: 'v1', questionId: 'q1', text: 'Who?' },
    { id: n + 3, v: 1, ts: T0 + 32 * MIN, type: 'research_logged', videoId: 'v1', questionId: 'q1', kind: 'answer', text: 'Someone', title: 'A book' },
    { id: n + 4, v: 1, ts: T0 + 33 * MIN, type: 'offer_declined', cardId: 'sql-live-1', skill: 'sql' },
    { id: n + 5, v: 1, ts: T0 + 34 * MIN, type: 'card_answered', cardId: 'sql-live-2', skill: 'sql', difficulty: 3, correct: true, choice: -1, ms: 90_000, attempts: 2, cardType: 'sql_query', seconds: 180 },
  );
  return base;
}

/** v0.4 (Stage 4): game layer events and the wardrobe and toll settings. */
function v04() {
  const base = v03();
  const n = base.events.length;
  base.events.push(
    { id: n + 1, v: 1, ts: T0 + 40 * MIN, type: 'life_win_logged', kind: 'reading', note: 'A chapter' },
    { id: n + 2, v: 1, ts: T0 + 41 * MIN, type: 'quest_completed', questId: 'cards-5', day: '2026-10-05', xp: 20 },
    { id: n + 3, v: 1, ts: T0 + 42 * MIN, type: 'boss_finished', bossId: 'aws-mini-exam', week: '2026-W41', won: true, correct: 4, total: 5, hints: 0, xp: 100 },
    { id: n + 4, v: 1, ts: T0 + 43 * MIN, type: 'toll_shown', site: 'reddit.com' },
    { id: n + 5, v: 1, ts: T0 + 44 * MIN, type: 'loot_found', lootId: 'sunset' },
  );
  base.settings = {
    ...(base.settings as object),
    wardrobe: { mode: 'surprise', picks: { head: null } },
    toll: { enabled: true, sites: ['reddit.com'], dailyCap: 30, skipMinutes: 5 },
  };
  return base;
}

const FIXTURES = { 'v0.1': v01, 'v0.2': v02, 'v0.3': v03, 'v0.4': v04 } as const;

describe.each(Object.entries(FIXTURES))('upgrading from %s', (_name, make) => {
  it('loads every record and keeps what was earned', () => {
    const { events: raw, settings } = make();
    const { events, dropped } = migrateEvents(raw);
    expect(dropped).toBe(0);
    expect(events).toHaveLength(raw.length);
    const now = T0 + 2 * 60 * MIN;
    const before = computeStats(events, now, rules);
    const pip = computePip(events, now, pipConfig);
    expect(pip.reps).toBe(before.reps);
    expect(() => pendingReveals(pip, events, { now, rules, traits: pipConfig.traits })).not.toThrow();
    if (raw.some((e) => e.type === 'trait_unlocked')) expect(pip.earned.map((e) => e.id)).toContain('fluffy');
    const s = normalizeSettings(settings);
    expect(s.sound).toBe(true);
    expect(s.onboarded).toBe(false);
    expect(s.motion).toBe('system');
  });

  it('keeps every card type and screen, and skips onboarding', () => {
    const { events } = migrateEvents(make().events);
    const up = upgrade(0, events, unlocks);
    expect(up.settings.onboarded).toBe(true);
    expect(up.append).toHaveLength(1);
    const after = [...events, { ...up.append[0]!, v: 1, ts: T0 + 3 * 60 * MIN } as PipEvent];
    const open = openUnlocks(1, after, unlocks);
    expect(lockedTypes(open, unlocks).size).toBe(0);
    // The upgrade never shows "new!" for things the user already had.
    expect(after.filter((e) => e.type === 'feature_unlocked').every((e) => e.type === 'feature_unlocked' && e.silent)).toBe(true);
    // Running it again at the current version changes nothing.
    expect(upgrade(DATA_VERSION, after, unlocks).append).toEqual([]);
  });

  it('survives an export and import round trip', () => {
    const { events, settings } = make();
    const clean = migrateEvents(events).events;
    const file = makeExport(clean, normalizeSettings(settings), T0);
    const back = parseImport(JSON.stringify(file));
    expect(back.events).toHaveLength(clean.length);
    expect(back.dropped).toBe(0);
    expect(computeStats(back.events, T0 + 99 * MIN, rules).xp).toBe(computeStats(clean, T0 + 99 * MIN, rules).xp);
  });
});

describe('a new install', () => {
  it('starts with gradual unlocks and onboarding still to come', () => {
    const up = upgrade(0, [], unlocks);
    expect(up.append).toEqual([]);
    expect(up.settings.onboarded).toBeUndefined();
    expect(lockedTypes(openUnlocks(1, [], unlocks), unlocks).size).toBeGreaterThan(0);
  });
});

describe('damaged or unusual records', () => {
  it('skips broken records instead of failing', () => {
    const { events, dropped } = migrateEvents([
      null,
      42,
      'text',
      { type: 'card_answered', ts: 'yesterday' },
      { type: 'card_answered', ts: T0, cardId: 'x', skill: 'klingon', correct: true },
      { type: 'trait_unlocked', ts: T0 },
      { type: 'a_future_event', ts: T0, whatever: 1 },
      { type: 'card_answered', ts: T0, cardId: 'aws-a', skill: 'aws', correct: true },
    ]);
    expect(dropped).toBe(7);
    expect(events).toHaveLength(1);
    // Fields older versions didn't save get defaults.
    expect(events[0]).toMatchObject({ v: 1, difficulty: 1, choice: -1, ms: 0 });
  });

  it('never throws on anything', () => {
    for (const junk of [undefined, [], {}, { type: 'boss_started', ts: 5, bossId: 'b', week: 'w', cardIds: [1, 'aws-x'] }]) {
      expect(() => cleanEvent(junk)).not.toThrow();
    }
    expect(cleanEvent({ type: 'boss_started', ts: 5, bossId: 'b', week: 'w', cardIds: [1, 'aws-x'] })).toMatchObject({ cardIds: ['aws-x'] });
  });

  it('refuses files that are not Pip exports, with a plain message', () => {
    expect(() => parseImport('not json')).toThrow(/isn’t JSON/);
    expect(() => parseImport('{"hello":1}')).toThrow(/Pip export/);
    expect(() => parseImport('{"app":"pip","format":99,"events":[]}')).toThrow(/newer version/);
  });
});

describe('the event log on disk', () => {
  beforeEach(async () => {
    _resetForTests();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('pip');
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
  });

  it('reads old records through the migrations and can replace the whole log', async () => {
    await appendEvent({ type: 'card_answered', cardId: 'aws-a', skill: 'aws', difficulty: 1, correct: true, choice: 0, ms: 3000 }, T0);
    const { events } = migrateEvents(v04().events);
    await replaceAllEvents(events);
    const loaded = await loadEventsWithReport();
    expect(loaded.dropped).toBe(0);
    expect(loaded.events).toHaveLength(events.length);
    expect(loaded.events.some((e) => e.type === 'card_answered' && e.cardId === 'aws-a' && e.ts === T0)).toBe(false);
  });
});

describe('the sync backup', () => {
  const settings = normalizeSettings({});
  it('round-trips a small log exactly', async () => {
    const { events } = migrateEvents(v04().events);
    const { items, meta } = await packBackup(events, settings, T0);
    expect(meta.kept).toBe(events.length);
    for (const [k, v] of Object.entries(items)) expect(JSON.stringify(v).length + k.length).toBeLessThanOrEqual(8192);
    const back = await unpackBackup(items);
    expect(back.events.map((e) => e.type)).toEqual(events.map((e) => e.type));
    expect(back.settings).toEqual(settings);
  });

  it('keeps every keepsake and the newest cards when the log is too big', async () => {
    const big: PipEvent[] = [];
    for (let i = 0; i < 20_000; i++) {
      big.push({ v: 1, ts: T0 + i * MIN, type: 'card_answered', cardId: `aws-card-${(i * 7919) % 5000}`, skill: 'aws', difficulty: 1 + (i % 5), correct: i % 3 !== 0, choice: i % 4, ms: 1000 + ((i * 37) % 9000), cardType: 'multiple_choice', seconds: 10 });
      if (i % 500 === 0) big.push({ v: 1, ts: T0 + i * MIN + 1, type: 'trait_unlocked', traitId: `t${i}` });
    }
    const { items, meta } = await packBackup(big, settings, T0);
    expect(meta.kept).toBeLessThan(big.length);
    const size = Object.entries(items).reduce((n, [k, v]) => n + k.length + JSON.stringify(v).length, 0);
    expect(size).toBeLessThanOrEqual(SYNC_BUDGET + 2000);
    const back = await unpackBackup(items);
    expect(back.events.filter((e) => e.type === 'trait_unlocked')).toHaveLength(40);
    expect(back.events.at(-1)!.ts).toBe(big.at(-1)!.ts);
  });
});
