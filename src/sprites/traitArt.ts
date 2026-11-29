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
const S = sprite;
const ART_SPRITES = {
  hardHat: S(['..kkkkk..', '.kyyyyyk.', 'kyyyyyyyk', 'kkkkkkkkk']),
  orbHat: S(['...kkk...', '..kcwck..', '..kkkkk..', '.kyyyyyk.', 'kyyyyyyyk', 'kkkkkkkkk']),
  quill: S(['....w', '...ww', '..ww.', '.wd..', 'd....']),
  wildCrest: S(['k.k.k', 'ykyky', '.yyy.']),
  deerstalker: S(['...kkkkk...', '..kbdbdbk..', '.kbdbdbdbk.', 'kkkkkkkkkkk']),
  wig: S(['...kkkkk...', '..kwwwwwk..', '.kwswswswk.', 'kwsk...kswk', 'kwk.....kwk', '.k.......k.']),
  comboCrest: S(['..r..', '.ror.', '.kok.', '.kyk.']),
  goldPlume: S(['..o', '.oy', 'oyo', 'yo.', 'o..']),
  crown: S(['o.o.o', 'ooooo', 'oyryo', 'ooooo']),
  mortarboard: S(['kkkkkkkkk', '.kkkkkkk.', '..kdddko.', '.......o.']),
  partyHat: S(['..y..', '..r..', '.ryr.', '.yry.', 'ryryr']),
  blossom: S(['.p.', 'pyp', '.p.']),
  pumpkin: S(['...f...', '.kkfkk.', 'koooook', 'koyooyk', '.kkkkk.']),
  apron: S(['k...k', 'kwwwk', 'kwwwk', 'kwbwk', '.kkk.']),
  badge: S(['.oo.', 'oyyo', '.oo.', '.r.r']),
  gown: S(['uu...uu', '.uu.uu.', '..uwu..']),
  tie: S(['krk', '.r.', 'rrr', 'rrr', '.r.']),
  anvil: S(['kkkkkk', '.kddk.', '..kk..', '.kkkk.']),
  keyboard: S(['kkkkkk', 'kwkwkk', 'kkkkkk']),
  worm: S(['..pk', '.pp.', 'pp..']),
  books: S(['rrrrr', 'kkkkk', 'ccccc', 'kkkkk', 'ggggg']),
  footprints: S(['b.b....', '.......', '...b.b.']),
  spiral: S(['.ooo.', 'o...o', 'o.o.o', 'o.oo.', '.o...']),
  rainbowTail: S(['..rrrr', '.oooo.', 'yyyyyy', 'gggg..', '.cccc.', '..llll']),
  sunrise: S(['...ooooo...', '..oyyyyyo..', '.oy.....yo.', 'oy.......yo']),
  geoHalo: S(['..l.l.l..', '.l.l.l.l.', 'l.......l']),
  speed: S(['ssss..', '......', '.sssss', '......', 'ssss..']),
  table: S(['kkk', 'wkw', 'kkk']),
  castle: S(['k.k.k', 'kwkwk', 'kwwwk', 'kwkwk', 'kkkkk']),
  infinity: S(['.oo.oo.', 'o..o..o', '.oo.oo.']),
  book: [S(['bbbbbbb', 'bwwkwwb', 'bwwkwwb', 'bbbbbbb']), S(['bbbbbbb', 'bwwkswb', 'bwwkswb', 'bbbbbbb'])],
  bubble: [S(['.kkkkk.', 'kwkwkwk', 'kwwwwwk', '.kkkkk.', '..k....']), S(['.kkkkk.', 'kwccwwk', 'kwwccwk', '.kkkkk.', '..k....'])],
  orb: S(['.ccc.', 'cwccc', 'ccccl', '.cll.']),
  star: S(['..y..', '.yyy.', 'yyyyy', '.y.y.']),
  leaf: S(['..o', '.oo', 'oo.', 'b..']),
  clipboard: S(['.kk.', 'bwwb', 'bkwb', 'bwwb', 'bbbb']),
  clapper: S(['kwkwk', 'kkkkk', 'kwwwk', 'kkkkk']),
  calculator: S(['kkkk', 'kcck', 'kkkk', 'kwkw', 'kkkk']),
  suitcase: S(['.kkk.', 'kbbbk', 'kbobk', 'kkkkk']),
  pancakes: S(['.yy.', 'oooo', 'eeee', 'oooo', 'kkkk']),
  abacus: S(['bbbbb', 'brkck', 'bkckr', 'bbbbb']),
  brush: S(['...ww', '..ww.', '.b...', 'b....']),
  pencil: S(['....r', '...r.', '..r..', '.y...', 'k....']),
  boomMic: S(['kk', 'dd', '.b', '.b', '.b', '.b']),
  storybook: S(['rrrrrr', 'rwwkwr', 'rwwkwr', 'rrrrrr']),
  sandwich: S(['.eeee.', 'gggggg', 'rrrrrr', '.eeee.']),
  backpack: S(['.kk.', 'kffk', 'kfgk', 'kkkk']),
  net: S(['..kkk', '.k..k', '.k..k', '..kkk', '.b...', 'b....']),
  trophy: S(['oyooo', '.ooo.', '..o..', '.kkk.']),
  moonCookie: S(['.ee.', 'eb..', 'e...', '.ee.']),
  cake: S(['..o..', '..w..', 'ppppp', 'wwwww', 'ppppp']),
  sparkle: S(['.w.', 'wyw', '.w.']),
  tuft: S(['k.', 'bk']),
  shades: S(['kkkk', 'kddk', '.kk.']),
};
const A = ART_SPRITES;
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

