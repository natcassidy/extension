// Stacks Pip's layers in the fixed slot order: aura, tail, base bird,
// plumage, feet, neck, face, head, held, floating. Later layers cover earlier ones.
import { SLOT_ORDER, type Slot, type Species } from '../content/constants.ts';
import { NEUTRAL, STAGE_ART, posedBody, type BirdStage, type Pose } from './bird.ts';
import { recolour, withLook, type CodeMap, type Look } from './filters.ts';
import { sprite, type Layer, type Sprite } from './sprites.ts';
import { SPECIES_ART } from './speciesArt.ts';
import { TRAIT_ART } from './traitArt.ts';

export interface ShownTrait {
  id: string;
  slot: Slot;
  look: Look;
}

export interface PipPicture {
  stage: BirdStage;
  pose?: Pose;
  /** Idle frame: 0 or 1. Frame 1 bobs the whole bird down one pixel. */
  frame?: number;
  traits?: readonly ShownTrait[];
  drizzle?: boolean;
  /** Optional palette swap for the bird itself (Shiny, Phoenix, loot palettes). */
  palette?: CodeMap;
  /** Adults only: the species' colours and feature. */
  species?: Species | null;
}

/** Species colours first, then the colour-slot palette on top. */
function combine(species: CodeMap | undefined, colour: CodeMap | undefined): CodeMap | undefined {
  if (!species && !colour) return undefined;
  const codes = 'knufbdswroygclpe';
  return Object.fromEntries([...codes].map((c) => {
    const s = species?.[c] ?? c;
    return [c, colour?.[s] ?? s];
  }));
}

export function pipLayers({ stage, pose = NEUTRAL, frame = 0, traits = [], drizzle, palette, species }: PipPicture): Layer[] {
  const look = stage === 'adult' && species ? SPECIES_ART[species] : undefined;
  const baseMap = combine(look?.palette, palette);
  const art = STAGE_ART[stage];
  const bySlot = new Map<Slot, ShownTrait>();
  for (const t of traits) bySlot.set(t.slot, t);
  const bob = frame % 2;

  const layers: Layer[] = [];
  const planted = new Set<Layer>();
  let feetLayer: Layer | null = null;
  for (const slot of SLOT_ORDER) {
    if (slot === 'base') {
      const body = posedBody(stage, pose);
      const split = art.anchors.feetY - art.bodyY;
      const upper = sprite(body.rows.slice(0, split));
      const feet = sprite(body.rows.slice(split));
      const swap = (s: Sprite) => (baseMap ? recolour(s, baseMap) : s);
      feetLayer = { sprite: swap(feet), x: 0, y: art.anchors.feetY };
      layers.push({ sprite: swap(upper), x: 0, y: art.bodyY });
      layers.push({ sprite: swap(art.wings), x: 0, y: art.wingsY });
      if (look) for (const f of look.feature()) layers.push({ ...f, sprite: palette ? recolour(f.sprite, palette) : f.sprite });
      continue;
    }
    const t = bySlot.get(slot);
    const draw = t && TRAIT_ART[t.id];
    if (!t || !draw) continue;
    const drawnLayers = withLook(draw({ stage, frame, drizzle }), t.look);
    // Things on the ground by the feet stay planted, like the feet.
    if (slot === 'feet') drawnLayers.forEach((l) => planted.add(l));
    layers.push(...drawnLayers);
  }
  // The feet stay planted and are drawn first, so on the bob frame the body
  // squats one pixel over them.
  const moved = bob ? layers.map((l) => (planted.has(l) ? l : { ...l, y: l.y + 1 })) : layers;
  return feetLayer ? [feetLayer, ...moved] : moved;
}
