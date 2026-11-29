// Research quests for the user's videos: the topic and questions come from
// the user, never from Pip. Quests are "find one source", "answer this
// question" and "log your best quote". Pure, computed from the event log.
import type { Card, Rules } from '../content/schema.ts';
import { questCardId, type PipEvent, type ResearchLoggedEvent } from './events.ts';

export interface ResearchQuestion {
  id: string;
  text: string;
  sources: ResearchLoggedEvent[];
  answers: ResearchLoggedEvent[];
}

export interface ResearchVideo {
  id: string;
  topic: string;
  addedAt: number;
  done: boolean;
  questions: ResearchQuestion[];
  quotes: ResearchLoggedEvent[];
  /** Everything logged for this video, newest first: the research inbox. */
  inbox: ResearchLoggedEvent[];
  /** Quests finished and quests in total, for the progress bar. */
  progress: { done: number; total: number };
}

export function researchState(events: readonly PipEvent[], rules: Rules): ResearchVideo[] {
  const videos = new Map<string, ResearchVideo>();
  for (const e of events) {
    if (e.type === 'research_video_added') {
      if (!videos.has(e.videoId)) {
        videos.set(e.videoId, { id: e.videoId, topic: e.topic, addedAt: e.ts, done: false, questions: [], quotes: [], inbox: [], progress: { done: 0, total: 0 } });
      }
    } else if (e.type === 'research_question_added') {
      const v = videos.get(e.videoId);
      if (v && !v.questions.some((q) => q.id === e.questionId)) v.questions.push({ id: e.questionId, text: e.text, sources: [], answers: [] });
    } else if (e.type === 'research_logged') {
      const v = videos.get(e.videoId);
      if (!v) continue;
      v.inbox.unshift(e);
      if (e.kind === 'quote') {
        v.quotes.push(e);
        continue;
      }
      const q = v.questions.find((x) => x.id === e.questionId);
      if (!q) continue;
      (e.kind === 'source' ? q.sources : q.answers).push(e);
    } else if (e.type === 'research_video_done') {
      const v = videos.get(e.videoId);
      if (v) v.done = true;
    }
  }
  for (const v of videos.values()) {
    const quoteGoal = rules.research.quotesPerVideo;
    const total = v.questions.length * 2 + quoteGoal;
    const done =
      v.questions.reduce((n, q) => n + (q.sources.length > 0 ? 1 : 0) + (q.answers.length > 0 ? 1 : 0), 0) +
      Math.min(quoteGoal, v.quotes.length);
    v.progress = { done, total };
  }
  return [...videos.values()];
}

const QUEST_SOURCE = { title: 'Your own research', url: 'https://en.wikipedia.org/wiki/Wikipedia:Reliable_sources' };

/**
 * The open quests for active videos, as cards the picker can offer after a
 * win. For each question: find a source first, then answer it. Per video:
 * log a quote, up to quotesPerVideo.
 */
export function questCards(videos: readonly ResearchVideo[], rules: Rules): Card[] {
  const out: Card[] = [];
  const base = {
    skill: 'research' as const,
    type: 'research_quest' as const,
    food: 'ink' as const,
    explanation: 'Logged to the research inbox for this video. Check each source before it goes in the script.',
    source: QUEST_SOURCE,
  };
  for (const v of videos) {
    if (v.done) continue;
    for (const q of v.questions) {
      if (q.sources.length === 0) {
        out.push({
          ...base,
          id: questCardId(v.id, q.id, 'source'),
          difficulty: 2,
          seconds: 300,
          prompt: `Find one source on: ${q.text}`,
          tags: ['research:source'],
          quest: { videoId: v.id, questionId: q.id, kind: 'source' },
        });
      } else if (q.answers.length === 0) {
        out.push({
          ...base,
          id: questCardId(v.id, q.id, 'answer'),
          difficulty: 3,
          seconds: 300,
          prompt: `What does your source say? ${q.text}`,
          tags: ['research:answer'],
          quest: { videoId: v.id, questionId: q.id, kind: 'answer' },
        });
      }
    }
    if (v.quotes.length < rules.research.quotesPerVideo) {
      out.push({
        ...base,
        id: questCardId(v.id, null, `quote-${v.quotes.length + 1}`),
        difficulty: 2,
        seconds: 180,
        prompt: `Log your best quote so far for “${v.topic}”.`,
        tags: ['research:quote'],
        quest: { videoId: v.id, questionId: null, kind: 'quote' },
      });
    }
  }
  return out;
}

/** A short random id for videos and questions (time plus randomness, no crypto needed). */
export function newId(now: number, rng: () => number): string {
  return `${now.toString(36)}${Math.floor(rng() * 1e6).toString(36)}`;
}
