// Exam focus: AWS readiness per exam domain, weak spots, what's due for
// review, and the French level. Loaded on demand. No exam date, no countdown.
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { SKILLS } from '../content/constants.ts';
import { bossById, cards, exam, rules, skillInfo } from '../content/data.ts';
import type { PipEvent } from '../engine/events.ts';
import { examFocus } from '../engine/exam.ts';
import { cardMemory, frenchProgress, recallState, tagAccuracy, weakTags } from '../engine/schedule.ts';

export interface ExamPanelProps {
  events: readonly PipEvent[];
  now: number;
  onDrill: (cardIds: string[]) => void;
  /** Starts a non-weekly boss, e.g. the AWS practice exam. */
  onPractice?: (bossId: string) => void;
  onClose: () => void;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

function tagName(tag: string): string {
  const d = /^aws-domain:(\d)$/.exec(tag);
  if (d) return `AWS: ${exam.domains.find((x) => x.id === Number(d[1]))?.name ?? tag}`;
  return tag.replace(/-/g, ' ');
}

export function ExamPanel({ events, now, onDrill, onPractice, onClose }: ExamPanelProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  const data = useMemo(() => {
    const memory = cardMemory(events, rules);
    const focus = examFocus(events, cards, memory, exam, now);
    const byId = new Map(cards.map((c) => [c.id, c]));
    const tags = tagAccuracy(events, byId, rules.weakSpots.window);
    const weak = weakTags(tags, rules).slice(0, 6).map((t) => ({ tag: t, ...tags.get(t)! }));
    const due = Object.fromEntries(SKILLS.map((s) => [s, 0])) as Record<(typeof SKILLS)[number], number>;
    const missed: string[] = [];
    for (const c of cards) {
      const st = recallState(c, memory, now);
      if (st === 'due' || st === 'missed') due[c.skill] += 1;
      if (st === 'missed' && c.skill !== 'aws' && c.seconds <= rules.sizes.shortMaxSeconds) missed.push(c.id);
    }
    const french = frenchProgress(events, cards, rules);
    const drill = [...focus.weakQueue, ...missed].slice(0, 10);
    return { focus, weak, due, french, drill };
  }, [events, now]);

  const { focus, weak, due, french, drill } = data;
  const totalDue = Object.values(due).reduce((a, b) => a + b, 0);

  return (
    <dialog ref={ref} class="journal exam" aria-labelledby="exam-title" onClose={onClose} onCancel={onClose} data-testid="exam">
      <div class="journal-inner">
        <header class="journal-head">
          <h2 id="exam-title" class="label">
            Exam focus
          </h2>
          <span class="muted">{exam.exam} · no dates, no countdown</span>
          <button type="button" class="btn" onClick={() => ref.current?.close()} autofocus>
            CLOSE
          </button>
        </header>

        <section aria-labelledby="x-aws">
          <h3 id="x-aws" class="label">
            AWS readiness · {pct(focus.overall)}
          </h3>
          <p class="muted">
            Readiness counts how far each card in a domain has climbed the review boxes (a card answered right on four spaced
            reviews counts in full). Domains are weighted as in the exam guide.
          </p>
          <ul class="domains">
            {focus.domains.map((d) => (
              <li key={d.id} data-testid={`domain-${d.id}`}>
                <span class="label">
                  {d.id}. {d.name}
                </span>
                <span class="muted">{d.weight}% of the exam</span>
                <span class="bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(d.readiness * 100)} aria-label={`${d.name} readiness`}>
                  <span style={{ width: `${Math.round(d.readiness * 100)}%` }} />
                </span>
                <span>
                  Ready {pct(d.readiness)} · {d.accuracy === null ? 'no answers in 30 days' : `${pct(d.accuracy)} right of ${d.answered} (30 days)`} · {d.seen}/
                  {d.cards} cards seen
                </span>
              </li>
            ))}
          </ul>
          <a class="source" href={exam.source.url} target="_blank" rel="noopener noreferrer">
            Exam guide version {exam.guideVersion}, checked {exam.checked}
          </a>
        </section>

        {onPractice && bossById.has('practice-aws') && (
          <section aria-labelledby="x-practice">
            <h3 id="x-practice" class="label">
              Practice exam
            </h3>
            <p>{bossById.get('practice-aws')!.blurb} Stop any time; an unfinished run just lapses.</p>
            <button type="button" class="btn go" onClick={() => onPractice('practice-aws')} data-testid="practice">
              START A 20-CARD PRACTICE EXAM
            </button>
          </section>
        )}

        <section aria-labelledby="x-weak">
          <h3 id="x-weak" class="label">
            Weak spots
          </h3>
          {weak.length === 0 ? (
            <p>Nothing stands out yet. Topics show up here once a few answers in a row go astray.</p>
          ) : (
            <ul class="weak">
              {weak.map((w) => (
                <li key={w.tag}>
                  <span>{tagName(w.tag)}</span>
                  <span class="muted">
                    {w.correct} of {w.answered} right recently
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p>
            Due for review now: {totalDue} card{totalDue === 1 ? '' : 's'}
            {totalDue > 0 &&
              ` (${SKILLS.filter((s) => due[s] > 0)
                .map((s) => `${skillInfo[s].label} ${due[s]}`)
                .join(', ')})`}
            . Pip mixes them in on its own.
          </p>
          <button type="button" class="btn go" disabled={drill.length === 0} onClick={() => onDrill(drill)} data-testid="drill">
            {drill.length === 0 ? 'NOTHING TO DRILL' : `DRILL ${drill.length} WEAK SPOT${drill.length === 1 ? '' : 'S'} NEXT`}
          </button>
        </section>

        <section aria-labelledby="x-fr">
          <h3 id="x-fr" class="label">
            French · aiming at {french.level.toUpperCase()}
          </h3>
          <p>
            {french.placementLeft > 0
              ? `The first French cards double as a placement: ${french.placementLeft} to go. Pip then aims at the lowest level that isn't solid yet.`
              : `A level counts as solid at ${pct(rules.french.solidAccuracy)} over your last ${rules.french.window} answers at that level.`}
          </p>
          <ul class="weak">
            {(['a2', 'b1', 'b2'] as const).map((l) => (
              <li key={l}>
                <span class="label">{l.toUpperCase()}</span>
                <span class="muted">
                  {french.perLevel[l].answered === 0
                    ? 'not tried yet'
                    : `${pct(french.perLevel[l].accuracy)} of the last ${french.perLevel[l].answered}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </dialog>
  );
}
