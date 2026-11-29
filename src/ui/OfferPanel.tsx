import { useEffect, useRef } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import { skillInfo } from '../content/data.ts';
import { TYPE_LABEL, timeLabel } from './CardPanel.tsx';

interface Props {
  card: Card;
  onAccept: () => void;
  onDecline: () => void;
}

/** A longer card is offered after a win, never forced: Enter to try, Escape for a quick card instead. */
export function OfferPanel({ card, onAccept, onDecline }: Props) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (document.hasFocus()) go.current?.focus({ preventScroll: true });
  }, [card.id]);
  return (
    <section class="panel card-panel offer" aria-label="Bonus card" data-testid="offer" data-card-id={card.id}>
      <div class="card-bar">
        <span>{skillInfo[card.skill].label.toUpperCase()}</span>
        <span class="type">{TYPE_LABEL[card.type]}</span>
        <span class="time">{timeLabel(card.seconds)}</span>
      </div>
      <div class="card-body">
        <p class="label offer-kicker">On a roll. Fancy a longer one?</p>
        <h2 class="prompt">{card.prompt}</h2>
        <div class="card-actions">
          <button type="button" ref={go} class="btn go" onClick={onAccept} data-testid="offer-accept">
            TRY IT ▸
          </button>
          <button type="button" class="btn" onClick={onDecline} data-testid="offer-decline">
            NOT NOW, A QUICK ONE
          </button>
          <span class="hint" aria-hidden="true">
            ENTER to try · ESC for a quick card
          </span>
        </div>
      </div>
    </section>
  );
}
