import { describe, expect, it } from 'vitest';
import { EGG, EGG_CRACKS, FOOD_SPRITES, NEST, crackLayer, sprite, type Sprite } from '../src/sprites/sprites.ts';
import { NIGHT_TEXT_PAIRS, PALETTE, SPRITE_CODES, TEXT_PAIRS, contrast } from '../src/sprites/palette.ts';
import { ENVELOPE, FEATHER, GIFT, raidSprite } from '../src/sprites/raidArt.ts';
import raidsJson from '../content/raids.json';
import { NEUTRAL, STAGE_ART, posedBody, FRAME, type BirdStage } from '../src/sprites/bird.ts';
import { pipLayers } from '../src/sprites/compose.ts';
import { FADED_MAP, dusty, faded, recolour } from '../src/sprites/filters.ts';
import { COLOUR_MAPS, TRAIT_ART } from '../src/sprites/traitArt.ts';
import { NEST_ART } from '../src/sprites/nestArt.ts';
import { SPECIES_ART } from '../src/sprites/speciesArt.ts';
import { SPECIES } from '../src/content/constants.ts';
import traitsJson from '../content/traits.json';
import type { Trait } from '../src/content/schema.ts';

const all: [string, Sprite][] = [
  ['egg', EGG],
  ['nest', NEST],
  ...Object.entries(FOOD_SPRITES),
  ['envelope', ENVELOPE],
  ['gift', GIFT],
  ['feather', FEATHER],
  ...raidsJson.raids.flatMap((r): [string, Sprite][] => [
    [r.id, raidSprite(r as Parameters<typeof raidSprite>[0])],
    [`${r.id} beaten`, raidSprite(r as Parameters<typeof raidSprite>[0], true)],
  ]),
];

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
  it.each(NIGHT_TEXT_PAIRS)('night: %s on %s reaches 4.5:1 (%s)', (fg, bg) => {
    expect(contrast(PALETTE[fg], PALETTE[bg])).toBeGreaterThanOrEqual(4.5);
  });
  it('raid monsters are 16×16', () => {
    for (const r of raidsJson.raids) expect([raidSprite(r as Parameters<typeof raidSprite>[0]).w, raidSprite(r as Parameters<typeof raidSprite>[0]).h]).toEqual([16, 16]);
  });
  it.each(TEXT_PAIRS)('%s on %s reaches 4.5:1 (%s)', (fg, bg) => {
    expect(contrast(PALETTE[fg], PALETTE[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

// ---------- Stage 2: the bird, its traits and its looks ----------

const traits = traitsJson.traits as Trait[];
const birdStages: BirdStage[] = ['hatchling', 'fledgling', 'songbird', 'adult'];
const drawn = traits.filter((t) => !['voice', 'nest', 'colour'].includes(t.slot));
const pixels = (s: Sprite) => s.rows.join('').replace(/\./g, '').length;

describe('bird', () => {
  it.each(birdStages)('%s fits the 32×32 frame, uses palette codes, and its anchors land on the bird', (stage) => {
    const art = STAGE_ART[stage];
    for (const s of [art.body, art.wings]) {
      expect(s.w).toBe(FRAME);
      for (const row of s.rows) for (const ch of row) expect(ch === '.' || ch in SPRITE_CODES).toBe(true);
    }
    expect(art.bodyY + art.body.h).toBeLessThanOrEqual(FRAME);
    const at = (x: number, y: number) => art.body.rows[y - art.bodyY]?.[x];
    const { eyeL, eyeR, beak } = art.anchors;
    for (const [x, y] of [eyeL, eyeR]) {
      expect(at(x, y)).toBe('k');
      expect(at(x + 1, y)).toBe('w'); // the glint
    }
    expect(at(beak[0], beak[1])).toBe('o');
    // Every wing pixel sits on the body, not in the air.
    art.wings.rows.forEach((row, ry) =>
      [...row].forEach((c, x) => c !== '.' && expect(at(x, art.wingsY + ry)).not.toBe('.')),
    );
  });

  it('stages grow: each is bigger than the last', () => {
    const sizes = birdStages.slice(0, 3).map((s) => pixels(STAGE_ART[s].body));
    expect(sizes[1]).toBeGreaterThan(sizes[0]!);
    expect(sizes[2]).toBeGreaterThan(sizes[1]!);
  });

  it('poses change only the face', () => {
    for (const stage of birdStages) {
      const open = posedBody(stage, NEUTRAL);
      for (const pose of [
        { eyes: 'closed', beakOpen: false },
        { eyes: 'happy', beakOpen: true },
      ] as const) {
        const other = posedBody(stage, pose);
        expect(other.rows).not.toEqual(open.rows);
        let changed = 0;
        open.rows.forEach((r, y) => [...r].forEach((c, x) => c !== other.rows[y]![x] && changed++));
        expect(changed).toBeLessThanOrEqual(16);
      }
    }
  });
});

describe('trait art', () => {
  it('every trait in the catalogue has art', () => {
    for (const t of traits) {
      if (t.slot === 'nest') expect(NEST_ART[t.id], t.id).toBeDefined();
      else if (t.slot === 'colour') expect(COLOUR_MAPS[t.id], t.id).toBeDefined();
      else if (t.slot !== 'voice') expect(TRAIT_ART[t.id], t.id).toBeTypeOf('function');
    }
  });

  it('nest decorations fit beside the nest and use palette codes', () => {
    for (const [id, s] of Object.entries(NEST_ART)) {
      expect(s.w, id).toBeLessThanOrEqual(12);
      expect(s.h, id).toBeLessThanOrEqual(12);
      for (const row of s.rows) {
        expect(row.length, id).toBe(s.w);
        for (const ch of row) expect(ch === '.' || ch in SPRITE_CODES, id).toBe(true);
      }
    }
  });

  it('colour palettes and species only map to palette codes', () => {
    const maps = [...Object.values(COLOUR_MAPS), ...SPECIES.map((s) => SPECIES_ART[s].palette)];
    for (const m of maps) for (const [a, b] of Object.entries(m)) expect(a in SPRITE_CODES && b in SPRITE_CODES).toBe(true);
  });

  it.each(SPECIES)('the %s stays inside the frame, with every trait on top', (species) => {
    for (const t of drawn) {
      const layers = pipLayers({ stage: 'adult', species, palette: COLOUR_MAPS.shiny, traits: [{ id: t.id, slot: t.slot, look: 'fresh' }] });
      for (const { sprite: s, x, y } of layers) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x + s.w, `${t.id} on ${species}`).toBeLessThanOrEqual(FRAME);
        expect(y + s.h, `${t.id} on ${species}`).toBeLessThanOrEqual(FRAME + 1); // +1: the bob frame
        for (const row of s.rows) for (const ch of row) expect(ch === '.' || ch in SPRITE_CODES).toBe(true);
      }
    }
  });

  it.each(birdStages)('every trait stays inside the frame on a %s, in every look and frame', (stage) => {
    for (const t of drawn) {
      for (const look of ['fresh', 'dusty', 'faded'] as const) {
        for (const frame of [0, 1]) {
          const layers = pipLayers({ stage, frame, drizzle: true, traits: [{ id: t.id, slot: t.slot, look }] });
          for (const { sprite: s, x, y } of layers) {
            s.rows.forEach((row, ry) =>
              [...row].forEach((c, rx) => {
                if (c === '.') return;
                expect(c in SPRITE_CODES, `${t.id} uses unknown code ${c}`).toBe(true);
                expect(x + rx, `${t.id} x on ${stage}`).toBeGreaterThanOrEqual(0);
                expect(x + rx, `${t.id} x on ${stage}`).toBeLessThan(FRAME);
                expect(y + ry, `${t.id} y on ${stage}`).toBeGreaterThanOrEqual(0);
                expect(y + ry, `${t.id} y on ${stage}`).toBeLessThan(FRAME);
              }),
            );
          }
        }
      }
    }
  });

  it('traits with art add pixels to the picture; voices add none', () => {
    for (const t of traits) {
      const layers = TRAIT_ART[t.id]?.({ stage: 'songbird', frame: 0 }) ?? [];
      const n = layers.reduce((sum, l) => sum + pixels(l.sprite), 0);
      if (['voice', 'nest', 'colour'].includes(t.slot)) expect(n, t.id).toBe(0);
      else expect(n, t.id).toBeGreaterThan(0);
    }
  });

  it('layers are drawn in slot order, one trait per slot', () => {
    const layers = pipLayers({
      stage: 'songbird',
      traits: [
        { id: 'personal-cloud', slot: 'floating', look: 'fresh' },
        { id: 'caffeinated', slot: 'aura', look: 'fresh' },
      ],
    });
    // feet first, then aura (2 steam wisps), then the body; floating comes last.
    expect(layers[3]!.y).toBe(STAGE_ART.songbird.bodyY);
    expect(layers[3]!.sprite.rows).toEqual(posedBody('songbird', NEUTRAL).rows.slice(0, layers[3]!.sprite.h));
    expect(layers.at(-1)!.sprite.rows[0]).toContain('kkk');
  });
});

describe('looks and palette swaps', () => {
  const sample = sprite(['kyop', 'wcrg']);

  it('faded maps every colour to the grey ramp and keeps outlines', () => {
    for (const [code, grey] of Object.entries(FADED_MAP)) {
      expect(['k', 'd', 's', 'w']).toContain(grey);
      if (code === 'k') expect(grey).toBe('k');
    }
    expect(faded(sample).rows.join('')).toMatch(/^[kdsw]+$/);
  });

  it('dusty dulls colours and sprinkles a stable dust pattern', () => {
    const d = dusty(sample, 0, 0);
    expect(d.rows[0]![0]).toBe('k');
    expect(d.rows.join('')).not.toContain('y');
    expect(dusty(sample, 0, 0)).toEqual(d);
  });

  it('recolour swaps by code, not by nearest colour', () => {
    expect(recolour(sample, { y: 'p', p: 'y' }).rows[0]).toBe('kpoy');
  });
});
