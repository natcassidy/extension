// Field Journal v2: Pip's growth and species collection, how fresh each
// skill is, the traits that are close, and every trait family with
// silhouettes for the locked ones and riddles for secrets. Loaded on demand.
import { useEffect, useRef, useState } from 'preact/hooks';
import { FAMILIES, RARITIES, SKILLS, SPECIES, STAGES, type Family, type Stage } from '../content/constants.ts';
import type { Trait } from '../content/schema.ts';
import { raids, rules, skillInfo, species as speciesList, traits } from '../content/data.ts';
import { raidsWon } from '../engine/seasonal.ts';
import { raidSprite } from '../sprites/raidArt.ts';
import type { PipEvent } from '../engine/events.ts';
import { repsForStage, stageIndex, traitLook, traitProgress, type PipState } from '../engine/pip.ts';
import type { BirdStage } from '../sprites/bird.ts';
import { pipLayers } from '../sprites/compose.ts';
import { recolour } from '../sprites/filters.ts';
import { NEST_ART } from '../sprites/nestArt.ts';
import { SPRITE_CODES } from '../sprites/palette.ts';
import { colourMap } from './look.ts';
import { PixelSprite } from './PixelSprite.tsx';
import { closest, nextText, share } from './progress.ts';

export interface JournalProps {
  state: PipState;
  /** The stage the user has seen. */
  stage: Stage;
  events: readonly PipEvent[];
  onClose: () => void;
  /** The user says they passed the AWS exam (Phoenix). */
  onExamPassed: () => void;
}

const STAGE_NAMES: Record<Stage, string> = { egg: 'Egg', hatchling: 'Hatchling', fledgling: 'Fledgling', songbird: 'Songbird', adult: 'Adult' };
const FAMILY_NAMES: Record<Family, string> = {
  skill: 'Skill traits',
  life: 'Life wins',
  pair: 'Pair combos',
  grand: 'Triple and grand combos',
  habit: 'Habits',
  voice: 'Voices',
  nest: 'Nest decorations',
  rare: 'Rare, legendary and secret',
  seasonal: 'Seasonal looks',
};
const LOOK_WORDS = { fresh: 'Fresh', dusty: 'Dusty: a review card or two will brighten it', faded: 'Faded: two or three review cards bring it back' };
const SILHOUETTE = Object.fromEntries(Object.keys(SPRITE_CODES).map((c) => [c, 'd']));
const oneIn = (p: number) => `1 in ${Math.round(1 / p)}`;

