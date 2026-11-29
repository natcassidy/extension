import type { DayStats } from '../engine/stats.ts';

interface Props {
  today: DayStats;
  reps: number;
  target: number;
  max: number;
  combo: number;
}

export function BottomRow({ today, reps, target, max, combo }: Props) {
  return (
    <section class="bottom" aria-label="Today">
      <div class="panel">
        <h2 class="label">Today</h2>
        <div class="stat-row">
          <span>Cards</span>
          <span data-testid="today-cards">{today.answered}</span>
        </div>
        <div class="stat-row">
          <span>Correct</span>
          <span>{today.correct}</span>
        </div>
        <div class="stat-row">
          <span>XP</span>
          <span>+{today.xp}</span>
        </div>
        <div class="stat-row">
          <span>Reps, all time</span>
          <span data-testid="reps">{reps}</span>
        </div>
      </div>

      <div class="panel">
        <h2 class="label">Warm-up</h2>
        <div class="ramp" role="img" aria-label={`Next card difficulty ${target} of ${max}`}>
          {Array.from({ length: max }, (_, i) => (
            <span key={i} class={i < target ? 'on' : ''} />
          ))}
        </div>
        <div class="stat-row">
          <span>{target === 1 ? 'Starting easy' : `Step ${target} of ${max}`}</span>
          <span>{combo >= 2 ? `COMBO x${combo}` : ''}</span>
        </div>
      </div>

      <div class="panel">
        <h2 class="label">Keys</h2>
        <ul class="keys">
          <li>
            <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> answer
          </li>
          <li>
            <kbd>ENTER</kbd> next card
          </li>
          <li>
            <kbd>ESC</kbd> skip
          </li>
        </ul>
      </div>
    </section>
  );
}