const clampX = (x: number, w: number) => Math.max(0, Math.min(FRAME - w, x));
const clampY = (y: number, h: number) => Math.max(0, Math.min(FRAME - h, y));
/** A sprite placed so it never leaves the frame. */
const safe = (s: Sprite, x: number, y: number): Layer => at(s, clampX(x, s.w), clampY(y, s.h));

/** Something worn on the head, centred, its bottom row `sink` rows into the head. */
function onHead(stage: BirdStage, s: Sprite, sink = 2, dx = 0): Layer {
  const art = STAGE_ART[stage];
  return safe(s, centre(art) - Math.floor(s.w / 2) - 1 + dx, art.anchors.headY - s.h + sink);
}

/** Something held at the right wing tip. */
function inHand(stage: BirdStage, s: Sprite, dy = -1): Layer {
  const [hx, hy] = STAGE_ART[stage].anchors.hand;
  return safe(s, hx - 1, hy + dy);
}

/** Something floating above the head (or beside it when there's no room). */
function overhead(stage: BirdStage, s: Sprite, dx = 0): Layer {
  const art = STAGE_ART[stage];
  return safe(s, centre(art) - Math.floor(s.w / 2) + dx, art.anchors.skyY - s.h);
}

/** Something on the chest, centred just under the neck line. */
function onChest(stage: BirdStage, s: Sprite, dy = -1): Layer {
  const art = STAGE_ART[stage];
  return safe(s, centre(art) - Math.floor(s.w / 2) - 1, art.anchors.chestY + dy);
}

/** Something on the ground beside the feet, left or right of the body. */
function byFeet(stage: BirdStage, s: Sprite, side: 'left' | 'right'): Layer {
  const art = STAGE_ART[stage];
  const [l, r] = bodyEdges(art, art.anchors.feetY - 1);
  return safe(s, side === 'left' ? l - s.w : r + 2, FRAME - s.h);
}

/** A band across the body on row y, inside the outline, coloured by x. */
function band(stage: BirdStage, y: number, paint: (x: number) => string): Layer {
  const art = STAGE_ART[stage];
  const [l, r] = bodyEdges(art, y);
  const row = Array.from({ length: r - l - 1 }, (_, i) => paint(l + 1 + i)).join('');
  return at(sprite([row]), l + 1, y);
}

/** A glow one pixel outside the bird's outline, every other pixel, coloured by position. */
function glow(stage: BirdStage, paint: (x: number, y: number) => string | null): Layer {
  const art = STAGE_ART[stage];
  const solid = (x: number, y: number) => {
    const row = art.body.rows[y - art.bodyY];
    return !!row && x >= 0 && x < FRAME && row[x] !== '.';
  };
  const rows: string[] = [];
  for (let y = 0; y < FRAME; y++) {
    let row = '';
    for (let x = 0; x < FRAME; x++) {
      const near = !solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1));
      row += near && (x + y) % 2 === 0 && y < art.anchors.feetY ? (paint(x, y) ?? '.') : '.';
    }
    rows.push(row);
  }
  return at(sprite(rows), 0, 0);
}

