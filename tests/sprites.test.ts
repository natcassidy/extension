import { describe, expect, it } from 'vitest';
import { EGG, EGG_CRACKS, FOOD_SPRITES, NEST, crackLayer, type Sprite } from '../src/sprites/sprites.ts';
import { PALETTE, SPRITE_CODES, TEXT_PAIRS, contrast } from '../src/sprites/palette.ts';

const all: [string, Sprite][] = [['egg', EGG], ['nest', NEST], ...Object.entries(FOOD_SPRITES)];

describe('sprites', () => {
  it.each(all)('%s is rectangular and uses only palette codes', (_name, s) => {
    for (const row of s.rows) {
      expect(row.length).toBe(s.w);
      for (const ch of row) expect(ch === '.' || ch in SPRITE_CODES).toBe(true);
    }
  });

  it('sizes match the art direction', () => {
    expect([EGG.w, EGG.h]).toEqual([16, 16]);
    for (const s of Object.values(FOOD_SPRITES)) expect([s.w, s.h]).toEqual([8, 8]);
  });

  it('every crack pixel lands on the shell, not outside it', () => {
    for (const group of EGG_CRACKS) {
      for (const [x, y] of group) {
        const ch = EGG.rows[y]![x]!;
        expect(['w', 'e', 's']).toContain(ch);
      }
    }
  });

  it('crack layers grow with each card', () => {
    const count = (s: Sprite) => s.rows.join('').replace(/\./g, '').length;
    let prev = -1;
    for (let lvl = 0; lvl <= EGG_CRACKS.length; lvl++) {
      const n = count(crackLayer(lvl));
      expect(n).toBeGreaterThan(prev);
      prev = n;
    }
    expect(count(crackLayer(99))).toBe(count(crackLayer(EGG_CRACKS.length)));
  });
});

describe('palette', () => {
  it('has 16 colours', () => {
    expect(Object.keys(PALETTE)).toHaveLength(16);
  });
  it.each(TEXT_PAIRS)('%s on %s reaches 4.5:1 (%s)', (fg, bg) => {
    expect(contrast(PALETTE[fg], PALETTE[bg])).toBeGreaterThanOrEqual(4.5);
  });
});
