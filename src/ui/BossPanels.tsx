// Weekly bosses: the offer after a win (never first, always declinable) and
// the result at the end of a run. A lost run costs nothing.
import { useEffect, useRef } from 'preact/hooks';
import type { BossInfo } from '../content/schema.ts';
import { skillInfo } from '../content/data.ts';

export function BossOffer({ boss, onAccept, onDecline }: { boss: BossInfo; onAccept: () => void; onDecline: () => void }) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (document.hasFocus()) go.current?.focus({ preventScroll: true });
  }, [boss.id]);
  return (
    <section class="panel card-panel offer boss-offer" aria-label="Weekly boss" data-testid="boss-offer" data-boss={boss.id}>
      <div class="card-bar">
        <span class="boss-tag">WEEKLY BOSS</span>
        <span>{skillInfo[boss.skill].label.toUpperCase()}</span>
        <span class="time">
          {boss.count} CARD{boss.count === 1 ? '' : 'S'}
        </span>
      </div>
      <div class="card-body">
        <p class="label offer-kicker">Something big rustles in the bushes…</p>
        <h2 class="prompt">{boss.name}</h2>
        <p class="explain">{boss.blurb}</p>
        <p class="muted">Win: +{boss.xp} XP and a step toward the Trophy Shelf. Lose: nothing at all. It waits until next week either way.</p>
        <div class="card-actions">
          <button type="button" ref={go} class="btn go" onClick={onAccept} data-testid="boss-accept">
            TAKE IT ON ▸
          </button>
          <button type="button" class="btn" onClick={onDecline} data-testid="boss-decline">
            NOT TODAY
          </button>
          <span class="hint" aria-hidden="true">
            ENTER to start · ESC for a quick card
          </span>
        </div>
      </div>
    </section>
  );
}

export interface BossOutcome {
  boss: BossInfo;
  won: boolean;
  correct: number;
  total: number;
  hints: number;
}

export function BossResult({ result, onContinue }: { result: BossOutcome; onContinue: () => void }) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    go.current?.focus({ preventScroll: true });
  }, [result]);
  const { boss, won, correct, total, hints } = result;
  return (
    <section class={`panel card-panel reveal ${won ? 'reveal-epic' : 'reveal-stage'}`} aria-label="Boss result" data-testid="boss-result" data-won={won ? 'true' : 'false'}>
      <div class="card-bar">
        <span class="boss-tag">{boss.name.toUpperCase()}</span>
        <span>{won ? 'BEATEN!' : 'IT GOT AWAY'}</span>
      </div>
      <div class="card-body">
        <h2 class="prompt">
          {correct} of {total} right
        </h2>
        <p class="explain">
          {won
            ? `+${boss.xp} XP.${hints === 0 ? ' No solutions peeked at, too.' : ''}`
            : `It needed ${boss.pass}. The tricky cards are back in your review pile, which is exactly where they help most.`}
        </p>
        <div class="card-actions">
          <button type="button" ref={go} class="btn go" onClick={onContinue} data-testid="boss-continue">
            BACK TO CARDS ▸
          </button>
        </div>
      </div>
    </section>
  );
}
