// Renders a contact sheet of Pip: every stage in every pose, with each trait,
// and with the dusty and faded looks, so art can be checked by eye.
// Usage: node --experimental-strip-types scripts/preview-sprites.ts [out.png]
import { writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Trait } from '../src/content/schema.ts';
import { FRAME, type BirdStage, type Pose } from '../src/sprites/bird.ts';
import { pipLayers, type ShownTrait } from '../src/sprites/compose.ts';
import type { Look } from '../src/sprites/filters.ts';
import { PALETTE } from '../src/sprites/palette.ts';
import { colourOf, type Layer } from '../src/sprites/sprites.ts';
import { encodePng } from './png.ts';
import { SPECIES } from '../src/content/constants.ts';
import { COLOUR_MAPS } from '../src/sprites/traitArt.ts';
import { NEST_ART } from '../src/sprites/nestArt.ts';

const traits = (JSON.parse(readFileSync(join(import.meta.dirname, '..', 'content', 'traits.json'), 'utf8')) as {
  traits: Trait[];
}).traits;
const out = process.argv[2] ?? 'pip-preview.png';
const SCALE = Number(process.env.SCALE ?? 4);
const GAP = 2;
const stages = (process.env.STAGES?.split(',') ?? ['hatchling', 'fledgling', 'songbird', 'adult']) as BirdStage[];

type Cell = Layer[];
const poses: [string, Pose, number][] = [
  ['open', { eyes: 'open', beakOpen: false }, 0],
  ['bob', { eyes: 'open', beakOpen: false }, 1],
  ['blink', { eyes: 'closed', beakOpen: false }, 0],
  ['happy', { eyes: 'happy', beakOpen: false }, 0],
  ['eat', { eyes: 'happy', beakOpen: true }, 0],
];
const shown = (ids: string[], look: Look = 'fresh'): ShownTrait[] =>
  ids.map((id) => ({ id, slot: traits.find((t) => t.id === id)!.slot, look }));
const combo = ['caffeinated', 'espresso-shot', 'fluffy', 'personal-cloud', 'tidy', 'spectacles', 'geometric-plumage', 'beret'];

const rows: Cell[][] = stages.map((stage) => [
  ...poses.map(([, pose, frame]) => pipLayers({ stage, pose, frame })),
  ...traits.filter((t) => !['voice', 'nest', 'colour'].includes(t.slot)).map((t) => pipLayers({ stage, traits: shown([t.id]) })),
  ...SPECIES.map((sp) => pipLayers({ stage, species: sp })),
  ...Object.values(COLOUR_MAPS).map((m) => pipLayers({ stage, palette: m })),
  pipLayers({ stage, traits: shown(['personal-cloud']), drizzle: true }),
  pipLayers({ stage, traits: shown(combo) }),
  pipLayers({ stage, traits: shown(combo, 'dusty') }),
  pipLayers({ stage, traits: shown(combo, 'faded') }),
  pipLayers({ stage, traits: shown(['dotted', 'monocle', 'inky']) }),
]);

rows.push(Object.values(NEST_ART).map((n) => [{ sprite: n, x: 2, y: 32 - n.h }]));
const only = process.env.CELLS?.split(',').map(Number);
if (only) rows.forEach((r, i) => (rows[i] = only.map((c) => r[c]!).filter(Boolean)));
const cols = Math.max(...rows.map((r) => r.length));
const cw = FRAME + GAP;
const W = cols * cw * SCALE;
const H = rows.length * cw * SCALE;
const grid: (string | null)[][] = Array.from({ length: rows.length * cw }, () => Array(cols * cw).fill(null));
rows.forEach((row, ri) =>
  row.forEach((cell, ci) => {
    for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) grid[ri * cw + y]![ci * cw + x] = PALETTE.sky;
    for (const { sprite: s, x, y } of cell) {
      s.rows.forEach((line, sy) =>
        [...line].forEach((ch, sx) => {
          const c = colourOf(ch);
          const X = x + sx;
          const Y = y + sy;
          if (c && X >= 0 && Y >= 0 && X < FRAME && Y < FRAME) grid[ri * cw + Y]![ci * cw + X] = c;
        }),
      );
    }
  }),
);
writeFileSync(out, encodePng(W, H, (x, y) => grid[Math.floor(y / SCALE)]![Math.floor(x / SCALE)] ?? PALETTE.navy));
console.log(`wrote ${out} (${cols}×${rows.length} cells)`);
