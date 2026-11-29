// Art for each trait, drawn relative to the current stage's anchor points so
// one small sprite fits every growth stage. A trait's art is a function from
// the stage (and the animation frame) to layers in frame coordinates.
import { FRAME, STAGE_ART, beakTip, type BirdStage, type StageArt } from './bird.ts';
import { sprite, type Layer, type Sprite } from './sprites.ts';

export interface TraitArtInput {
  stage: BirdStage;
  /** Idle animation frame, 0 or 1. */
  frame: number;
  /** True for a moment after a miss (Personal Cloud drizzles). */
  drizzle?: boolean;
}

export type TraitArt = (input: TraitArtInput) => Layer[];

const at = (s: Sprite, x: number, y: number): Layer => ({ sprite: s, x, y });

// ---------- Small sprites ----------

const STEAM = [sprite(['w.', '.w', 'w.', '.w']), sprite(['.w', 'w.', '.w', 'w.'])];

const CUP = sprite([
  'kkkkk..',
  'kbbbkkk',
  'kwwwk.k',
  'kwwwkkk',
  '.kkk...',
]);

const CLOUD = sprite([
  '...kkk.....',
  '..kwwwkkk..',
  '.kwwwwwwwk.',
  'kwwwwwwwwsk',
  '.kkkkkkkkk.',
]);
const RAIN = [sprite(['.n...n...', '....n...n', '.n.......']), sprite(['....n...n', '.n...n...', '....n....'])];

const TIDY_TAIL = sprite([
  '..kkkk',
  '.kooo.',
  'kkkkkk',
  'kyyyy.',
  'kkkkkk',
  '.kooo.',
  '..kkkk',
]);

const LENS = sprite(['.kkkk.', 'k....k', 'k....k', '.kkkk.']);
const MONOCLE = sprite(['.oooo.', 'o....o', 'o....o', '.oooo.']);



const BERET = sprite([
  '.....k.....',
  '...kkrkkk..',
  '..krrrrrrk.',
  '.krrrrrrrrk',
  '.kkkkkkkkk.',
]);

/** A band of cloud puffs w pixels wide, flat-ish underneath. */
function cumulus(w: number): Sprite {
  const n = Math.max(2, Math.round((w - 1) / 4));
  const width = n * 4 + 1;
  const top = Array.from({ length: width }, (_, i) => (i % 4 === 0 ? '.' : i % 4 === 2 ? 'k' : '.')).join('');
  const crown = Array.from({ length: width }, (_, i) => (i % 4 === 0 ? '.' : i % 4 === 2 ? 'w' : 'k')).join('');
  const puffs = Array.from({ length: width }, (_, i) => (i % 4 === 0 ? 'k' : 'w')).join('');
  const body = 'k' + 'w'.repeat(width - 2) + 'k';
  const shade = 'k' + 's'.repeat(width - 2) + 'k';
  const bottom = '.' + 'k'.repeat(width - 2) + '.';
  return sprite([top, crown, puffs, body, shade, bottom]);
}

/** Leftmost and rightmost body pixels on a frame row. */
function bodyEdges(art: StageArt, y: number): [number, number] {
  const row = art.body.rows[y - art.bodyY] ?? '';
  const xs = [...row].flatMap((c, x) => (c === '.' ? [] : [x]));
  return [xs[0] ?? 0, xs.at(-1) ?? FRAME - 1];
}

/** Paints a pattern onto the stage's wing pixels only, so it follows the wing shape. */
function onWings(art: StageArt, paint: (x: number, y: number) => string | null): Layer {
  const rows = art.wings.rows.map((row, ry) =>
    row.replace(/./g, (c, x: number) => (c === '.' ? '.' : (paint(x, art.wingsY + ry) ?? '.'))),
  );
  return at(sprite(rows), 0, art.wingsY);
}

const centre = (art: StageArt) => Math.round((art.anchors.eyeL[0] + art.anchors.eyeR[0] + 2) / 2);

// ---------- The catalogue's art ----------

export const TRAIT_ART: Record<string, TraitArt> = {
  caffeinated: ({ stage, frame }) => {
    const [cx, cy] = STAGE_ART[stage].anchors.crest;
    return [at(STEAM[frame % 2]!, cx + 2, cy - 4), at(STEAM[(frame + 1) % 2]!, cx - 3, cy - 3)];
  },

  'espresso-shot': ({ stage }) => {
    const [hx, hy] = STAGE_ART[stage].anchors.hand;
    return [at(CUP, hx - 2, hy - 1)];
  },

  fluffy: ({ stage }) => {
    // The lower body puffs out into a little cumulus.
    const art = STAGE_ART[stage];
    const y = art.anchors.feetY - 6;
    const [left, right] = bodyEdges(art, y + 1);
    const s = cumulus(right - left + 3);
    return [at(s, left - 1, y)];
  },

  'personal-cloud': ({ stage, frame, drizzle }) => {
    const art = STAGE_ART[stage];
    const x = centre(art) - Math.floor(CLOUD.w / 2);
    const y = art.anchors.skyY - CLOUD.h;
    const layers = [at(CLOUD, x, y)];
    if (drizzle) layers.push(at(RAIN[frame % 2]!, x + 1, y + CLOUD.h));
    return layers;
  },

  tidy: ({ stage }) => {
    const [tx, ty] = STAGE_ART[stage].anchors.tail;
    return [at(TIDY_TAIL, tx - TIDY_TAIL.w + 2, ty - 3)];
  },

  spectacles: ({ stage }) => {
    const { eyeL, eyeR } = STAGE_ART[stage].anchors;
    const from = eyeL[0] + 4;
    const layers = [at(LENS, eyeL[0] - 2, eyeL[1] - 1), at(LENS, eyeR[0] - 2, eyeR[1] - 1)];
    const gap = eyeR[0] - 2 - from;
    if (gap > 0) layers.push(at(sprite(['k'.repeat(gap)]), from, eyeL[1]));
    return layers;
  },

  dotted: ({ stage }) => [onWings(STAGE_ART[stage], (x, y) => ((x + y) % 3 === 0 ? 'w' : null))],

  'geometric-plumage': ({ stage }) => [
    onWings(STAGE_ART[stage], (x, y) => (y % 3 === 0 || (y % 3 === 1 && x % 2 === 0) ? 'u' : null)),
  ],

  bonjour: () => [], // a voice: changes what Pip says, not how it looks

  beret: ({ stage }) => {
    const art = STAGE_ART[stage];
    return [at(BERET, centre(art) - Math.floor(BERET.w / 2) - 1, art.anchors.headY - BERET.h + 2)];
  },

  inky: ({ stage }) => beakTip(stage).map(([x, y]) => at(sprite(['n']), x, y)),

  monocle: ({ stage }) => {
    const [ex, ey] = STAGE_ART[stage].anchors.eyeR;
    return [at(MONOCLE, ex - 2, ey - 1), at(sprite(['d.', 'd.', '.d', '.d']), ex + 3, ey + 3)];
  },
};
