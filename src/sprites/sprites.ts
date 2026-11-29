// Sprites are text maps: one character per pixel, codes from SPRITE_CODES,
// '.' for transparent. Text maps diff cleanly in git, can be palette-swapped
// by remapping codes, and stack as layers drawn in a fixed order.
import { PALETTE, SPRITE_CODES } from './palette.ts';

export interface Sprite {
  w: number;
  h: number;
  rows: readonly string[];
}

export function sprite(rows: readonly string[]): Sprite {
  return { w: rows[0]?.length ?? 0, h: rows.length, rows };
}

/** The egg, 16×16. */
export const EGG = sprite([
  '......kkkk......',
  '.....kwwwwk.....',
  '....kwwwwwwk....',
  '...kwwwewwwsk...',
  '...kwwwwwwwsk...',
  '..kwwwwwwwwwsk..',
  '..kwewwwwwewsk..',
  '..kwwwwwwwwwsk..',
  '.kwwwwwwwwwwwsk.',
  '.kwwwwwewwwwwsk.',
  '.kwewwwwwwwwssk.',
  '.kwwwwwwwwwwssk.',
  '..kwwwwwwwwssk..',
  '..ksswwwwwsssk..',
  '...kksssssskk...',
  '.....kkkkkk.....',
]);

/**
 * Crack pixels in egg coordinates, one group per card answered, drawn on top
 * of the egg (cumulative). Group 5 adds a glint of light through the shell.
 */
export const EGG_CRACKS: readonly (readonly [x: number, y: number, code: string][])[] = [
  [
    [7, 3, 'k'],
    [8, 4, 'k'],
    [7, 5, 'k'],
  ],
  [
    [8, 6, 'k'],
    [9, 7, 'k'],
    [10, 7, 'k'],
  ],
  [
    [3, 8, 'k'],
    [4, 9, 'k'],
    [5, 9, 'k'],
    [5, 10, 'k'],
  ],
  [
    [11, 8, 'k'],
    [10, 9, 'k'],
    [11, 10, 'k'],
    [10, 11, 'k'],
  ],
  [
    [6, 6, 'k'],
    [6, 7, 'k'],
    [7, 8, 'k'],
    [8, 9, 'y'],
    [8, 5, 'y'],
  ],
];

/** The nest, 24×8, drawn in front of the egg's lower half. */
export const NEST = sprite([
  'kbbk..kbk.kbbk.kbk..kbbk',
  'kbdbkkbdbkbddbkbdbkkbdbk',
  'kbbbbbbbbbbbbbbbbbbbbbbk',
  'kbdbbdbbdbbdbbdbbdbbdbbk',
  '.kbbbbbbbbbbbbbbbbbbbbk.',
  '..kbdbbdbbdbbdbbdbbdbk..',
  '...kkbbbbbbbbbbbbbbkk...',
  '.....kkkkkkkkkkkkkk.....',
]);

/** The nest, 32×8, wide enough for a grown bird to perch on (Stage 2). */
export const NEST_WIDE = sprite([
  'kbbk..kbk.kbbk..kbk.kbbk..kbk.kk',
  'kbdbkkbdbkkbdbkkbdbkkbdbkkbdbkkk',
  'kbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbk',
  'kbdbbdbbdbbdbbdbbdbbdbbdbbdbbdbk',
  '.kbbbbbbbbbbbbbbbbbbbbbbbbbbbbk.',
  '..kbdbbdbbdbbdbbdbbdbbdbbdbbdk..',
  '...kkbbbbbbbbbbbbbbbbbbbbbbkk...',
  '.....kkkkkkkkkkkkkkkkkkkkkk.....',
]);

/**
 * The egg split along a zigzag for the hatch sequence: the top flies off,
 * the bottom stays in the nest for a moment with the hatchling in it.
 */
