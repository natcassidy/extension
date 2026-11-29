import type { ComponentChildren } from 'preact';
import type { DayStats } from '../engine/stats.ts';

interface Props {
  today: DayStats;
  reps: number;
  target: number;
  max: number;
  combo: number;
  /** The XP multiplier the next right answer gets. */
  multiplier: number;
  maxMultiplier: number;
  /** Minutes banked for the toll, when it's on. */
  bank?: number | null;
  /** The next gradual unlock, as a teaser. */
  nextUnlock?: { level: number; name: string } | null;
  /** The quests panel. */
  children?: ComponentChildren;
}

export function BottomRow({ today, reps, target, max, combo, multiplier, maxMultiplier, bank, nextUnlock, children }: Props) {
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
        {nextUnlock && (
          <div class="stat-row" title="Pip opens new things as it levels up" data-testid="next-unlock">
            <span>At LV {nextUnlock.level}</span>
            <span class="muted">{nextUnlock.name}</span>
          </div>
        )}
        {bank !== null && bank !== undefined && (
          <div class="stat-row" title="Minutes banked for the sites on your toll list">
            <span>Minutes banked</span>
            <span data-testid="bank">{bank}</span>
          </div>
        )}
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
        </div>
        <h2 class="label combo-label">Combo</h2>
        <div
          class={`combo-meter ${combo >= 2 ? 'hot' : ''}`}
          role="meter"
          aria-label="XP multiplier from your combo"
          aria-valuemin={1}
          aria-valuemax={maxMultiplier}
          aria-valuenow={multiplier}
          data-testid="combo-meter"
        >
          <span style={{ width: `${((multiplier - 1) / (maxMultiplier - 1)) * 100}%` }} />
        </div>
        <div class="stat-row">
          <span>{combo >= 1 ? `${combo} in a row` : 'A right answer starts it'}</span>
          <span data-testid="multiplier">×{multiplier.toFixed(1)} XP</span>
        </div>
      </div>

      {children}
    </section>
  );
}
