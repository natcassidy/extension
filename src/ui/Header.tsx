import { useEffect, useRef, useState } from 'preact/hooks';
import type { Stage } from '../content/schema.ts';
import type { LevelInfo } from '../engine/stats.ts';
import { searchOrGo } from './search.ts';

interface Props {
  xp: number;
  level: LevelInfo;
  stage: Stage;
  sound: boolean;
  onToggleSound: () => void;
  onOpenJournal: () => void;
  onOpenExam: () => void;
  onOpenResearch: () => void;
  onOpenWardrobe: () => void;
  onOpenTeach: () => void;
  onOpenKeys: () => void;
  /** Screens opened by gradual unlocks. */
  screens: { exam: boolean; research: boolean; wardrobe: boolean; teach: boolean };
}

/** Counts a number up smoothly so XP visibly ticks on a win. */
function useTicker(value: number): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    if (a === value) return;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 350);
      const v = Math.round(a + (value - a) * k);
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

export function Header({ xp, level, stage, sound, onToggleSound, onOpenJournal, onOpenExam, onOpenResearch, onOpenWardrobe, onOpenTeach, onOpenKeys, screens }: Props) {
  const shownXp = useTicker(xp);
  const filled = Math.floor((level.into / level.size) * 10);
  const [query, setQuery] = useState('');

  const openSettings = (e: Event) => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      e.preventDefault();
      void chrome.runtime.openOptionsPage();
    }
  };

  return (
    <header class="header">
      <div class="brand">
        <h1 class="logo">PIP</h1>
        <div class="level">
          <span data-testid="level">
            LV {level.level} · <span data-testid="stage">{stage.toUpperCase()}</span> · <span data-testid="xp">{shownXp.toLocaleString('en')}</span> XP
          </span>
          <div
            class="segments"
            role="progressbar"
            aria-label="Progress to next level"
            aria-valuemin={0}
            aria-valuemax={level.size}
            aria-valuenow={level.into}
          >
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} class={i < filled ? 'on' : ''} />
            ))}
          </div>
        </div>
      </div>

      <form
        class="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          searchOrGo(query);
        }}
      >
        <label for="q">GO&gt;</label>
        <input
          id="q"
          type="search"
          autocomplete="off"
          placeholder="search or type a url"
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        />
      </form>

      <div class="tools">
        <button type="button" class="tool" aria-pressed={sound} onClick={onToggleSound} title="Sound on or off">
          <SpeakerIcon on={sound} />
          {sound ? 'SOUND ON' : 'SOUND OFF'}
        </button>
        <button type="button" class="tool" onClick={onOpenJournal} data-testid="journal-button">
          JOURNAL
        </button>
        {screens.wardrobe && (
          <button type="button" class="tool" onClick={onOpenWardrobe} data-testid="wardrobe-button" title="Choose which traits Pip wears">
            WARDROBE
          </button>
        )}
        {screens.exam && (
          <button type="button" class="tool" onClick={onOpenExam} data-testid="exam-button" title="Exam focus: AWS domains and weak spots">
            EXAM
          </button>
        )}
        {screens.research && (
          <button type="button" class="tool" onClick={onOpenResearch} data-testid="research-button" title="Research quests for your videos">
            RESEARCH
          </button>
        )}
        {screens.teach && (
          <button type="button" class="tool" onClick={onOpenTeach} data-testid="teach-button" title="Write cards of your own">
            TEACH
          </button>
        )}
        <a class="tool" href="options.html" onClick={openSettings}>
          SETTINGS
        </a>
        <button type="button" class="tool" onClick={onOpenKeys} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" data-testid="keys-button">
          ?
        </button>
      </div>
    </header>
  );
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true">
      <path d="M1 3h2v4H1zM3 2h1v6H3zM4 1h1v8H4z" fill="currentColor" />
      {on ? <path d="M6 4h1v2H6zM7 2h1v1H7zM7 7h1v1H7zM8 3h1v4H8z" fill="currentColor" /> : <path d="M6 3h1v1H6zM8 3h1v1H8zM7 4h1v2H7zM6 6h1v1H6zM8 6h1v1H8z" fill="currentColor" />}
    </svg>
  );
}
