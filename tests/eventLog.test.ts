import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { appendEvent, loadEvents } from '../src/storage/eventLog.ts';

describe('eventLog (IndexedDB)', () => {
  it('appends events and loads them oldest first', async () => {
    await appendEvent({ type: 'card_answered', cardId: 'sql-a', skill: 'sql', difficulty: 1, correct: true, choice: 0, ms: 1200 }, 2000);
    await appendEvent({ type: 'card_skipped', cardId: 'aws-b', skill: 'aws', difficulty: 2 }, 1000);
    const all = await loadEvents();
    expect(all.map((e) => e.type)).toEqual(['card_skipped', 'card_answered']);
    expect(all.every((e) => e.v === 1 && typeof e.id === 'number')).toBe(true);
  });
});