export function Journal({ state, stage, events, onClose, onExamPassed }: JournalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  const revealed = new Set(events.flatMap((e) => (e.type === 'trait_unlocked' ? [e.traitId] : [])));
  const earned = new Map(state.earned.map((e) => [e.id, e.at]));
  const bird: BirdStage = stage === 'egg' || stage === 'hatchling' ? 'fledgling' : stage;
  const found = traits.filter((t) => earned.has(t.id)).length;
  const nextStage = STAGES.find((s) => stageIndex(s) > stageIndex(state.stage));
  const seenSpecies = new Set(state.moults.map((m) => m.species));
  const near = closest(state, 4);
  const passed = events.some((e) => e.type === 'exam_passed');
  const won = raidsWon(events);

  return (
    <dialog ref={ref} class="journal" aria-labelledby="journal-title" onClose={onClose} onCancel={onClose} data-testid="journal">
      <div class="journal-inner">
        <header class="journal-head">
          <h2 id="journal-title" class="label">
            Field Journal
          </h2>
          <span class="muted" data-testid="found-count">
            {found} / {traits.length} traits found
          </span>
          <button type="button" class="btn" onClick={() => ref.current?.close()} autofocus>
            CLOSE
          </button>
        </header>

        <section aria-labelledby="j-rarity">
          <h3 id="j-rarity" class="label">
            By rarity
          </h3>
          <ul class="rarity-counts">
            {RARITIES.map((r) => {
              const all = traits.filter((t) => t.rarity === r);
              return (
                <li key={r}>
                  <span class={`rarity rarity-${r}`}>{r.toUpperCase()}</span> {all.filter((t) => earned.has(t.id)).length}/{all.length}
                </li>
              );
            })}
          </ul>
        </section>

        {near.length > 0 && (
          <section aria-labelledby="j-near">
            <h3 id="j-near" class="label">
              Almost there
            </h3>
            <ul class="near">
              {near.map(({ trait, progress }) => (
                <li key={trait.id}>
                  <span>{nextText(trait, progress)}</span>
                  <span class="bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((share(progress) ?? 0) * 100)} aria-label={`${trait.name} progress`}>
                    <span style={{ width: `${Math.round((share(progress) ?? 0) * 100)}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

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
                  <span class="muted">
                    {s === 'egg' ? 'at the start' : s === 'adult' ? `${rules.adult.reps} cards, ${rules.adult.activeDays} days` : `${repsForStage(s, rules)} cards`}
                  </span>
                </li>
              );
            })}
          </ol>
          <p>
            {state.reps} cards answered on {state.stats.activeDays} day{state.stats.activeDays === 1 ? '' : 's'}.{' '}
            {nextStage === 'adult'
              ? `Adulthood needs ${Math.max(0, rules.adult.reps - state.reps)} more cards and ${Math.max(0, rules.adult.activeDays - state.stats.activeDays)} more active days.`
              : nextStage
                ? `${repsForStage(nextStage, rules) - state.reps} more to ${STAGE_NAMES[nextStage].toLowerCase()}.`
                : `Pip moults again about every ${Math.round(rules.adult.remoultDays / 30)} months, into whatever it ate most in the last ${rules.adult.windowDays} days.`}
            {stageIndex(state.stage) < stageIndex(rules.traitsFromStage) &&
              ` Traits start showing once Pip is a ${STAGE_NAMES[rules.traitsFromStage].toLowerCase()}; food eaten now still counts.`}
          </p>
        </section>

        <section aria-labelledby="j-raids">
          <h3 id="j-raids" class="label">
            Raid log
          </h3>
          <p>
            Every weekend a monster sits by the nest; each right answer on Saturday or Sunday is a hit. One that isn’t beaten just waits for the next
            weekend. {won.length > 0 ? `${won.length} beaten so far.` : 'None beaten yet.'}
          </p>
          <ul class="raid-log" data-testid="raid-log">
            {raids.map((r) => {
              const times = won.filter((w) => w.raidId === r.id).length;
              return (
                <li key={r.id} class={times > 0 ? '' : 'unknown'}>
                  <PixelSprite layers={[{ sprite: raidSprite(r), x: 0, y: 0 }]} w={16} h={16} scale={3} label={times > 0 ? r.name : 'A monster not met yet'} />
                  <span>{times > 0 ? r.name : '???'}</span>
                  {times > 0 && <span class="muted">{times > 1 ? `beaten ${times}×` : r.blurb}</span>}
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="j-species">
          <h3 id="j-species" class="label">
            Species · {seenSpecies.size} / {SPECIES.length}
          </h3>
          <ul class="species-grid">
            {speciesList.map((sp) => {
              const seen = seenSpecies.has(sp.id);
              const layers = pipLayers({ stage: 'adult', species: sp.id });
              return (
                <li key={sp.id} class={seen ? 'found' : 'locked'} data-testid={`species-${sp.id}`}>
                  <PixelSprite
                    layers={seen ? layers : layers.map((l) => ({ ...l, sprite: recolour(l.sprite, SILHOUETTE) }))}
                    w={32}
                    h={32}
                    scale={2}
                    label={seen ? `Pip as a ${sp.name}` : `${sp.name}, not yet`}
                  />
                  <span class="label">{sp.name}</span>
                  <span class="muted">{sp.food === 'balanced' ? 'balanced food' : `mostly ${skillInfo[SKILLS.find((k) => skillInfo[k].food === sp.food)!].foodLabel.toLowerCase()}`}</span>
                </li>
              );
            })}
          </ul>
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
          <p class="muted">Combo traits fade with whichever of their skills is most faded.</p>
        </section>

        {FAMILIES.map((family) => {
          const list = traits.filter((t) => t.family === family);
          const groups: [string, Trait[]][] =
            family === 'skill' ? SKILLS.map((k) => [`${skillInfo[k].label} · ${skillInfo[k].foodLabel}`, list.filter((t) => t.skill === k)]) : [[FAMILY_NAMES[family], list]];
          return (
            <section key={family} aria-labelledby={`j-${family}`}>
              <h3 id={`j-${family}`} class="label">
                {FAMILY_NAMES[family]} · {list.filter((t) => earned.has(t.id)).length}/{list.length}
              </h3>
              {groups.map(([title, group]) => (
                <div key={title}>
                  {family === 'skill' && <h4 class="label group-title">{title}</h4>}
                  <ul class="trait-grid">
                    {group.map((t) => (
                      <TraitEntry key={t.id} trait={t} state={state} bird={bird} earned={earned.has(t.id)} waiting={earned.has(t.id) && !revealed.has(t.id)} />
                    ))}
                  </ul>
                </div>
              ))}
              {family === 'rare' && (
                <p class="muted">
                  Drop rates, all on right answers you were giving anyway: Golden Feather {oneIn(rules.loot.goldenFeather)}, a new colour scheme{' '}
                  {oneIn(rules.loot.palette)}, a rare card (×{rules.loot.rareCardXp} XP) {oneIn(rules.loot.rareCard)} cards dealt, Shiny {oneIn(rules.loot.shiny)} at
                  hatching and each moult. Nothing can be bought.
                </p>
              )}
            </section>
          );
        })}

        <section aria-labelledby="j-exam">
          <h3 id="j-exam" class="label">
            The big one
          </h3>
          {passed ? (
            <p>You passed the AWS Solutions Architect Associate exam. Pip remembers.</p>
          ) : confirming ? (
            <p>
              Passed the AWS Solutions Architect Associate exam for real?{' '}
              <button type="button" class="btn go" onClick={onExamPassed} data-testid="exam-passed-yes">
                YES, I PASSED
              </button>{' '}
              <button type="button" class="btn" onClick={() => setConfirming(false)}>
                NOT YET
              </button>
            </p>
          ) : (
            <p>
              Pip can't see your exam results.{' '}
              <button type="button" class="btn" onClick={() => setConfirming(true)} data-testid="exam-passed">
                I PASSED THE AWS EXAM
              </button>
            </p>
          )}
        </section>
      </div>
    </dialog>
  );
}

function TraitEntry({ trait, state, bird, earned, waiting }: { trait: Trait; state: PipState; bird: BirdStage; earned: boolean; waiting: boolean }) {
  const look = traitLook(trait, state);
  let art = pipLayers({ stage: bird, traits: ['voice', 'nest', 'colour'].includes(trait.slot) ? [] : [{ id: trait.id, slot: trait.slot, look: earned ? look : 'fresh' }], palette: trait.slot === 'colour' ? colourMap(trait.id) : undefined });
  const nest = NEST_ART[trait.id];
  if (nest) art = [{ sprite: nest, x: Math.floor((32 - nest.w) / 2), y: 32 - nest.h }];
  const secret = !!trait.riddle && !earned;
  // Locked: the bird and the trait as a slate silhouette.
  const layers = earned ? art : art.map((l) => ({ ...l, sprite: recolour(l.sprite, SILHOUETTE) }));
  const progress = earned || trait.waitsFor ? null : traitProgress(trait, state, rules);
  const s = share(progress);

  return (
    <li class={`trait ${earned ? 'found' : 'locked'}`} data-testid={`trait-${trait.id}`}>
      <PixelSprite layers={layers} w={32} h={32} scale={3} label={earned ? `Pip with ${trait.name}` : secret ? 'A secret, not found yet' : `${trait.name}, not found yet`} />
      <div>
        <div class="trait-top">
          <span class={`rarity rarity-${trait.rarity}`}>{secret ? 'SECRET' : trait.rarity.toUpperCase()}</span>
          <span class="muted">{trait.skill ? `${skillInfo[trait.skill].label} tier ${trait.tier}` : trait.parents ? trait.parents.map((p) => skillInfo[p].label).join(' + ') : ''}</span>
        </div>
        <h4>{secret ? '???' : trait.name}</h4>
        <p>{secret ? `“${trait.riddle}”` : trait.look}</p>
        {earned ? (
          <p class="muted">{waiting ? 'Found! Pip shows it off at the next trait moment (they come every few days).' : trait.skill || trait.parents ? LOOK_WORDS[look] : 'Found.'}</p>
        ) : trait.waitsFor ? (
          <p class="muted">Arrives with: {trait.waitsFor}.</p>
        ) : (
          !secret && (
            <>
              <p class="muted">
                {progress?.kind === 'stage' ? `Pip grows into a ${progress.stage} first (${progress.need} cards)` : trait.how}
                {trait.skill === 'research' && ' (from research quests: see RESEARCH)'}
              </p>
              {progress && s !== null && 'need' in progress && (
                <>
                  <span class="bar" role="meter" aria-valuemin={0} aria-valuemax={progress.need} aria-valuenow={Math.min(progress.have, progress.need)} aria-label={`${trait.name} progress`}>
                    <span style={{ width: `${Math.round(s * 100)}%` }} />
                  </span>
                  <span class="muted">
                    {Math.min(progress.have, progress.need)} / {progress.need}
                  </span>
                </>
              )}
              {progress?.kind === 'fresh' && <p class="muted">Needs {progress.skills.map((k) => skillInfo[k].label).join(' and ')} fresh again.</p>}
            </>
          )
        )}
      </div>
    </li>
  );
}
