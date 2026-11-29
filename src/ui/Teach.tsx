// "Teach Pip": write cards of your own. They join the deck labelled YOURS,
// travel with exports and backups, and never count toward AWS exam scoring.
import { useState } from 'preact/hooks';
import type { Skill } from '../content/constants.ts';
import { skills } from '../content/data.ts';
import type { PipEvent, UserCard } from '../engine/events.ts';
import { checkUserCard, newUserCardId, userCardList } from '../engine/userCards.ts';
import { Modal } from './Modal.tsx';

export interface TeachProps {
  events: readonly PipEvent[];
  now: () => number;
  onSave: (card: UserCard) => void;
  onRemove: (cardId: string) => void;
  onClose: () => void;
}

interface Draft {
  id: string | null;
  skill: Skill;
  type: UserCard['type'];
  prompt: string;
  choices: [string, string, string, string];
  answer: number;
  accept: string;
  explanation: string;
  difficulty: number;
  seconds: number;
  sourceTitle: string;
  sourceUrl: string;
}

const blank = (): Draft => ({
  id: null,
  skill: 'aws',
  type: 'multiple_choice',
  prompt: '',
  choices: ['', '', '', ''],
  answer: 0,
  accept: '',
  explanation: '',
  difficulty: 2,
  seconds: 10,
  sourceTitle: '',
  sourceUrl: '',
});

function fromCard(c: UserCard): Draft {
  const choices = [...(c.choices ?? []), '', '', '', ''].slice(0, 4) as Draft['choices'];
  return {
    id: c.id,
    skill: c.skill,
    type: c.type,
    prompt: c.prompt,
    choices,
    answer: c.answer ?? 0,
    accept: (c.accept ?? []).join(', '),
    explanation: c.explanation,
    difficulty: c.difficulty,
    seconds: c.seconds,
    sourceTitle: c.source?.title ?? '',
    sourceUrl: c.source?.url ?? '',
  };
}

function toCard(d: Draft, ts: number): UserCard {
  // Empty answer boxes are dropped; the right answer's index follows its box.
  const filled = d.choices.map((text, i) => ({ text: text.trim(), i })).filter((c) => c.text);
  const base = {
    id: d.id ?? newUserCardId(d.skill, ts),
    skill: d.skill,
    type: d.type,
    difficulty: d.difficulty,
    seconds: d.seconds,
    prompt: d.prompt.trim(),
    explanation: d.explanation.trim(),
    ...(d.sourceTitle.trim() || d.sourceUrl.trim() ? { source: { title: d.sourceTitle.trim() || 'Source', url: d.sourceUrl.trim() || undefined } } : {}),
  };
  if (d.type === 'multiple_choice') return { ...base, choices: filled.map((c) => c.text), answer: filled.findIndex((c) => c.i === d.answer) };
  return { ...base, accept: d.accept.split(/[,\n]/).map((a) => a.trim()).filter(Boolean) };
}

