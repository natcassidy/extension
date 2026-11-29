// The wardrobe: choose which earned trait shows in each slot (or nothing),
// pick a voice and a colour scheme, or let "surprise me" rotate things daily.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Slot } from '../content/constants.ts';
import { paletteById, traitById, traits } from '../content/data.ts';
import type { PipEvent } from '../engine/events.ts';
import type { PipState, Wardrobe as WardrobeSettings } from '../engine/pip.ts';
import type { BirdStage } from '../sprites/bird.ts';
import { pipLayers } from '../sprites/compose.ts';
import { NEST_ART } from '../sprites/nestArt.ts';
import { pipLook } from './look.ts';
import { PixelSprite } from './PixelSprite.tsx';

export interface WardrobeProps {
  state: PipState;
  events: readonly PipEvent[];
  stage: BirdStage;
  wardrobe: WardrobeSettings;
  now: number;
  onChange: (w: WardrobeSettings) => void;
  onClose: () => void;
}

const ROWS: { slot: Slot; label: string }[] = [
  { slot: 'head', label: 'Head' },
  { slot: 'face', label: 'Face' },
  { slot: 'neck', label: 'Neck' },
  { slot: 'plumage', label: 'Plumage' },
  { slot: 'held', label: 'Held' },
  { slot: 'floating', label: 'Floating' },
  { slot: 'aura', label: 'Aura' },
  { slot: 'tail', label: 'Tail' },
  { slot: 'feet', label: 'Feet' },
  { slot: 'nest', label: 'Nest' },
  { slot: 'colour', label: 'Colours' },
  { slot: 'voice', label: 'Voice' },
];

export function Wardrobe({ state, events, stage, wardrobe, now, onChange, onClose }: WardrobeProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  const revealed = new Set(events.flatMap((e) => (e.type === 'trait_unlocked' ? [e.traitId] : [])));
  const loot = new Set(events.flatMap((e) => (e.type === 'loot_found' ? [e.lootId] : [])));
  const owned = state.earned.filter((e) => revealed.has(e.id)).map((e) => traitById.get(e.id)!).filter(Boolean);
  const look = pipLook(state, events, wardrobe, now);
  const preview = pipLayers({ stage, traits: look.traits, species: look.species, palette: look.palette, pose: { eyes: 'happy', beakOpen: false } });
  const nest = look.nest ? NEST_ART[look.nest] : undefined;

  const pick = (slot: Slot, value: string | null | undefined) => {
    const picks = { ...wardrobe.picks };
    if (value === undefined) delete picks[slot];
    else picks[slot] = value;
    onChange({ ...wardrobe, picks });
  };

  return (
    <dialog ref={ref} class="journal wardrobe" aria-labelledby="wardrobe-title" onClose={onClose} onCancel={onClose} data-testid="wardrobe">
      <div class="journal-inner">
        <header class="journal-head">
          <h2 id="wardrobe-title" class="label">
            Wardrobe
          </h2>
          <span class="muted">One trait per slot. Earned traits are yours forever.</span>
          <button type="button" class="btn" onClick={() => ref.current?.close()} autofocus>
            CLOSE
          </button>
        </header>

        <div class="wardrobe-top">
          <div class="wardrobe-preview">
            <PixelSprite layers={preview} w={32} h={32} scale={5} label="Pip in the wardrobe mirror" />
            {nest && <PixelSprite layers={[{ sprite: nest, x: 0, y: 0 }]} w={nest.w} h={nest.h} scale={4} label="Nest decoration" />}
          </div>
          <fieldset class="dial-row">
            <legend>When a slot is on AUTO</legend>
            <div class="dial-options">
              {(['auto', 'surprise'] as const).map((m) => (
                <label key={m} class={`dial-option ${wardrobe.mode === m ? 'on' : ''}`}>
                  <input type="radio" name="wardrobe-mode" checked={wardrobe.mode === m} onChange={() => onChange({ ...wardrobe, mode: m })} data-testid={`mode-${m}`} />
                  <span class="label">{m === 'auto' ? 'Rarest' : 'Surprise me'}</span>
                  <span class="muted">{m === 'auto' ? 'the rarest, newest trait' : 'a different one each day'}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {ROWS.map(({ slot, label }) => {
          const options = owned.filter((t) => t.slot === slot);
          const palettes = slot === 'colour' ? state.palettes.filter((p) => loot.has(p.id)) : [];
          if (options.length === 0 && palettes.length === 0) return null;
          const current = wardrobe.picks[slot];
          return (
            <section key={slot} aria-labelledby={`w-${slot}`}>
              <h3 id={`w-${slot}`} class="label">
                {label}
              </h3>
              <div class="chips" role="radiogroup" aria-labelledby={`w-${slot}`}>
                <Chip on={current === undefined} onClick={() => pick(slot, undefined)} testid={`w-${slot}-auto`}>
                  AUTO{current === undefined && look.shown[slot] ? ` (${nameOf(look.shown[slot]!)})` : ''}
                </Chip>
                {slot !== 'voice' && (
                  <Chip on={current === null} onClick={() => pick(slot, null)} testid={`w-${slot}-none`}>
                    NONE
                  </Chip>
                )}
                {options.map((t) => (
                  <Chip key={t.id} on={current === t.id} onClick={() => pick(slot, t.id)} testid={`w-${t.id}`}>
                    {t.name}
                  </Chip>
                ))}
                {palettes.map((p) => (
                  <Chip key={p.id} on={current === `palette:${p.id}`} onClick={() => pick(slot, `palette:${p.id}`)} testid={`w-palette-${p.id}`}>
                    {paletteById.get(p.id)?.name ?? p.id}
                  </Chip>
                ))}
              </div>
            </section>
          );
        })}
        {owned.length === 0 && <p>Nothing to try on yet. Traits arrive once Pip is a fledgling; every one you earn shows up here.</p>}
        <p class="muted">{traits.length} traits in all. The Field Journal shows what each one needs.</p>
      </div>
    </dialog>
  );
}

function nameOf(id: string): string {
  if (id.startsWith('palette:')) return paletteById.get(id.slice(8))?.name ?? id;
  return traitById.get(id)?.name ?? id;
}

function Chip({ on, onClick, testid, children }: { on: boolean; onClick: () => void; testid: string; children: ComponentChildren }) {
  return (
    <button type="button" role="radio" aria-checked={on} class={`chip ${on ? 'on' : ''}`} onClick={onClick} data-testid={testid}>
      {children}
    </button>
  );
}
