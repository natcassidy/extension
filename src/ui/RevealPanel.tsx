import { useEffect, useRef } from 'preact/hooks';
import type { Stage, Trait } from '../content/schema.ts';
import { skillInfo, rules } from '../content/data.ts';
import type { Spoken } from '../engine/lines.ts';
import type { Reveal } from '../engine/pip.ts';
import type { BirdStage } from '../sprites/bird.ts';
import { pipLayers, type ShownTrait } from '../sprites/compose.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface Props {
  reveal: Reveal;
  trait?: Trait;
  /** The bird to show the trait on. */
  birdStage: BirdStage;
  line: Spoken | null;
  /** How many more reveals are waiting after this one. */
  more: number;
  onContinue: () => void;
}

const STAGE_TEXT: Record<Exclude<Stage, 'egg'>, { title: string; body: string }> = {
  hatchling: {
    title: 'PIP HATCHED!',
    body: 'Every card you answer feeds Pip. Right answers bring food; misses still bring a crumb.',
  },
  fledgling: {
    title: 'PIP IS A FLEDGLING',
    body: 'Pip can grow traits now. Each skill’s food unlocks its own.',
  },
  songbird: {
    title: 'PIP IS A SONGBIRD',
    body: `Bigger wings, same appetite. ${rules.growth.songbird} cards answered so far.`,
  },
};

export function RevealPanel({ reveal, trait, birdStage, line, more, onContinue }: Props) {
  const goRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    goRef.current?.focus({ preventScroll: true });
  }, [reveal]);

  const shown: ShownTrait[] = trait ? [{ id: trait.id, slot: trait.slot, look: 'fresh' }] : [];
  const layers = pipLayers({ stage: birdStage, pose: { eyes: 'happy', beakOpen: false }, traits: shown });
  const isTrait = reveal.kind === 'trait' && trait;
  const rarity = trait?.rarity ?? 'common';

  return (
    <section
      class={`panel card-panel reveal reveal-${isTrait ? rarity : 'stage'}`}
      aria-label={isTrait ? 'New trait' : 'Pip grew'}
      data-testid="reveal"
      data-reveal={reveal.kind === 'trait' ? reveal.traitId : reveal.stage}
    >
      <div class="card-bar">
        <span>{isTrait ? 'NEW TRAIT' : 'PIP GREW'}</span>
        {isTrait && <span class={`rarity rarity-${rarity}`}>{rarity.toUpperCase()}</span>}
        {more > 0 && <span class="time">+{more} MORE</span>}
      </div>
      <div class="card-body reveal-body">
        <div class="reveal-art">
          <PixelSprite layers={layers} w={32} h={32} scale={6} label={isTrait ? `Pip with ${trait!.name}` : `Pip the ${birdStage}`} />
        </div>
        <div class="reveal-text">
          {isTrait ? (
            <>
              <h2 class="prompt">{trait!.name}</h2>
              <p class="explain">{trait!.look}</p>
              {trait!.skill && (
                <p class="muted">
                  From {skillInfo[trait!.skill].foodLabel.toLowerCase()}: {skillInfo[trait!.skill].label} tier {trait!.tier}.
                </p>
              )}
            </>
          ) : (
            reveal.kind === 'stage' &&
            reveal.stage !== 'egg' && (
              <>
                <h2 class="prompt">{STAGE_TEXT[reveal.stage].title}</h2>
                <p class="explain">{STAGE_TEXT[reveal.stage].body}</p>
              </>
            )
          )}
          {line && (
            <p class="reveal-line" lang={line.en ? 'fr' : undefined}>
              “{line.text}”
            </p>
          )}
        </div>
      </div>
      <div class="card-body card-actions">
        <button type="button" ref={goRef} class="btn go" onClick={onContinue} data-testid="continue">
          {more > 0 ? 'NEXT ▸' : 'BACK TO CARDS ▸'}
        </button>
        <span class="hint" aria-hidden="true">
          ENTER to continue
        </span>
      </div>
    </section>
  );
}
