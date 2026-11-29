import { useEffect, useRef, useState } from 'preact/hooks';
import type { Species, Stage, Trait } from '../content/schema.ts';
import { paletteById, rules, skillInfo, speciesById } from '../content/data.ts';
import type { Spoken } from '../engine/lines.ts';
import type { Reveal } from '../engine/pip.ts';
import type { BirdStage } from '../sprites/bird.ts';
import { pipLayers, type ShownTrait } from '../sprites/compose.ts';
import { recolour, type CodeMap } from '../sprites/filters.ts';
import { NEST_ART } from '../sprites/nestArt.ts';
import { SPRITE_CODES } from '../sprites/palette.ts';
import { colourMap } from './look.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface Props {
  reveal: Reveal;
  trait?: Trait;
  /** The bird to show the trait on. */
  birdStage: BirdStage;
  species?: Species | null;
  palette?: CodeMap;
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
  adult: {
    title: 'PIP IS ALL GROWN UP',
    body: 'Pip moults into the species that matches what it ate this month. It moults again each season.',
  },
};

const SILHOUETTE = Object.fromEntries(Object.keys(SPRITE_CODES).map((c) => [c, 'k']));
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

type Phase = 'dark' | 'flash' | 'colour';

export function RevealPanel({ reveal, trait, birdStage, species, palette, line, more, onContinue }: Props) {
  const goRef = useRef<HTMLButtonElement>(null);
  const rarity = reveal.kind === 'loot' ? 'rare' : reveal.kind === 'species' ? 'epic' : (trait?.rarity ?? 'common');
  const dramatic = reveal.kind !== 'stage' && (rarity === 'rare' || rarity === 'epic' || rarity === 'legendary');
  const [phase, setPhase] = useState<Phase>(dramatic && !reducedMotion() ? 'dark' : 'colour');

  useEffect(() => {
    goRef.current?.focus({ preventScroll: true });
    if (!dramatic || reducedMotion()) return setPhase('colour');
    setPhase('dark');
    const a = window.setTimeout(() => setPhase('flash'), 550);
    const b = window.setTimeout(() => setPhase('colour'), 700);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [reveal]);

  const isTrait = reveal.kind === 'trait' && trait;
  const shown: ShownTrait[] = trait && !['voice', 'nest', 'colour'].includes(trait.slot) ? [{ id: trait.id, slot: trait.slot, look: 'fresh' }] : [];
  const revealPalette = reveal.kind === 'loot' ? colourMap(`palette:${reveal.lootId}`) : trait?.slot === 'colour' ? colourMap(trait.id) : palette;
  const revealSpecies = reveal.kind === 'species' ? reveal.species : species;
  const stage: BirdStage = reveal.kind === 'species' ? 'adult' : birdStage;
  let layers = pipLayers({ stage, pose: { eyes: 'happy', beakOpen: false }, traits: shown, species: revealSpecies, palette: revealPalette });
  const nest = trait?.slot === 'nest' ? NEST_ART[trait.id] : undefined;
  if (nest) layers = [{ sprite: nest, x: Math.floor((32 - nest.w) / 2), y: 32 - nest.h }];
  if (phase !== 'colour') layers = layers.map((l) => ({ ...l, sprite: recolour(l.sprite, phase === 'dark' ? SILHOUETTE : Object.fromEntries(Object.keys(SPRITE_CODES).map((c) => [c, 'w']))) }));

  let kicker = 'PIP GREW';
  if (isTrait) kicker = trait!.slot === 'voice' ? 'NEW VOICE' : trait!.slot === 'nest' ? 'FOR THE NEST' : 'NEW TRAIT';
  else if (reveal.kind === 'species') kicker = reveal.index === 0 ? 'FIRST MOULT' : 'SEASONAL MOULT';
  else if (reveal.kind === 'loot') kicker = 'LOOT!';

  const label =
    reveal.kind === 'species'
      ? `Pip the ${reveal.species}`
      : reveal.kind === 'loot'
        ? `Pip in ${paletteById.get(reveal.lootId)?.name ?? 'new'} colours`
        : isTrait
          ? `Pip with ${trait!.name}`
          : `Pip the ${birdStage}`;

  return (
    <section
      class={`panel card-panel reveal reveal-${reveal.kind === 'stage' ? 'stage' : rarity} phase-${phase}`}
      aria-label={kicker.toLowerCase()}
      data-testid="reveal"
      data-reveal={reveal.kind === 'trait' ? reveal.traitId : reveal.kind === 'stage' ? reveal.stage : reveal.kind === 'species' ? reveal.species : reveal.lootId}
      data-rarity={rarity}
    >
      <div class="card-bar">
        <span>{kicker}</span>
        {reveal.kind !== 'stage' && <span class={`rarity rarity-${rarity}`}>{rarity.toUpperCase()}</span>}
        {more > 0 && <span class="time">+{more} MORE</span>}
      </div>
      <div class="card-body reveal-body">
        <div class="reveal-art">
          <PixelSprite layers={layers} w={32} h={32} scale={6} label={label} />
        </div>
        <div class="reveal-text">
          {isTrait && (
            <>
              <h2 class="prompt">{trait!.name}</h2>
              <p class="explain">{trait!.look}</p>
              <p class="muted">
                {trait!.skill ? `From ${skillInfo[trait!.skill].foodLabel.toLowerCase()}: ${skillInfo[trait!.skill].label} tier ${trait!.tier}.` : `${trait!.how}.`}
                {trait!.slot === 'voice' && ' Pip talks this way now; switch voices in the WARDROBE.'}
              </p>
            </>
          )}
          {reveal.kind === 'stage' && reveal.stage !== 'egg' && (
            <>
              <h2 class="prompt">{STAGE_TEXT[reveal.stage].title}</h2>
              <p class="explain">{STAGE_TEXT[reveal.stage].body}</p>
            </>
          )}
          {reveal.kind === 'species' && (
            <>
              <h2 class="prompt">PIP IS A {speciesById.get(reveal.species)?.name.toUpperCase()}</h2>
              <p class="explain">{speciesById.get(reveal.species)?.personality}</p>
              <p class="muted">Every trait carries over. The journal keeps every species Pip has been.</p>
            </>
          )}
          {reveal.kind === 'loot' && (
            <>
              <h2 class="prompt">{paletteById.get(reveal.lootId)?.name} colours</h2>
              <p class="explain">A new colour scheme dropped. Try it on in the WARDROBE.</p>
            </>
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
