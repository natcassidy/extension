// What Pip looks like right now: the traits shown per slot (after the
// wardrobe), the species, the colour palette and the nest decoration.
// Only traits whose reveal has been shown appear, so a reveal is never spoiled.
import type { Slot, Species, Voice } from '../content/constants.ts';
import { paletteById, traitById, traits } from '../content/data.ts';
import type { PipEvent } from '../engine/events.ts';
import { dayKey } from '../engine/habits.ts';
import { activeVoice } from '../engine/lines.ts';
import { chooseShown, traitLook, type PipState, type Reveal, type Wardrobe } from '../engine/pip.ts';
import type { ShownTrait } from '../sprites/compose.ts';
import type { CodeMap } from '../sprites/filters.ts';
import { COLOUR_MAPS } from '../sprites/traitArt.ts';

export interface PipLook {
  traits: ShownTrait[];
  species: Species | null;
  palette: CodeMap | undefined;
  /** Nest decoration id, if one is shown. */
  nest: string | null;
  voice: Voice;
  shown: Partial<Record<Slot, string>>;
}

export function colourMap(id: string | undefined): CodeMap | undefined {
  if (!id) return undefined;
  if (id.startsWith('palette:')) return paletteById.get(id.slice(8))?.map;
  return COLOUR_MAPS[id];
}

export function pipLook(state: PipState, events: readonly PipEvent[], wardrobe: Wardrobe, now: number, revealing: Reveal | null = null): PipLook {
  const seenTraits = new Set<string>();
  const seenLoot = new Set<string>();
  let moultsSeen = 0;
  for (const e of events) {
    if (e.type === 'trait_unlocked') seenTraits.add(e.traitId);
    else if (e.type === 'loot_found') seenLoot.add(e.lootId);
    else if (e.type === 'species_revealed') moultsSeen += 1;
  }
  if (revealing?.kind === 'trait') seenTraits.add(revealing.traitId);
  if (revealing?.kind === 'loot') seenLoot.add(revealing.lootId);
  if (revealing?.kind === 'species') moultsSeen = Math.max(moultsSeen, revealing.index + 1);

  const shown = chooseShown(
    state.earned.filter((e) => seenTraits.has(e.id)),
    traits,
    { wardrobe, day: dayKey(now), palettes: state.palettes.map((p) => p.id).filter((id) => seenLoot.has(id)) },
  );
  const list: ShownTrait[] = [];
  for (const [slot, id] of Object.entries(shown) as [Slot, string][]) {
    if (slot === 'colour' || slot === 'nest' || slot === 'voice') continue;
    const t = traitById.get(id);
    if (t) list.push({ id, slot, look: traitLook(t, state) });
  }
  const species = moultsSeen > 0 ? (state.moults[Math.min(moultsSeen, state.moults.length) - 1]?.species ?? null) : null;
  return {
    traits: list,
    species,
    palette: colourMap(shown.colour),
    nest: shown.nest ?? null,
    voice: activeVoice(shown, traitById),
    shown,
  };
}
