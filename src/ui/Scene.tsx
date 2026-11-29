import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Food, LifeWin, Species, Stage } from '../content/schema.ts';
import { skills, traitById } from '../content/data.ts';
import type { CodeMap } from '../sprites/filters.ts';
import { NEST_ART } from '../sprites/nestArt.ts';
import type { Spoken } from '../engine/lines.ts';
import type { Mood } from '../engine/pip.ts';
import { STAGE_ART, type BirdStage, type Eyes } from '../sprites/bird.ts';
import { pipLayers, type ShownTrait } from '../sprites/compose.ts';
import { BERRY_SPRITES, EGG, EGG_CRACKS, FOOD_SPRITES, NEST_WIDE, crackLayer, drawLayers, eggHalves, type Layer } from '../sprites/sprites.ts';
import { flyTo, reducedMotion, sounds } from './fx.ts';
import { PixelSprite } from './PixelSprite.tsx';

export interface Feed {
  key: number;
  food: Food;
  /** A life win's berry instead of the food. */
  berry?: LifeWin;
  /** Page point the food flies from (the answer that was clicked). */
  from: { x: number; y: number };
}

export interface Reaction {
  key: number;
  kind: 'win' | 'miss' | 'wake';
}

export interface Growth {
  key: number;
  from: Stage;
  to: Stage;
}

interface Props {
  stage: Stage;
  cracks: number;
  /** The egg's caption; once hatched, Pip's speech replaces it. */
  eggCaption: string;
  speech: Spoken | null;
  mood: Mood;
  traits: readonly ShownTrait[];
  foods: Record<Food, number>;
  /** Changes on every answer, which restarts the egg's wobble. */
  wobbleKey: number;
  feed: Feed | null;
  reaction: Reaction | null;
  growth: Growth | null;
  sound: boolean;
  /** Adults: the species shown. */
  species?: Species | null;
  /** The colour-slot palette (Shiny, Phoenix, loot palettes). */
  palette?: CodeMap;
  /** The nest decoration shown beside the nest. */
  nest?: string | null;
  /** Extra controls under the pantry (life wins). */
  children?: ComponentChildren;
  /** The HA! button under a pun. */
  onLaugh?: () => void;
  /** Things by the nest (raid monster, letter, advent gift). */
  overlay?: ComponentChildren;
}

const W = 32;
const H = 39;
const SCALE = 7;
const NEST_Y = 31;
const EGG_X = 8;
const EGG_Y = 20;


