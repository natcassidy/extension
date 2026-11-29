// Research quests: enter the current video's topic and research questions;
// Pip turns them into quests ("find one source", "answer this question",
// "log your best quote") and keeps what you log in a research inbox, with a
// progress bar per video. Pip never supplies facts here: everything comes
// from the user's own sources. Loaded on demand.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { rules } from '../content/data.ts';
import type { PipEvent, PipEventInput } from '../engine/events.ts';
import { newId, researchState, type ResearchVideo } from '../engine/research.ts';
import type { Rng } from '../engine/rng.ts';

export interface ResearchProps {
  events: readonly PipEvent[];
  rng: Rng;
  now: () => number;
  onRecord: (e: PipEventInput) => void;
  onClose: () => void;
}

const KIND_LABEL = { source: 'Source', answer: 'Answer', quote: 'Quote' } as const;

export function Research({ events, rng, now, onRecord, onClose }: ResearchProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [topic, setTopic] = useState('');
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  const videos = useMemo(() => researchState(events, rules), [events]);
  const active = videos.filter((v) => !v.done);
  const done = videos.filter((v) => v.done);

  const addVideo = (e: Event) => {
    e.preventDefault();
    const t = topic.trim();
    if (!t) return;
    onRecord({ type: 'research_video_added', videoId: newId(now(), rng), topic: t });
    setTopic('');
  };

  return (
    <dialog ref={ref} class="journal research" aria-labelledby="research-title" onClose={onClose} onCancel={onClose} data-testid="research">
      <div class="journal-inner">
        <header class="journal-head">
          <h2 id="research-title" class="label">
            Research inbox
          </h2>
          <span class="muted">Quests feed Pip ink drops</span>
          <button type="button" class="btn" onClick={() => ref.current?.close()} autofocus>
            CLOSE
          </button>
        </header>

        <section aria-labelledby="r-how">
          <p id="r-how">
            Add the video you're working on and the questions you want answered. After a right answer, Pip sometimes offers a
            quest: find a source, answer a question from it, or log a quote. Everything you log lands here. Pip doesn't add facts
            of its own, so check each source before it goes in a script.
          </p>
          <form class="add-row" onSubmit={addVideo}>
            <label class="sr-only" for="r-topic">
              Video topic
            </label>
            <input
              id="r-topic"
              type="text"
              maxLength={160}
              placeholder="Video topic, e.g. a breakaway Catholic group with a blind pope"
              value={topic}
              onInput={(e) => setTopic((e.target as HTMLInputElement).value)}
              data-testid="video-topic"
            />
            <button type="submit" class="btn go" disabled={!topic.trim()} data-testid="add-video">
              ADD VIDEO
            </button>
          </form>
        </section>

        {active.map((v) => (
          <VideoBlock key={v.id} video={v} rng={rng} now={now} onRecord={onRecord} />
        ))}
        {done.length > 0 && (
          <details>
            <summary class="label">Finished videos ({done.length})</summary>
            {done.map((v) => (
              <VideoBlock key={v.id} video={v} rng={rng} now={now} onRecord={onRecord} />
            ))}
          </details>
        )}
      </div>
    </dialog>
  );
}

function VideoBlock({ video: v, rng, now, onRecord }: { video: ResearchVideo; rng: Rng; now: () => number; onRecord: (e: PipEventInput) => void }) {
  const [question, setQuestion] = useState('');
  const pct = v.progress.total ? Math.round((v.progress.done / v.progress.total) * 100) : 0;
  const addQuestion = (e: Event) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    onRecord({ type: 'research_question_added', videoId: v.id, questionId: newId(now(), rng), text: q });
    setQuestion('');
  };
  const questionText = new Map(v.questions.map((q) => [q.id, q.text]));

  return (
    <section class="video" aria-label={v.topic} data-testid="video">
      <h3 class="label">{v.topic}</h3>
      <span class="bar" role="progressbar" aria-valuemin={0} aria-valuemax={v.progress.total} aria-valuenow={v.progress.done} aria-label={`${v.topic} research progress`}>
        <span style={{ width: `${pct}%` }} />
      </span>
      <span class="muted">
        {v.progress.done} of {v.progress.total} quests done
        {v.questions.length === 0 && ' · add a question to get quests going'}
      </span>

      <ol class="questions">
        {v.questions.map((q) => (
          <li key={q.id}>
            <span>{q.text}</span>
            <span class="muted">
              {q.sources.length > 0 ? '✓ source' : '· source'} {q.answers.length > 0 ? '✓ answer' : '· answer'}
            </span>
          </li>
        ))}
      </ol>
      {!v.done && (
        <form class="add-row" onSubmit={addQuestion}>
          <label class="sr-only" for={`q-${v.id}`}>
            New research question
          </label>
          <input
            id={`q-${v.id}`}
            type="text"
            maxLength={200}
            placeholder="A research question for this video"
            value={question}
            onInput={(e) => setQuestion((e.target as HTMLInputElement).value)}
            data-testid="question-text"
          />
          <button type="submit" class="btn" disabled={!question.trim()} data-testid="add-question">
            ADD QUESTION
          </button>
        </form>
      )}

      {v.inbox.length > 0 && (
        <ul class="inbox" aria-label="Logged research">
          {v.inbox.map((e) => (
            <li key={e.ts}>
              <span class="label">{KIND_LABEL[e.kind]}</span>
              {e.questionId && <span class="muted">{questionText.get(e.questionId)}</span>}
              <p>{e.kind === 'quote' ? `“${e.text}”` : e.text}</p>
              {(e.title || e.url) && (
                <p class="muted">
                  {e.title}
                  {e.url && (
                    <>
                      {' '}
                      <a href={e.url} target="_blank" rel="noopener noreferrer">
                        link
                      </a>
                    </>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {!v.done && (
        <button type="button" class="btn" onClick={() => onRecord({ type: 'research_video_done', videoId: v.id })}>
          MARK VIDEO DONE
        </button>
      )}
    </section>
  );
}
