import { useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';

export interface QuestLog {
  text: string;
  title?: string;
  url?: string;
}

interface Props {
  card: Card;
  answered: boolean;
  onLog: (log: QuestLog, from: HTMLElement | null) => void;
}

const COPY = {
  source: { text: 'What does it cover? (a line is enough)', title: 'Source: book, article or video title', needTitle: true },
  answer: { text: 'Your answer, in your own words', title: 'Which source says so?', needTitle: true },
  quote: { text: 'The quote', title: 'Who said it, and where?', needTitle: true },
} as const;

/** A research quest: log a source, an answer or a quote for the current video. */
export function QuestForm({ card, answered, onLog }: Props) {
  const kind = card.quest!.kind;
  const copy = COPY[kind];
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const urlOk = url.trim() === '' || /^https?:\/\/\S+$/i.test(url.trim());
  const ready = text.trim().length > 0 && (!copy.needTitle || title.trim().length > 0) && urlOk;

  return (
    <form
      class="quest"
      data-testid="quest-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || answered) return;
        onLog(
          { text: text.trim(), title: title.trim() || undefined, url: url.trim() || undefined },
          (e.currentTarget as HTMLFormElement).querySelector('button'),
        );
      }}
    >
      <label>
        <span class="label">{copy.title}</span>
        <input type="text" value={title} readOnly={answered} maxLength={200} onInput={(e) => setTitle((e.target as HTMLInputElement).value)} data-testid="quest-title" />
      </label>
      <label>
        <span class="label">Link (optional)</span>
        <input type="url" value={url} readOnly={answered} maxLength={500} placeholder="https://" onInput={(e) => setUrl((e.target as HTMLInputElement).value)} />
      </label>
      {!urlOk && <span class="run-error">Links start with http:// or https://</span>}
      <label>
        <span class="label">{copy.text}</span>
        <textarea rows={3} value={text} readOnly={answered} maxLength={1000} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} data-testid="quest-text" />
      </label>
      {!answered && (
        <div class="live-actions">
          <button type="submit" class="btn go" disabled={!ready} data-testid="quest-log">
            LOG IT
          </button>
          <span class="muted">Pip keeps it in the research inbox. Check it before it goes in a script.</span>
        </div>
      )}
    </form>
  );
}
