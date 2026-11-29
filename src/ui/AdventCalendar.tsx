// The December advent calendar: a door a day. Today's door is free; a missed
// one costs a few feathers. Opening a door deals one gift-wrapped card.
import { rules } from '../content/data.ts';
import type { PipEvent } from '../engine/events.ts';
import { adventState, canOpenDoor } from '../engine/seasonal.ts';
import { FEATHER, GIFT } from '../sprites/raidArt.ts';
import { Modal } from './Modal.tsx';
import { PixelSprite } from './PixelSprite.tsx';

export interface AdventProps {
  events: readonly PipEvent[];
  now: number;
  /** A gift card is already waiting (or a boss run is on), so no door can open right now. */
  busy: boolean;
  onOpen: (door: number, cost: number) => void;
  onClose: () => void;
}

export function AdventCalendar({ events, now, busy, onOpen, onClose }: AdventProps) {
  const s = adventState(events, now, rules);
  const cost = rules.advent.missedDoorFeathers;
  return (
    <Modal title="Advent calendar" sub={`${s.opened} of ${rules.advent.lastDoor} doors open`} class="advent" testid="advent" onClose={onClose}>
      <p>
        A door a day until the 24th. Each one holds a gift-wrapped card worth +{rules.advent.xp} XP, right or wrong. Missed one? Open it any day in December for{' '}
        {cost} feathers. Pip sheds a feather for every {rules.advent.correctPerFeather} right answers.
      </p>
      <p class="feather-count" data-testid="feathers">
        <PixelSprite layers={[{ sprite: FEATHER, x: 0, y: 0 }]} w={8} h={8} scale={3} />
        <span>
          {s.feathers.balance} {s.feathers.balance === 1 ? 'feather' : 'feathers'}
        </span>
      </p>
      {busy && <p class="muted">Finish the card in front of you first, then pick a door.</p>}
      <ol class="advent-grid">
        {s.doors.map((d) => {
          const ok = !busy && canOpenDoor(s, d.door);
          const state = d.opened ? 'opened' : d.today ? 'today' : d.available ? 'missed' : 'shut';
          const label = d.opened
            ? `Door ${d.door}, open`
            : d.today
              ? `Door ${d.door}, today's door, free`
              : d.available
                ? `Door ${d.door}, missed, ${d.cost} feathers`
                : `Door ${d.door}, opens on December ${d.door}`;
          return (
            <li key={d.door}>
              <button
                type="button"
                class={`advent-door ${state}`}
                disabled={!ok}
                aria-label={label}
                title={label}
                data-testid={`door-${d.door}`}
                onClick={() => onOpen(d.door, d.cost)}
              >
                {d.opened ? <PixelSprite layers={[{ sprite: GIFT, x: 0, y: 0 }]} w={12} h={11} scale={3} /> : <span class="door-num">{d.door}</span>}
                {state === 'missed' && <span class="door-cost">{d.cost}✦</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </Modal>
  );
}
