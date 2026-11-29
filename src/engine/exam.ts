// Exam focus for the AWS exam: accuracy and a readiness meter per exam
// domain, and a weak-spot queue. No exam date, no countdown. Pure.
import type { Card, ExamInfo } from '../content/schema.ts';
import type { PipEvent } from './events.ts';
import { recallState, type Memory } from './schedule.ts';

const DAY = 86_400_000;

export interface DomainFocus {
  id: number;
  name: string;
  short: string;
  weight: number;
  /** Cards in the bank for this domain. */
  cards: number;
  /** Cards answered at least once. */
  seen: number;
  /** Answers and accuracy over the last 30 days. */
  answered: number;
  accuracy: number | null;
  /**
   * 0..1. Each card counts by how far up the Leitner boxes it has climbed
   * (box 4 or higher counts fully; unseen and missed cards count nothing),
   * averaged over the domain's whole bank. Coverage and recall in one number.
   */
  readiness: number;
}

export interface ExamFocus {
  domains: DomainFocus[];
  /** Readiness weighted by the exam's domain weights. */
  overall: number;
  /** AWS cards to drill, most urgent first: missed, then due, from the weakest domains. */
  weakQueue: string[];
}

export function domainOf(card: Pick<Card, 'tags'>): number | null {
  const t = card.tags.find((x) => x.startsWith('aws-domain:'));
  return t ? Number(t.slice(11)) : null;
}

const SOLID_BOX = 4;

export function examFocus(
  events: readonly PipEvent[],
  cards: readonly Card[],
  memory: Memory,
  exam: ExamInfo,
  now: number,
  queueSize = 10,
): ExamFocus {
  const aws = cards.filter((c) => c.skill === 'aws' && domainOf(c) !== null);
  const byId = new Map(aws.map((c) => [c.id, c]));
  const recent = new Map<number, { answered: number; correct: number }>();
  for (const e of events) {
    if (e.type !== 'card_answered' || e.skill !== 'aws' || now - e.ts > 30 * DAY) continue;
    const c = byId.get(e.cardId);
    const d = c && domainOf(c);
    if (!d) continue;
    const r = recent.get(d) ?? { answered: 0, correct: 0 };
    r.answered += 1;
    if (e.correct) r.correct += 1;
    recent.set(d, r);
  }

  const domains: DomainFocus[] = exam.domains.map((d) => {
    const inDomain = aws.filter((c) => domainOf(c) === d.id);
    let credit = 0;
    let seen = 0;
    for (const c of inDomain) {
      const m = memory.get(c.id);
      if (!m) continue;
      seen += 1;
      if (m.lastCorrect) credit += Math.min(1, (m.box - 1) / (SOLID_BOX - 1));
    }
    const r = recent.get(d.id);
    return {
      id: d.id,
      name: d.name,
      short: d.short,
      weight: d.weight,
      cards: inDomain.length,
      seen,
      answered: r?.answered ?? 0,
      accuracy: r && r.answered > 0 ? r.correct / r.answered : null,
      readiness: inDomain.length ? credit / inDomain.length : 0,
    };
  });

  const overall = domains.reduce((s, d) => s + d.readiness * d.weight, 0) / domains.reduce((s, d) => s + d.weight, 0);

  // Weakest domain first (lowest accuracy among those answered, then lowest readiness).
  const rank = [...domains].sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1) || a.readiness - b.readiness).map((d) => d.id);
  const urgency = { missed: 0, due: 1, new: 3, notDue: 4 } as const;
  const queue = aws
    .map((c) => ({ c, state: recallState(c, memory, now), d: rank.indexOf(domainOf(c)!) }))
    .filter((x) => x.state === 'missed' || x.state === 'due')
    .sort((a, b) => urgency[a.state] - urgency[b.state] || a.d - b.d || a.c.difficulty - b.c.difficulty)
    .slice(0, queueSize)
    .map((x) => x.c.id);

  return { domains, overall, weakQueue: queue };
}
