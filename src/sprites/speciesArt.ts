// Adult species: each is the songbird body with its own palette and one
// feature layer, so every trait's anchors still fit. Drawn with the base
// bird, before any trait.
import type { Species } from '../content/constants.ts';
import { FRAME, STAGE_ART } from './bird.ts';
import type { CodeMap } from './filters.ts';
import { sprite, type Layer } from './sprites.ts';

export interface SpeciesLook {
  /** Remaps the songbird's colours (y body, w belly, o wings/beak/feet, e cheeks). */
  palette: CodeMap;
  /** Extra pixels drawn over the body: crest, tufts, beak, tail. */
  feature: () => Layer[];
}

const art = STAGE_ART.adult;
const a = art.anchors;
const cx = Math.round((a.eyeL[0] + a.eyeR[0] + 2) / 2);
const at = (rows: string[], x: number, y: number): Layer => ({ sprite: sprite(rows), x: Math.max(0, Math.min(FRAME - rows[0]!.length, x)), y });

export const SPECIES_ART: Record<Species, SpeciesLook> = {
  // Sky blue with navy wings and a forked tail.
  swift: { palette: { y: 'c', o: 'n', e: 'w' }, feature: () => [at(['kk...', '.kk..', '..kkk', '.kk..', 'kk...'], a.tail[0] - 4, a.tail[1] - 2)] },
  // Silver-grey, with a long beak and a black head plume.
  heron: {
    palette: { y: 's', o: 'o', e: 's' },
    feature: () => [at(['oo', 'oo', 'oo'], a.beak[0], a.beak[1] + 2), at(['k...', '.kkk'], a.crest[0] - 4, a.crest[1] + 1)],
  },
  // Slate with a pale belly and a shiny glint on the crest.
  crow: { palette: { y: 'd', w: 's', o: 'n', e: 'l' }, feature: () => [at(['y'], a.crest[0], a.crest[1] + 1)] },
  // Black-and-white with a red cap.
  woodpecker: {
    palette: { y: 'd', w: 'w', e: 'w' },
    feature: () => [at(['.rrrrr.', 'rrrrrrr'], cx - 4, a.headY)],
  },
  // Green with a yellow belly, red wings and red crest feathers.
  parrot: { palette: { y: 'g', w: 'y', o: 'r', e: 'p' }, feature: () => [at(['r.r', '.r.'], a.crest[0] - 1, a.crest[1] - 2)] },
  // Brown with a peach face, ear tufts and pale rings round the eyes.
  owl: {
    palette: { y: 'b', w: 'e', e: 'w' },
    feature: () => [
      at(['k.', 'bk'], a.eyeL[0] - 2, a.headY - 1),
      at(['.k', 'kb'], a.eyeR[0] + 2, a.headY - 1),
      at(['ww..ww'], a.eyeL[0] - 2, a.eyeL[1] + 2),
      at(['ww..ww'], a.eyeR[0] - 2, a.eyeR[1] + 2),
    ],
  },
  // Sky blue on top, orange belly, navy wings, a white throat.
  kingfisher: { palette: { y: 'c', w: 'o', o: 'n', e: 'w' }, feature: () => [at(['ww'], a.beak[0], a.beak[1] + 3)] },
};
