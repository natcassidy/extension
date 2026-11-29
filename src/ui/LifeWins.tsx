// Life-win buttons: making video progress, coding without AI, reading. One
// click logs it; a one-line note is optional. Each feeds Pip a berry.
import { useState } from 'preact/hooks';
import type { LifeWin } from '../content/constants.ts';
import { BERRY_SPRITES } from '../sprites/sprites.ts';
import { PixelSprite } from './PixelSprite.tsx';

export const LIFE_LABEL: Record<LifeWin, { button: string; prompt: string }> = {
  video: { button: 'VIDEO', prompt: 'Worked on a video' },
  code: { button: 'NO-AI CODE', prompt: 'Coded something by hand' },
  reading: { button: 'READING', prompt: 'Read something' },
};

interface Props {
  counts: Record<LifeWin, number>;
  onLog: (kind: LifeWin, note: string, published: boolean, from: HTMLElement | null) => void;
}

export function LifeWins({ counts, onLog }: Props) {
  const [open, setOpen] = useState<LifeWin | null>(null);
  const [note, setNote] = useState('');
  const [published, setPublished] = useState(false);

  const submit = (e: Event) => {
    e.preventDefault();
    if (!open) return;
    onLog(open, note.trim().slice(0, 120), open === 'video' && published, (e.target as HTMLElement).querySelector('button'));
    setOpen(null);
    setNote('');
    setPublished(false);
  };

  return (
    <div class="life-wins" data-testid="life-wins">
      <h2 class="label">Life wins</h2>
      <div class="life-row">
        {(Object.keys(LIFE_LABEL) as LifeWin[]).map((k) => (
          <button
            key={k}
            type="button"
            class={`btn life ${open === k ? 'on' : ''}`}
            aria-expanded={open === k}
            onClick={() => setOpen(open === k ? null : k)}
            data-testid={`life-${k}`}
            data-berry={k}
            title={`${LIFE_LABEL[k].prompt}: log it and Pip gets a berry`}
          >
            <PixelSprite layers={[{ sprite: BERRY_SPRITES[k], x: 0, y: 0 }]} w={8} h={8} scale={3} />
            {LIFE_LABEL[k].button}
            <span class="count">{counts[k]}</span>
          </button>
        ))}
      </div>
      {open && (
        <form class="life-form" onSubmit={submit}>
          <label for="life-note">{LIFE_LABEL[open].prompt}. A note? (optional)</label>
          <input
            id="life-note"
            type="text"
            maxLength={120}
            autoFocus
            autocomplete="off"
            value={note}
            placeholder="one line, or leave it blank"
            onInput={(e) => setNote((e.target as HTMLInputElement).value)}
            data-testid="life-note"
          />
          {open === 'video' && (
            <label class="check">
              <input type="checkbox" checked={published} onChange={(e) => setPublished((e.target as HTMLInputElement).checked)} />
              It went out: a video was published
            </label>
          )}
          <button type="submit" class="btn go" data-testid="life-log">
            LOG IT
          </button>
        </form>
      )}
    </div>
  );
}
