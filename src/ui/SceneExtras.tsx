// Things by the nest: this weekend's raid monster, Pip's weekly letter and
// the advent calendar's gift. Each is a real button with a label.
import type { RaidState } from '../engine/seasonal.ts';
import { ENVELOPE, GIFT, raidSprite } from '../sprites/raidArt.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface Props {
  raid: RaidState | null;
  /** Changes on every hit, restarting the flash. */
  hitKey: number;
  letter: boolean;
  advent: { doorsLeft: number } | null;
  onLetter: () => void;
  onAdvent: () => void;
  onRaid: () => void;
}

export function SceneExtras({ raid, hitKey, letter, advent, onLetter, onAdvent, onRaid }: Props) {
  const left = raid ? raid.hp - raid.damage : 0;
  return (
    <>
      <div class="scene-buttons">
        {letter && (
          <button type="button" class="scene-btn" onClick={onLetter} aria-label="A letter from Pip" title="A letter from Pip" data-testid="letter-button">
            <PixelSprite layers={[{ sprite: ENVELOPE, x: 0, y: 0 }]} w={12} h={9} scale={4} />
          </button>
        )}
        {advent && (
          <button
            type="button"
            class={`scene-btn ${advent.doorsLeft > 0 ? 'glow' : ''}`}
            onClick={onAdvent}
            aria-label={advent.doorsLeft > 0 ? `Advent calendar, ${advent.doorsLeft} door${advent.doorsLeft === 1 ? '' : 's'} to open` : 'Advent calendar'}
            title="Advent calendar"
            data-testid="advent-button"
          >
            <PixelSprite layers={[{ sprite: GIFT, x: 0, y: 0 }]} w={12} h={11} scale={4} />
          </button>
        )}
      </div>
      {raid && raid.here && (
        <button
          type="button"
          class={`raid ${raid.wonThisWeekend ? 'won' : ''}`}
          onClick={onRaid}
          aria-label={
            raid.wonThisWeekend
              ? `${raid.raid.name}, beaten this weekend`
              : raid.beaten
                ? `${raid.raid.name} is beaten! Finish this card to see it go.`
                : `Weekend raid: ${raid.raid.name}, ${left} of ${raid.hp} health left. Right answers this weekend are hits.`
          }
          title={raid.raid.blurb}
          data-testid="raid"
        >
          <span key={hitKey} class={hitKey > 0 ? 'raid-art hit' : 'raid-art'}>
            <PixelSprite layers={[{ sprite: raidSprite(raid.raid, raid.wonThisWeekend), x: 0, y: 0 }]} w={16} h={16} scale={4} />
          </span>
          <span class="raid-name">{raid.beaten ? 'BEATEN!' : raid.raid.name}</span>
          {!raid.wonThisWeekend && (
            <span class="raid-hp" aria-hidden="true">
              <span style={{ width: `${(left / raid.hp) * 100}%` }} />
            </span>
          )}
        </button>
      )}
    </>
  );
}
