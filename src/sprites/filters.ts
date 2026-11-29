// Palette swaps and the dusty/faded looks. Sprites are text maps whose
// characters are palette indices, so every effect here is a character remap
// (plus a fixed dither pattern for dust). No shaders, no new art.
import { PALETTE, SPRITE_CODES, luminance } from './palette.ts';
import { sprite, type Layer, type Sprite } from './sprites.ts';

export type CodeMap = Readonly<Record<string, string>>;

/** Remaps sprite codes, e.g. { y: 'p' } turns yellow pixels pink. */
export function recolour(s: Sprite, map: CodeMap): Sprite {
  return sprite(s.rows.map((r) => r.replace(/./g, (c) => map[c] ?? c)));
}

/** Faded: every colour drops to the grey ramp by lightness; black outlines stay. */
export const FADED_MAP: CodeMap = Object.fromEntries(
  Object.entries(SPRITE_CODES).map(([code, name]) => {
    const l = luminance(PALETTE[name]);
    const grey = l < 0.03 ? 'k' : l < 0.25 ? 'd' : l < 0.6 ? 's' : 'w';
    return [code, grey];
  }),
);

/** Dusty: colours lose a step of saturation... */
export const DUSTY_MAP: CodeMap = { y: 'e', o: 'b', r: 'u', c: 'l', g: 'f', p: 'l', e: 's' };
/** ...and a sprinkle of dust settles on every 5th pixel in a fixed pattern. */
const DUST = 'd';
const isDustPixel = (x: number, y: number) => (x * 2 + y * 3) % 5 === 0;

export function faded(s: Sprite): Sprite {
  return recolour(s, FADED_MAP);
}

/** x0, y0 are the sprite's position in the frame, so the dust pattern stays put when traits move. */
export function dusty(s: Sprite, x0 = 0, y0 = 0): Sprite {
  return sprite(
    s.rows.map((row, y) =>
      row.replace(/./g, (c, x: number) => {
        if (c === '.' || c === 'k') return c;
        if (isDustPixel(x0 + x, y0 + y)) return DUST;
        return DUSTY_MAP[c] ?? c;
      }),
    ),
  );
}

export type Look = 'fresh' | 'dusty' | 'faded';

export function withLook(layers: readonly Layer[], look: Look): Layer[] {
  if (look === 'fresh') return [...layers];
  return layers.map((l) => ({ ...l, sprite: look === 'faded' ? faded(l.sprite) : dusty(l.sprite, l.x, l.y) }));
}