/** Pixels at fixed offsets from a point. */
const dots = (x: number, y: number, pts: [number, number, string][]): Layer[] =>
  pts.map(([dx, dy, c]) => at(sprite([c]), clampX(x + dx, 1), clampY(y + dy, 1)));

const RAINBOW = ['r', 'o', 'y', 'g', 'c', 'l'];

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

  // ---------- Skill tiers 3 and 4 ----------
  barista: ({ stage }) => [onChest(stage, A.apron)],
  compiler: ({ stage }) => [byFeet(stage, A.anvil, 'right')],
  'sky-architect': ({ stage }) => [onHead(stage, A.hardHat)],
  'well-architected': ({ stage, frame }) => [overhead(stage, A.castle, frame % 2 ? 7 : -7)],
  archivist: ({ stage }) => [inHand(stage, A.clipboard)],
  'query-whisperer': ({ stage, frame }) => {
    const art = STAGE_ART[stage];
    const c = centre(art);
    const y = art.anchors.headY;
    return frame % 2 ? [safe(A.table, c - 11, y), safe(A.table, c + 8, y - 3)] : [safe(A.table, c - 11, y - 3), safe(A.table, c + 8, y)];
  },
  'golden-spiral': ({ stage }) => {
    const [tx, ty] = STAGE_ART[stage].anchors.tail;
    return [safe(A.spiral, tx - 4, ty - 3)];
  },
  infinite: ({ stage }) => [overhead(stage, A.infinity)],
  parisian: ({ stage }) => {
    const y = STAGE_ART[stage].anchors.chestY - 1;
    const s1 = band(stage, y, (x) => (x % 2 ? 'n' : 'w'));
    const s2 = band(stage, y + 1, (x) => (x % 2 ? 'w' : 'n'));
    return [s1, s2, safe(sprite(['n', 'w', 'n']), s2.x + s2.sprite.w - 2, y + 2)];
  },
  academicien: ({ stage }) => [
    onWings(STAGE_ART[stage], (x, y) => {
      const art = STAGE_ART[stage];
      return y === art.wingsY + art.wings.h - 1 || y === art.wingsY ? 'o' : 'f';
    }),
  ],
  scholar: ({ stage }) => {
    const [cx, cy] = STAGE_ART[stage].anchors.crest;
    return [safe(A.quill, cx + 1, cy - 4)];
  },
  lorekeeper: ({ stage, frame }) => [overhead(stage, A.book[frame % 2]!, 8)],

  // ---------- Life wins ----------
  'on-air': () => [],
  director: ({ stage }) => [inHand(stage, A.clapper)],
  premiere: ({ stage }) => {
    // A cone of light from above, dithered so Pip still reads.
    const art = STAGE_ART[stage];
    const c = centre(art);
    const rows: string[] = [];
    for (let y = 0; y < art.anchors.feetY; y++) {
      const half = 2 + Math.floor((y * 9) / art.anchors.feetY);
      rows.push(Array.from({ length: FRAME }, (_, x) => (Math.abs(x - c) <= half && (x + y) % 2 === 0 ? 'e' : '.')).join(''));
    }
    return [at(sprite(rows), 0, 0)];
  },
  handmade: ({ stage }) => [byFeet(stage, A.keyboard, 'left')],
  'wild-crest': ({ stage }) => {
    const [cx, cy] = STAGE_ART[stage].anchors.crest;
    return [safe(A.wildCrest, cx - 2, cy - 1)];
  },
  artisan: ({ stage }) => [onChest(stage, A.badge, 1)],
  'bookworm-buddy': ({ stage }) => [byFeet(stage, A.worm, 'right')],
  'reading-nook': () => [],
  bibliophile: ({ stage }) => [byFeet(stage, A.books, 'left')],

  // ---------- Pair combos ----------
  'backend-bird': ({ stage }) => {
    const y = STAGE_ART[stage].anchors.chestY - 1;
    const hood = band(stage, y, () => 'd');
    const c = centre(STAGE_ART[stage]);
    return [hood, ...dots(c - 1, y + 1, [[-1, 0, 'w'], [-1, 1, 'w'], [1, 0, 'w'], [1, 1, 'w']])];
  },
  'data-lake-duck': ({ stage }) => {
    const art = STAGE_ART[stage];
    const feet = art.body.rows[FRAME - 1 - art.bodyY] ?? '';
    const xs = [...feet].flatMap((ch, x) => (ch === '.' ? [] : [x]));
    const l = (xs[0] ?? 12) - 3;
    const r = (xs.at(-1) ?? 20) + 3;
    const row = Array.from({ length: r - l + 1 }, (_, i) => (feet[l + i] && feet[l + i] !== '.' ? '.' : i % 3 === 1 ? 'w' : 'c')).join('');
    return [safe(sprite([row]), l, FRAME - 1)];
  },
  'cost-optimizer': ({ stage }) => [inHand(stage, A.calculator)],
  'jet-setter': ({ stage }) => [inHand(stage, A.suitcase)],
  'cloud-detective': ({ stage }) => [onHead(stage, A.deerstalker)],
  'full-stack': ({ stage }) => [inHand(stage, A.pancakes, -2)],
  algorithmist: ({ stage }) => [inHand(stage, A.abacus)],
  polyglot: ({ stage, frame }) => [overhead(stage, A.bubble[frame % 2]!, 7)],
  'code-archaeologist': ({ stage }) => [inHand(stage, A.brush, -3)],
  'data-sage': ({ stage }) => [overhead(stage, A.orb, -8)],
  bibliothecaire: () => [],
  'fact-checker': ({ stage }) => [inHand(stage, A.pencil, -3)],
  'pascals-pupil': ({ stage }) => [onHead(stage, A.wig, 3)],
  'sacred-geometry': ({ stage }) => {
    const art = STAGE_ART[stage];
    return [safe(A.geoHalo, centre(art) - 5, art.anchors.headY - 5)];
  },
  'sorbonne-scholar': ({ stage }) => [onChest(stage, A.gown)],

  // ---------- Triple and grand combos ----------
  'data-engineer': ({ stage }) => [onHead(stage, A.orbHat)],
  'interview-ready': ({ stage }) => [onChest(stage, A.tie)],
  'documentary-maker': ({ stage }) => {
    const [hx, hy] = STAGE_ART[stage].anchors.hand;
    return [safe(A.boomMic, hx, hy - 6)];
  },
  storyteller: ({ stage }) => [inHand(stage, A.storybook)],
  'renaissance-bird': ({ stage, frame }) => [onWings(STAGE_ART[stage], (x, y) => RAINBOW[(x + y + frame) % RAINBOW.length]!)],

  // ---------- Habits ----------
  'early-bird': ({ stage }) => {
    const art = STAGE_ART[stage];
    return [safe(A.sunrise, centre(art) - 6, art.anchors.headY - 5)];
  },
  'night-owl': ({ stage }) => {
    const { eyeL, eyeR, headY } = STAGE_ART[stage].anchors;
    return [
      ...dots(eyeL[0], eyeL[1], [[1, 0, 'y']]),
      ...dots(eyeR[0], eyeR[1], [[1, 0, 'y']]),
      safe(A.tuft, eyeL[0] - 2, headY - 1),
      safe(sprite(['.k', 'kb']), eyeR[0] + 2, headY - 1),
    ];
  },
  'lunch-break': ({ stage }) => [inHand(stage, A.sandwich)],
  'speed-stripes': ({ stage }) => {
    const art = STAGE_ART[stage];
    const [l] = bodyEdges(art, art.anchors.chestY);
    return [safe(A.speed, l - 7, art.anchors.chestY - 2)];
  },
  'combo-crest': ({ stage }) => {
    const [cx, cy] = STAGE_ART[stage].anchors.crest;
    return [safe(A.comboCrest, cx - 2, cy - 3)];
  },
  'weekend-warrior': ({ stage }) => [band(stage, STAGE_ART[stage].anchors.headY + 1, (x) => (x % 4 === 0 ? 'w' : 'r'))],
  'steady-wings': ({ stage }) => [onWings(STAGE_ART[stage], () => 'c')],
  'comeback-kid': ({ stage }) => {
    const art = STAGE_ART[stage];
    return [onWings(art, (x, y) => (y === art.wingsY + 1 && x > FRAME / 2 ? 'r' : null))];
  },
  'snack-attack': ({ stage }) => {
    const { eyeL, eyeR } = STAGE_ART[stage].anchors;
    const cheek = sprite(['pp', 'pp']);
    return [safe(cheek, eyeL[0] - 2, eyeL[1] + 2), safe(cheek, eyeR[0] + 2, eyeR[1] + 2)];
  },
  explorer: ({ stage }) => [inHand(stage, A.backpack)],
  unbothered: ({ stage }) => [glow(stage, () => 'l')],
  'bug-hunter': ({ stage }) => [inHand(stage, A.net, -4)],
  perfectionist: ({ stage }) => {
    const [ex, ey] = STAGE_ART[stage].anchors.eyeR;
    return [safe(A.sparkle, ex + 2, ey - 3)];
  },
  'deep-diver': ({ stage }) => {
    const { eyeL, eyeR, headY } = STAGE_ART[stage].anchors;
    const w = eyeR[0] - eyeL[0] + 4;
    const mask = sprite(['c'.repeat(w)]);
    const tube = sprite(['k', ...Array.from({ length: Math.max(1, eyeR[1] - headY + 1) }, () => 'c')]);
    return [at(mask, eyeL[0] - 1, eyeL[1] - 1), safe(tube, eyeR[0] + 3, headY - 2)];
  },
  'tiny-steps': ({ stage }) => [byFeet(stage, A.footprints, 'left')],
  'no-peeking': ({ stage }) => {
    const { eyeL, eyeR } = STAGE_ART[stage].anchors;
    const lid = (ex: number, ey: number) =>
      dots(ex, ey, [[0, 0, 'k'], [1, 0, 'k'], [0, 1, 'e'], [1, 1, 'e'], [-1, 1, 'k'], [2, 1, 'k']]);
    return [...lid(eyeL[0], eyeL[1]), ...lid(eyeR[0], eyeR[1])];
  },

  // ---------- Rare, legendary and secret ----------
  'golden-feather': ({ stage }) => {
    const [cx, cy] = STAGE_ART[stage].anchors.crest;
    return [safe(A.goldPlume, cx + 1, cy - 4)];
  },
  shiny: () => [],
  phoenix: () => [],
  ancient: () => [],
  'rainbow-tail': ({ stage }) => {
    const [tx, ty] = STAGE_ART[stage].anchors.tail;
    return [safe(A.rainbowTail, tx - 5, ty - 3)];
  },
  'boss-slayer': ({ stage }) => [onHead(stage, A.crown, 1)],
  'premiere-night': ({ stage }) => [inHand(stage, A.trophy)],
  'midnight-snack': ({ stage }) => [inHand(stage, A.moonCookie)],
  'the-teacher': ({ stage }) => [onHead(stage, A.mortarboard, 1)],
  equilibrium: ({ stage }) => [glow(stage, (x, y) => RAINBOW[Math.floor((x + y) / 2) % RAINBOW.length]!)],

  // ---------- Seasonal ----------
  'winter-scarf': ({ stage }) => {
    const y = STAGE_ART[stage].anchors.chestY - 1;
    const s1 = band(stage, y, (x) => (x % 3 === 0 ? 'w' : 'r'));
    return [s1, safe(sprite(['r', 'w', 'r']), s1.x + 1, y + 1)];
  },
  'advent-star': ({ stage }) => [overhead(stage, A.star)],
  'party-hat': ({ stage }) => [onHead(stage, A.partyHat, 1, 2)],
  'spring-blossom': ({ stage }) => {
    const [cx, cy] = STAGE_ART[stage].anchors.crest;
    return [safe(A.blossom, cx + 2, cy)];
  },
  sunglasses: ({ stage }) => {
    const { eyeL, eyeR } = STAGE_ART[stage].anchors;
    const layers = [at(A.shades, eyeL[0] - 1, eyeL[1] - 1), at(A.shades, eyeR[0] - 1, eyeR[1] - 1)];
    const gap = eyeR[0] - 1 - (eyeL[0] + 3);
    if (gap > 0) layers.push(at(sprite(['k'.repeat(gap)]), eyeL[0] + 3, eyeL[1] - 1));
    return layers;
  },
  'autumn-leaf': ({ stage, frame }) => {
    const art = STAGE_ART[stage];
    return [safe(A.leaf, centre(art) + 9, art.anchors.headY + (frame % 2) * 2)];
  },
  'pumpkin-hat': ({ stage }) => [onHead(stage, A.pumpkin, 1)],
  'hatchday-cake': ({ stage }) => [inHand(stage, A.cake, -2)],
};

/** Colour-slot traits: palette swaps for the whole bird. */
export const COLOUR_MAPS: Record<string, Readonly<Record<string, string>>> = {
  shiny: { y: 'p', o: 'l', e: 'w' },
  phoenix: { y: 'r', o: 'y', w: 'o', e: 'o' },
  ancient: { y: 's', o: 'd', e: 'w' },
};