export function eggHalves(): { top: Sprite; bottom: Sprite } {
  const cut = (x: number) => 8 + (x % 2);
  const half = (keep: (x: number, y: number) => boolean) =>
    sprite(EGG.rows.map((row, y) => row.replace(/./g, (c, x: number) => (keep(x, y) ? c : '.'))));
  const top = half((x, y) => y < cut(x));
  // Outline the jagged edge of the bottom half so it reads as broken shell.
  const bottom = sprite(
    half((x, y) => y >= cut(x)).rows.map((row, y) =>
      row.replace(/./g, (c, x: number) => (c !== '.' && y === cut(x) ? 'k' : c)),
    ),
  );
  return { top, bottom };
}

/** Food icons, 8×8, one per skill. Redrawn from the mockup in the fixed palette. */
export const FOOD_SPRITES = {
  coffee: sprite([
    '..kkkk..',
    '.kbbbbk.',
    'kbbubbbk',
    'kbbubbbk',
    'kbbbubbk',
    'kbbbubbk',
    '.kbbbbk.',
    '..kkkk..',
  ]),
  cloud: sprite([
    '........',
    '..kkk...',
    '.kwwwkk.',
    'kwwwwwwk',
    'kwwwwwsk',
    'kswwwssk',
    '.kkkkkk.',
    '........',
  ]),
  cracker: sprite([
    'kkkkkkkk',
    'kooooook',
    'koboobok',
    'kooooook',
    'kooooook',
    'koboobok',
    'kooooook',
    'kkkkkkkk',
  ]),
  pie: sprite([
    '........',
    '...kk...',
    '..koork.',
    '.korrrok',
    'korrrrok',
    'kooooook',
    'kkkkkkkk',
    '........',
  ]),
  croissant: sprite([
    '........',
    '.kk..kk.',
    'kook.ook',
    'koekooek',
    '.koooook',
    '..kkkkk.',
    '........',
    '........',
  ]),
  ink: sprite([
    '...kk...',
    '..knnk..',
    '..knnk..',
    '.knnnnk.',
    'knnlnnnk',
    'knnlnnnk',
    '.knnnnk.',
    '..kkkk..',
  ]),
} as const;

export interface Layer {
  sprite: Sprite;
  x: number;
  y: number;
}

/** Colour of a sprite code, or null for transparent / unknown. */
export function colourOf(code: string): string | null {
  const name = SPRITE_CODES[code];
  return name ? PALETTE[name] : null;
}

/**
 * Draws layers in order onto a canvas context at an integer scale.
 * Later layers cover earlier ones, which is how traits will stack.
 */
export function drawLayers(ctx: CanvasRenderingContext2D, layers: readonly Layer[], scale: number): void {
  ctx.imageSmoothingEnabled = false;
  for (const { sprite: s, x, y } of layers) {
    for (let row = 0; row < s.h; row++) {
      const line = s.rows[row]!;
      for (let col = 0; col < s.w; col++) {
        const colour = colourOf(line[col]!);
        if (!colour) continue;
        ctx.fillStyle = colour;
        ctx.fillRect((x + col) * scale, (y + row) * scale, scale, scale);
      }
    }
  }
}

/** Builds the crack overlay sprite for a crack level (0..EGG_CRACKS.length). */
export function crackLayer(level: number): Sprite {
  const grid = Array.from({ length: EGG.h }, () => Array.from({ length: EGG.w }, () => '.'));
  for (const group of EGG_CRACKS.slice(0, Math.max(0, level))) {
    for (const [x, y, code] of group) grid[y]![x] = code;
  }
  return sprite(grid.map((r) => r.join('')));
}

/** Berries, 8×8, one colour per kind of life win. */
function berry(c: string): Sprite {
  return sprite(['....fk..', '...fk...', '.kkfkk..', `k${c}w${c}${c}k..`, `k${c}${c}${c}${c}k..`, `k${c}${c}${c}${c}k..`, `.k${c}${c}k...`, '..kk....']);
}
export const BERRY_SPRITES = {
  video: berry('r'),
  code: berry('c'),
  reading: berry('u'),
} as const;