/** A timer-driven flag: true for `ms` after each call to its trigger. */
function usePulse(): [boolean, (ms: number) => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<number>(0);
  const trigger = (ms: number) => {
    clearTimeout(timer.current);
    setOn(true);
    timer.current = window.setTimeout(() => setOn(false), ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [on, trigger];
}

type Phase = 'none' | 'shake' | 'split' | 'flash-old' | 'flash-new';

export function Scene(props: Props) {
  const { stage, cracks, eggCaption, speech, mood, traits, foods, wobbleKey, feed, reaction, growth, sound, species, palette, nest, children, onLaugh, overlay } = props;
  const canvasRef = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState(0);
  const [blink, setBlink] = useState(false);
  const [eating, triggerEating] = usePulse();
  const [hopping, triggerHop] = usePulse();
  const [drizzle, triggerDrizzle] = usePulse();
  const [phase, setPhase] = useState<Phase>('none');
  const [fromStage, setFromStage] = useState<Stage>(stage);
  const asleep = mood === 'asleep' && stage !== 'egg';

  // Idle loop: a slow bob (slower when asleep) and a blink every few seconds.
  useEffect(() => {
    if (stage === 'egg' || reducedMotion()) return;
    const bob = window.setInterval(() => setFrame((f) => (f + 1) % 2), asleep ? 1100 : 550);
    let blinkTimer = 0;
    const scheduleBlink = () => {
      blinkTimer = window.setTimeout(
        () => {
          setBlink(true);
          window.setTimeout(() => setBlink(false), mood === 'sleepy' ? 500 : 140);
          scheduleBlink();
        },
        2500 + Math.random() * 3000,
      );
    };
    if (!asleep) scheduleBlink();
    return () => {
      clearInterval(bob);
      clearTimeout(blinkTimer);
    };
  }, [stage, asleep, mood]);

  // Chomp, chomp: the beak opens and shuts while eating.
  const [chomp, setChomp] = useState(false);
  useEffect(() => {
    if (!eating) return setChomp(false);
    setChomp(true);
    const t = window.setInterval(() => setChomp((c) => !c), 120);
    return () => clearInterval(t);
  }, [eating]);

  // Reactions to answers.
  useEffect(() => {
    if (!reaction) return;
    if (reaction.kind === 'miss') triggerDrizzle(1600);
    else triggerHop(500);
  }, [reaction?.key]);

  // Food flies from the answer into Pip's beak (or into the pantry while Pip is an egg).
  useEffect(() => {
    if (!feed) return;
    const icon = document.createElement('canvas');
    const sprite = feed.berry ? BERRY_SPRITES[feed.berry] : FOOD_SPRITES[feed.food];
    icon.width = sprite.w * 5;
    icon.height = sprite.h * 5;
    const ctx = icon.getContext('2d');
    if (ctx) drawLayers(ctx, [{ sprite, x: 0, y: 0 }], 5);
    const target = feedTarget(stage, feed.food, canvasRef.current);
    if (!target) return;
    void flyTo(icon, feed.from, target).then(() => {
      if (stage === 'egg') return;
      triggerEating(480);
      if (sound) sounds.crunch();
    });
  }, [feed?.key]);

  // Hatching and growing up.
  useEffect(() => {
    if (!growth) return;
    setFromStage(growth.from);
    if (reducedMotion()) {
      setPhase('none');
      triggerHop(500);
      return;
    }
    const steps: [Phase, number][] =
      growth.from === 'egg'
        ? [
            ['shake', 0],
            ['split', 900],
            ['none', 1900],
          ]
        : [
            ['flash-old', 0],
            ['flash-new', 150],
            ['flash-old', 300],
            ['flash-new', 450],
            ['flash-old', 600],
            ['flash-new', 750],
            ['flash-old', 900],
            ['none', 1050],
          ];
    const timers = steps.map(([p, at]) => window.setTimeout(() => setPhase(p), at));
    const hop = window.setTimeout(() => triggerHop(500), steps.at(-1)![1]);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(hop);
    };
  }, [growth?.key]);

  const shownStage: Stage = phase === 'shake' ? 'egg' : phase === 'flash-old' ? fromStage : stage;

  const layers = useMemo((): Layer[] => {
    if (shownStage === 'egg') {
      return [
        { sprite: EGG, x: EGG_X, y: EGG_Y },
        { sprite: crackLayer(phase === 'shake' ? EGG_CRACKS.length : cracks), x: EGG_X, y: EGG_Y },
        { sprite: NEST_WIDE, x: 0, y: NEST_Y },
      ];
    }
    const bird = shownStage as BirdStage;
    let eyes: Eyes = 'open';
    if (asleep || blink) eyes = 'closed';
    else if (eating || hopping || mood === 'happy') eyes = 'happy';
    const pose = { eyes, beakOpen: eating && chomp };
    const pip = pipLayers({ stage: bird, pose, frame, traits: phase === 'none' ? traits : [], drizzle, species, palette });
    if (phase === 'split') {
      const { top, bottom } = eggHalves();
      return [
        { sprite: NEST_WIDE, x: 0, y: NEST_Y },
        ...pip,
        { sprite: bottom, x: EGG_X, y: EGG_Y + 3 },
        { sprite: top, x: EGG_X + 3, y: EGG_Y - 12 },
      ];
    }
    return [{ sprite: NEST_WIDE, x: 0, y: NEST_Y }, ...pip];
  }, [shownStage, phase, cracks, asleep, blink, eating, chomp, hopping, mood, frame, traits, drizzle, species, palette]);
  const nestArt = nest && shownStage !== 'egg' ? NEST_ART[nest] : undefined;

  const wobble = 4 + (cracks / EGG_CRACKS.length) * 6;
  const label = describe(shownStage, cracks, mood, traits, species);
  const jittery = traits.some((t) => t.id === 'espresso-shot');
  const motion = [
    shownStage === 'egg' && wobbleKey > 0 && phase === 'none' ? 'wobble' : '',
    phase === 'shake' ? 'shake' : '',
    hopping ? 'hop' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section class="panel scene-panel" aria-label="Pip's perch">
      <div class="scene">
        <svg
          class="scene-bg"
          viewBox="0 0 96 76"
          preserveAspectRatio="xMidYMid slice"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <rect x="8" y="22" width="14" height="3" fill="#FFF1E8" />
          <rect x="5" y="25" width="20" height="3" fill="#FFF1E8" />
          <rect x="70" y="28" width="12" height="3" fill="#FFF1E8" />
          <rect x="67" y="31" width="18" height="3" fill="#FFF1E8" />
          <rect x="0" y="66" width="96" height="10" fill="#008751" />
          <rect x="0" y="64" width="96" height="2" fill="#00E436" />
          <rect x="10" y="58" width="80" height="4" fill="#AB5236" />
          <rect x="10" y="62" width="80" height="1" fill="#5F574F" />
          <rect x="76" y="52" width="3" height="6" fill="#AB5236" />
          <rect x="79" y="50" width="5" height="3" fill="#00E436" />
        </svg>
        {overlay}
        <Bubble stage={stage} eggCaption={eggCaption} speech={speech} asleep={asleep} onLaugh={onLaugh} />
        {nestArt && (
          <div class="nest-deco" data-testid="nest-deco" style={{ '--w': `${nestArt.w * 5}px` }}>
            <PixelSprite layers={[{ sprite: nestArt, x: 0, y: 0 }]} w={nestArt.w} h={nestArt.h} scale={5} label={traitById.get(nest!)?.name} />
          </div>
        )}
        <div class="pip-spot" ref={canvasRef} data-testid="pip" data-stage={shownStage} data-mood={mood}>
          <div key={stage === 'egg' ? wobbleKey : 0} class={motion} style={{ '--wobble': wobble }}>
            <div class={jittery && !asleep && phase === 'none' ? 'jittery' : undefined}>
              <PixelSprite layers={layers} w={W} h={H} scale={SCALE} label={label} />
            </div>
          </div>
          {asleep && (
            <span class="zzz" aria-hidden="true">
              z<span>z</span>
              <span>z</span>
            </span>
          )}
        </div>
      </div>

      <div class="pantry">
        <h2 class="label">Pantry</h2>
        <ul class="pantry-grid">
          {skills.map((s) => {
            const n = foods[s.food];
            return (
              <li key={s.id} title={`${s.foodLabel} from ${s.label} cards`}>
                <div class={`food-tile ${n > 0 ? 'fed' : ''}`} data-food={s.food}>
                  <PixelSprite layers={[{ sprite: FOOD_SPRITES[s.food], x: 0, y: 0 }]} w={8} h={8} scale={4} />
                  <span class="count">{n}</span>
                </div>
                <span>
                  {s.label.toUpperCase()}
                  <span class="sr-only">
                    : {n} {s.foodLabel.toLowerCase()}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        {children}
      </div>
    </section>
  );
}

function Bubble({ stage, eggCaption, speech, asleep, onLaugh }: { stage: Stage; eggCaption: string; speech: Spoken | null; asleep: boolean; onLaugh?: () => void }) {
  if (stage === 'egg') {
    return (
      <p class="caption" aria-live="polite">
        {eggCaption}
      </p>
    );
  }
  if (asleep && !speech) {
    return (
      <p class="caption bubble sleeping" aria-live="polite" data-testid="speech">
        Pip is napping. <span class="muted">Any card wakes it.</span>
      </p>
    );
  }
  if (!speech) return null;
  return (
    <p class="caption bubble" aria-live="polite" data-testid="speech" lang={speech.en ? 'fr' : undefined}>
      {speech.text}
      {speech.en && (
        <span class="translation" lang="en">
          {speech.en}
        </span>
      )}
      {speech.situation === 'pun' && onLaugh && (
        <button type="button" class="btn laugh" onClick={onLaugh} data-testid="laugh">
          HA!
        </button>
      )}
    </p>
  );
}

/** Page coordinates of Pip's beak, or of the pantry tile while Pip is an egg. */
function feedTarget(stage: Stage, food: Food, spot: HTMLElement | null): { x: number; y: number } | null {
  if (stage === 'egg') {
    const tile = document.querySelector(`[data-food="${food}"]`);
    if (!tile) return null;
    const r = tile.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  const canvas = spot?.querySelector('canvas');
  if (!canvas) return null;
  const r = canvas.getBoundingClientRect();
  const [bx, by] = STAGE_ART[stage as BirdStage].anchors.beak;
  const k = r.width / W;
  return { x: r.left + (bx + 1) * k, y: r.top + (by + 1) * k };
}

const MOOD_WORDS: Record<Mood, string> = {
  asleep: 'napping',
  sleepy: 'sleepy',
  hungry: 'peckish',
  happy: 'happy',
  content: 'content',
};

function describe(stage: Stage, cracks: number, mood: Mood, traits: readonly ShownTrait[], species?: Species | null): string {
  if (stage === 'egg') {
    return cracks === 0 ? 'An egg in a nest' : `An egg in a nest with ${cracks} crack${cracks > 1 ? 's' : ''}`;
  }
  const name = (t: ShownTrait) => traitById.get(t.id)?.name ?? t.id.replace(/-/g, ' ');
  const wearing = traits.filter((t) => t.slot !== 'voice').map((t) => (t.look === 'fresh' ? name(t) : `${name(t)} (a bit ${t.look})`));
  const extra = wearing.length > 0 ? `, wearing ${wearing.join(', ')}` : '';
  return `Pip the ${stage === 'adult' && species ? species : stage}, ${MOOD_WORDS[mood]}${extra}`;
}