export function Teach({ events, now, onSave, onRemove, onClose }: TeachProps) {
  const mine = userCardList(events);
  const [draft, setDraft] = useState<Draft>(blank);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState('');
  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved('');
  };

  const save = (e: Event) => {
    e.preventDefault();
    let d = draft;
    // A card moved to another skill gets a fresh id (ids start with the skill).
    if (d.id && !d.id.startsWith(`${d.skill}-mine-`)) d = { ...d, id: null };
    const card = toCard(d, now());
    const problems = checkUserCard(card);
    setErrors(problems);
    if (problems.length > 0) return;
    if (draft.id && draft.id !== card.id) onRemove(draft.id);
    onSave(card);
    setDraft(blank());
    setSaved(draft.id ? 'Saved. Pip will deal the new version.' : 'Saved. Pip will deal it soon, marked YOURS.');
  };

  const val = (e: Event) => (e.target as HTMLInputElement).value;

  return (
    <Modal title="Teach Pip" sub="Write a card of your own. Pip mixes it into the deck." class="teach" testid="teach" onClose={onClose}>
      <form class="teach-form" onSubmit={save} data-testid="teach-form">
        <div class="teach-row">
          <label>
            Skill{' '}
            <select value={draft.skill} onChange={(e) => set({ skill: val(e) as Skill })} data-testid="teach-skill">
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset class="teach-type">
            <legend class="sr-only">Card type</legend>
            <label>
              <input type="radio" name="teach-type" checked={draft.type === 'multiple_choice'} onChange={() => set({ type: 'multiple_choice' })} /> Pick an answer
            </label>
            <label>
              <input type="radio" name="teach-type" checked={draft.type === 'fill_in'} onChange={() => set({ type: 'fill_in' })} data-testid="teach-typed" /> Type an answer
            </label>
          </fieldset>
        </div>
        <label class="teach-wide">
          Question
          <textarea rows={2} maxLength={400} value={draft.prompt} onInput={(e) => set({ prompt: val(e) })} data-testid="teach-prompt" />
        </label>
        {draft.type === 'multiple_choice' ? (
          <fieldset class="teach-choices">
            <legend>Answers (2 to 4). Tick the right one.</legend>
            {draft.choices.map((c, i) => (
              <div key={i} class="teach-choice">
                <input type="radio" name="teach-answer" checked={draft.answer === i} onChange={() => set({ answer: i })} aria-label={`Answer ${i + 1} is right`} />
                <input
                  type="text"
                  maxLength={160}
                  value={c}
                  aria-label={`Answer ${i + 1}`}
                  data-testid={`teach-choice-${i + 1}`}
                  onInput={(e) => {
                    const choices = [...draft.choices] as Draft['choices'];
                    choices[i] = val(e);
                    set({ choices });
                  }}
                />
              </div>
            ))}
          </fieldset>
        ) : (
          <label class="teach-wide">
            Accepted answers (separate with commas)
            <input type="text" value={draft.accept} onInput={(e) => set({ accept: val(e) })} data-testid="teach-accept" />
          </label>
        )}
        <label class="teach-wide">
          Explanation (shown after answering)
          <textarea rows={2} maxLength={300} value={draft.explanation} onInput={(e) => set({ explanation: val(e) })} data-testid="teach-explanation" />
        </label>
        <div class="teach-row">
          <label>
            Difficulty{' '}
            <select value={draft.difficulty} onChange={(e) => set({ difficulty: Number(val(e)) })}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                  {n === 1 ? ' (answerable while tired)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Time{' '}
            <select value={draft.seconds} onChange={(e) => set({ seconds: Number(val(e)) })}>
              <option value={10}>10 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
            </select>
          </label>
        </div>
        <div class="teach-row">
          <label>
            Source (optional){' '}
            <input type="text" placeholder="e.g. PostgreSQL docs" value={draft.sourceTitle} onInput={(e) => set({ sourceTitle: val(e) })} />
          </label>
          <label>
            Link{' '}
            <input type="url" placeholder="https://" value={draft.sourceUrl} onInput={(e) => set({ sourceUrl: val(e) })} />
          </label>
        </div>
        {errors.length > 0 && (
          <ul class="teach-errors" role="alert">
            {errors.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
        <div class="teach-row">
          <button type="submit" class="btn go" data-testid="teach-save">
            {draft.id ? 'SAVE CHANGES' : 'SAVE CARD'}
          </button>
          {draft.id && (
            <button type="button" class="btn" onClick={() => setDraft(blank())}>
              CANCEL EDIT
            </button>
          )}
          <span role="status" class="muted">
            {saved}
          </span>
        </div>
      </form>

      <h3 class="label">Your cards ({mine.length})</h3>
      {mine.length === 0 ? (
        <p class="muted">None yet. What’s something you know that Pip doesn’t?</p>
      ) : (
        <ul class="teach-list" data-testid="teach-list">
          {mine.map((c) => (
            <li key={c.id}>
              <span>
                <strong>{skills.find((s) => s.id === c.skill)?.label}</strong> · {c.prompt}
              </span>
              <span class="teach-actions">
                <button type="button" class="btn" onClick={() => setDraft(fromCard(c))} aria-label={`Edit: ${c.prompt}`}>
                  EDIT
                </button>
                <button
                  type="button"
                  class="btn"
                  aria-label={`Remove: ${c.prompt}`}
                  onClick={() => {
                    if (confirm('Remove this card? Your past answers to it stay in the log.')) onRemove(c.id);
                  }}
                >
                  REMOVE
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
