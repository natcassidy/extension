import { describe, expect, it } from 'vitest';
import type { Trait } from '../src/content/schema.ts';
import type { PipEvent } from '../src/engine/events.ts';
import { computePip } from '../src/engine/pip.ts';
import { questCards, researchState } from '../src/engine/research.ts';
import { computeStats, sessionState } from '../src/engine/stats.ts';
import { checkTyped } from '../src/engine/typed.ts';
import traitsJson from '../content/traits.json';
import { rules } from './helpers.ts';

const T0 = new Date(2026, 10, 2, 19, 0).getTime();
let n = 0;
const ev = (e: Record<string, unknown>): PipEvent => ({ v: 1, ts: T0 + n++ * 1000, ...e }) as PipEvent;

describe('research quests', () => {
  const setup = [
    ev({ type: 'research_video_added', videoId: 'v1', topic: 'My video' }),
    ev({ type: 'research_question_added', videoId: 'v1', questionId: 'q1', text: 'When did it start?' }),
    ev({ type: 'research_question_added', videoId: 'v1', questionId: 'q2', text: 'Who led it?' }),
  ];

  it('turns questions into quests: a source first, then an answer, plus quotes', () => {
    const v = researchState(setup, rules);
    expect(v).toHaveLength(1);
    expect(v[0]!.progress).toEqual({ done: 0, total: 2 * 2 + rules.research.quotesPerVideo });
    const kinds = questCards(v, rules).map((c) => `${c.quest!.questionId}:${c.quest!.kind}`);
    expect(kinds).toEqual(['q1:source', 'q2:source', 'null:quote']);

    const logged = [...setup, ev({ type: 'research_logged', videoId: 'v1', questionId: 'q1', kind: 'source', text: 'Covers the founding', title: 'A book' })];
    const v2 = researchState(logged, rules);
    expect(v2[0]!.progress.done).toBe(1);
    expect(v2[0]!.inbox).toHaveLength(1);
    expect(questCards(v2, rules).map((c) => `${c.quest!.questionId}:${c.quest!.kind}`)).toEqual(['q1:answer', 'q2:source', 'null:quote']);
    for (const c of questCards(v2, rules)) {
      expect(c.skill).toBe('research');
      expect(c.food).toBe('ink');
      expect(c.seconds).toBeGreaterThan(rules.sizes.shortMaxSeconds); // offered, never forced
    }
  });

  it('stops offering quests for a finished video but keeps its inbox', () => {
    const events = [...setup, ev({ type: 'research_logged', videoId: 'v1', questionId: null, kind: 'quote', text: 'A quote' }), ev({ type: 'research_video_done', videoId: 'v1' })];
    const v = researchState(events, rules);
    expect(v[0]!.done).toBe(true);
    expect(v[0]!.inbox).toHaveLength(1);
    expect(questCards(v, rules)).toEqual([]);
  });

  it('feeds Pip ink drops and XP, and counts as a win in the session', () => {
    const traits = traitsJson.traits as Trait[];
    const events = [...setup, ev({ type: 'research_logged', videoId: 'v1', questionId: 'q1', kind: 'source', text: 'x', title: 'y' })];
    const pip = computePip(events, T0 + 100_000, { rules, traits });
    expect(pip.food.research).toBe(1);
    expect(pip.reps).toBe(1);
    const stats = computeStats(events, T0 + 100_000, rules);
    expect(stats.foods.ink).toBe(1);
    expect(stats.xp).toBe(rules.xp.correctBase + rules.xp.correctPerDifficulty * rules.research.difficulty);
    const s = sessionState(events, T0 + 100_000, rules);
    expect(s.lastWasWin).toBe(true);
    expect(s.sinceLong).toBe(0);
  });
});

describe('typed answers', () => {
  it('forgives case, spacing, apostrophes and a final full stop', () => {
    expect(checkTyped('  Nous   AVONS. ', ['nous avons']).correct).toBe(true);
    expect(checkTyped('j’ai', ["j'ai"]).correct).toBe(true);
    expect(checkTyped('return a % b', ['return a % b;', 'return a % b']).correct).toBe(true);
  });

  it('accepts a missing accent with a note, and rejects wrong answers', () => {
    const r = checkTyped('etes', ['êtes']);
    expect(r).toEqual({ correct: true, exact: false, expected: 'êtes' });
    expect(checkTyped('êtes', ['êtes']).exact).toBe(true);
    expect(checkTyped('sommes', ['êtes']).correct).toBe(false);
    expect(checkTyped('', ['êtes']).correct).toBe(false);
  });
});
