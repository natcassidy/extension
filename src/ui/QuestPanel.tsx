// The bottom row's third panel: today's three quests, the combo meter, and
// the closest trait ("3 more croissants to Beret"). Keys are listed under it.
import type { DailyQuest } from '../engine/game.ts';

export interface NextTrait {
  name: string;
  text: string;
}

interface Props {
  quests: readonly DailyQuest[];
  next: NextTrait | null;
  /** Quests finished just now, to flash. */
  justDone?: readonly string[];
}

export function QuestPanel({ quests, next, justDone = [] }: Props) {
  return (
    <div class="panel" data-testid="quests">
      <h2 class="label">Today's quests</h2>
      <ul class="quests">
        {quests.map((q) => (
          <li key={q.info.id} class={`${q.done ? 'done' : ''} ${justDone.includes(q.info.id) ? 'just-done' : ''}`} data-testid={`quest-${q.info.id}`}>
            <span class="tick" aria-hidden="true">
              {q.done ? '■' : '□'}
            </span>
            <span>{q.info.text}</span>
            <span class="muted">{q.done ? `+${q.info.xp} XP` : `${q.have}/${q.info.gte}`}</span>
            <span class="sr-only">{q.done ? ', done' : `, ${q.have} of ${q.info.gte}`}</span>
          </li>
        ))}
      </ul>
      {next && (
        <p class="next-trait" data-testid="next-trait">
          <span class="label">Next up</span> {next.text}
        </p>
      )}
      <p class="keys-line muted">
        <kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>ENTER</kbd> next · <kbd>ESC</kbd> skip
      </p>
    </div>
  );
}
