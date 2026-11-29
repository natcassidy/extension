// Field Journal v1: Pip's growth, how fresh each skill is, earned traits, and
// locked traits with how to earn them. Loaded on demand, after first paint.
import { useEffect, useRef } from 'preact/hooks';
import { SKILLS, STAGES, type Stage } from '../content/constants.ts';
import type { Trait } from '../content/schema.ts';
import { rules, skillInfo, skills, traits } from '../content/data.ts';
import type { PipEvent } from '../engine/events.ts';
import { repsForStage, stageIndex, traitLook, traitProgress, type PipState } from '../engine/pip.ts';
import type { BirdStage } from '../sprites/bird.ts';
import { pipLayers } from '../sprites/compose.ts';
import { recolour } from '../sprites/filters.ts';
import { SPRITE_CODES } from '../sprites/palette.ts';
import { PixelSprite } from './PixelSprite.tsx';

export interface JournalProps {
  state: PipState;
  /** The stage the user has seen. */
  stage: Stage;
  events: readonly PipEvent[];
  onClose: () => void;
}

const STAGE_NAMES: Record<Stage, string> = { egg: 'Egg', hatchling: 'Hatchling', fledgling: 'Fledgling', songbird: 'Songbird' };
const LOOK_WORDS = { fresh: 'Fresh', dusty: 'Dusty: a review card or two will brighten it', faded: 'Faded: two or three review cards bring it back' };
const SILHOUETTE = Object.fromEntries(Object.keys(SPRITE_CODES).map((c) => [c, 'd']));

export function Journal({ state, stage, events, onClose }: JournalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  const revealed = new Set(events.flatMap((e) => (e.type === 'trait_unlocked' ? [e.traitId] : [])));
  const earned = new Map(state.earned.map((e) => [e.id, e.at]));
  const bird: BirdStage = stage === 'egg' || stage === 'hatchling' ? 'fledgling' : stage;
  const found = traits.filter((t) => earned.has(t.id)).length;
  const nextStage = STAGES.find((s) => stageIndex(s) > stageIndex(state.stage));

  return (
    <dialog ref={ref} class="journal" aria-labelledby="journal-title" onClose={onClose} onCancel={onClose} data-testid="journal">
      <div class="journal-inner">
        <header class="journal-head">
          <h2 id="journal-title" class="label">
            Field Journal
          </h2>
          <span class="muted">
            {found} / {traits.length} traits found
          </span>
          <button type="button" class="btn" onClick={() => ref.current?.close()} autofocus>
            CLOSE
          </button>
        </header>

        <section aria-labelledby="j-growth">
          <h3 id="j-growth" class="label">
            Growing up
          </h3>
          <ol class="growth">
            {STAGES.map((s) => {
              const reached = stageIndex(s) <= stageIndex(state.stage);
              return (
                <li key={s} class={reached ? 'on' : ''} aria-current={s === state.stage ? 'step' : undefined}>
                  <span class="label">{STAGE_NAMES[s]}</span>
                  <span class="muted">{s === 'egg' ? 'at the start' : `${repsForStage(s, rules)} cards`}</span>
                </li>
              );
            })}
          </ol>
          <p>
            {state.reps} cards answered.{' '}
            {nextStage
              ? `${repsForStage(nextStage, rules) - state.reps} more to ${STAGE_NAMES[nextStage].toLowerCase()}.`
              : 'Adult species arrive in a later update.'}
            {stageIndex(state.stage) < stageIndex(rules.traitsFromStage) &&
              ` Traits start showing once Pip is a ${STAGE_NAMES[rules.traitsFromStage].toLowerCase()}; food eaten now still counts.`}
          </p>
        </section>

        <section aria-labelledby="j-fresh">
          <h3 id="j-fresh" class="label">
            Freshness
          </h3>
          <ul class="freshness">
            {SKILLS.map((s) => {
              const f = Math.round(state.freshness[s]);
              return (
                <li key={s}>
                  <span>{skillInfo[s].label}</span>
                  <span class={`bar look-${state.looks[s]}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={f} aria-label={`${skillInfo[s].label} freshness`}>
                    <span style={{ width: `${f}%` }} />
                  </span>
                  <span class="muted">{state.food[s] === 0 ? 'not fed yet' : state.looks[s]}</span>
                </li>
              );
            })}
          </ul>
        </section>

        {skills.map((sk) => {
          const list = traits.filter((t) => t.skill === sk.id);
          if (list.length === 0) return null;
          return (
            <section key={sk.id} aria-labelledby={`j-${sk.id}`}>
              <h3 id={`j-${sk.id}`} class="label">
                {sk.label} · {sk.foodLabel}
              </h3>
              <ul class="trait-grid">
                {list.map((t) => (
                  <TraitEntry key={t.id} trait={t} state={state} bird={bird} earned={earned.has(t.id)} waiting={earned.has(t.id) && !revealed.has(t.id)} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </dialog>
  );
}

function TraitEntry({ trait, state, bird, earned, waiting }: { trait: Trait; state: PipState; bird: BirdStage; earned: boolean; waiting: boolean }) {
  const look = traitLook(trait, state);
  const art = pipLayers({ stage: bird, traits: [{ id: trait.id, slot: trait.slot, look: earned ? look : 'fresh' }] });
  // Locked: the bird and the trait as a slate silhouette.
  const layers = earned ? art : art.map((l) => ({ ...l, sprite: recolour(l.sprite, SILHOUETTE) }));
  const progress = earned ? null : traitProgress(trait, state, rules);
  const skill = trait.skill ? skillInfo[trait.skill] : null;

  let how = '';
  if (progress?.kind === 'food') how = `Eat ${progress.need} ${foodName(progress.food)}`;
  else if (progress?.kind === 'stage') how = `Pip grows into a ${progress.stage} first (${progress.need} cards)`;
  else if (progress?.kind === 'reps') how = `Answer ${progress.need} cards`;

  return (
    <li class={`trait ${earned ? 'found' : 'locked'}`} data-testid={`trait-${trait.id}`}>
      <PixelSprite layers={layers} w={32} h={32} scale={3} label={earned ? `Pip with ${trait.name}` : `${trait.name}, not found yet`} />
      <div>
        <div class="trait-top">
          <span class={`rarity rarity-${trait.rarity}`}>{trait.rarity.toUpperCase()}</span>
          <span class="muted">{skill ? `${skill.label} tier ${trait.tier}` : ''}</span>
        </div>
        <h4>{trait.name}</h4>
        <p>{trait.look}</p>
        {earned ? (
          <p class="muted">{waiting ? 'Found! Its reveal is waiting after your next card.' : LOOK_WORDS[look]}</p>
        ) : (
          progress && (
            <>
              <p class="muted">
                {how}
                {trait.skill === 'research' && progress.kind === 'food' ? ' (research quests arrive in a later update)' : ''}
              </p>
              <span class="bar" role="meter" aria-valuemin={0} aria-valuemax={progress.need} aria-valuenow={Math.min(progress.have, progress.need)} aria-label={`${trait.name} progress`}>
                <span style={{ width: `${Math.min(100, (progress.have / progress.need) * 100)}%` }} />
              </span>
              <span class="muted">
                {Math.min(progress.have, progress.need)} / {progress.need}
              </span>
            </>
          )
        )}
      </div>
    </li>
  );
}

function foodName(food: string): string {
  const s = skills.find((x) => x.food === food);
  return s ? s.foodLabel.toLowerCase() : food;
}
