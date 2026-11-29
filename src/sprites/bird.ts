// Pip's body for each growth stage after the egg, drawn in a shared 32×32
// frame, plus anchor points where trait art attaches. Maps were generated
// from simple shapes (round body, cream belly, side wings, crest, an outline
// pass) in the Pixel Perch mockup's style and then committed as text, so they
// diff and can be hand-edited like any other sprite.
import { sprite, type Sprite } from './sprites.ts';

export const FRAME = 32;

export type BirdStage = 'hatchling' | 'fledgling' | 'songbird' | 'adult';
export type Point = readonly [x: number, y: number];

export interface Anchors {
  /** Top-left pixel of each 2×2 eye. */
  eyeL: Point;
  eyeR: Point;
  /** Left pixel of the 2-wide beak's top row. */
  beak: Point;
  /** Tip of the crest. */
  crest: Point;
  /** Row of the outline across the top of the head. */
  headY: number;
  /** Row where the belly starts (the neck line). */
  chestY: number;
  /** Outer edge of the right wing, where held items go. */
  hand: Point;
  /** Outer edge of the body on the left, where the tail sticks out. */
  tail: Point;
  /** First row of the feet. The idle bob squats the body over planted feet. */
  feetY: number;
  /** Lowest row free above the crest, for floating things. */
  skyY: number;
}

export interface StageArt {
  /** Body with outline, eyes, cheeks, beak and feet, starting at row bodyY. */
  body: Sprite;
  bodyY: number;
  /** Wing pixels only, starting at row wingsY. Plumage traits pattern these. */
  wings: Sprite;
  wingsY: number;
  /** Sprite code of the body colour, used to paint over eyes when they close. */
  bodyColour: string;
  anchors: Anchors;
}

const ART: Record<Exclude<BirdStage, 'adult'>, StageArt> = {
  hatchling: {
    body: sprite([
      '.................k..............',
      '................kyk.............',
      '............kkkkykkk............',
      '...........kwwwwwwwwk...........',
      '..........kwwwwwwwwwwk..........',
      '.........kwwwwwwwwwwwwk.........',
      '.........kwwkwwwwwkwwwk.........',
      '.........kwwkkwwwwkkwwk.........',
      '........kwwpwwwoowwwpwwk........',
      '.........kwwwwwwwwwwwwk.........',
      '.........kewwwwwwwwwwek.........',
      '.........keewwwwwwwweek.........',
      '..........keewwwwwweek..........',
      '...........keewwwweek...........',
      '............kokkkkok............',
      '............oo....oo............',
    ]),
    bodyY: 16,
    wings: sprite([
      '..........e..........e..........',
      '..........e..........e..........',
    ]),
    wingsY: 25,
    bodyColour: 'w',
    anchors: {
      eyeL: [12, 22],
      eyeR: [18, 22],
      beak: [15, 24],
      crest: [17, 16],
      headY: 18,
      chestY: 25,
      hand: [22, 26],
      tail: [9, 27],
      feetY: 31,
      skyY: 15,
    },
  },
  fledgling: {
    body: sprite([
      '................kk..............',
      '...............kyyk.............',
      '.............kkkykk.............',
      '...........kkyyyyyykk...........',
      '..........kyyyyyyyyyyk..........',
      '.........kyyyyyyyyyyyyk.........',
      '........kyyyyyyyyyyyyyyk........',
      '........kyyykwyyyykwyyyk........',
      '.......kyyyykkyyyykkyyyyk.......',
      '.......kyyypyyyooyyypyyyk.......',
      '.......kyyyyyywwwwyyyyyyk.......',
      '.......kyyyywwwwwwwwyyyyk.......',
      '.......kyyyywwwwwwwwyyyyk.......',
      '........kyyywwwwwwwwyyyk........',
      '........kyyywwwwwwwwyyyk........',
      '.........kyywwwwwwwwyyk.........',
      '..........kyywwwwwwyyk..........',
      '...........kkyyyyyykk...........',
      '............okkkkkko............',
      '...........oo......oo...........',
    ]),
    bodyY: 12,
    wings: sprite([
      '........o..............o........',
      '........oo............oo........',
      '........oo............oo........',
      '.........oo..........oo.........',
      '.........oo..........oo.........',
    ]),
    wingsY: 22,
    bodyColour: 'y',
    anchors: {
      eyeL: [12, 19],
      eyeR: [18, 19],
      beak: [15, 21],
      crest: [16, 12],
      headY: 15,
      chestY: 22,
      hand: [24, 23],
      tail: [8, 25],
      feetY: 31,
      skyY: 11,
    },
  },
  songbird: {
    body: sprite([
      '...............k................',
      '..............kyk...............',
      '..............kyyk..............',
      '...........kkkkkyykkk...........',
      '..........kyyyyyyyyyyk..........',
      '.........kyyyyyyyyyyyyk.........',
      '........kyyyyyyyyyyyyyyk........',
      '.......kyyyyyyyyyyyyyyyyk.......',
      '......kyyyykwyyyyyykwyyyyk......',
      '......kyyyykkyyyyyykkyyyyk......',
      '.....kyyyypyyyyooyyyypyyyyk.....',
      '.....kyyyyyyyyyyyyyyyyyyyyk.....',
      '.....kyyyyyyywwwwwwyyyyyyyk.....',
      '.....kyyyyyywwwwwwwwyyyyyyk.....',
      '.....kyyyyywwwwwwwwwwyyyyyk.....',
      '......kyyyywwwwwwwwwwyyyyk......',
      '......kyyyywwwwwwwwwwyyyyk......',
      '.......kyyywwwwwwwwwwyyyk.......',
      '........kyywwwwwwwwwwyyk........',
      '.........kyywwwwwwwwyyk.........',
      '..........kyyyywwyyyyk..........',
      '...........kkkkkkkkkk...........',
      '...........o........o...........',
      '..........oo........oo..........',
    ]),
    bodyY: 8,
    wings: sprite([
      '......o..................o......',
      '......oo................oo......',
      '......oo................oo......',
      '......ooo..............ooo......',
      '.......ooo............ooo.......',
      '.......oo..............oo.......',
      '........oo............oo........',
    ]),
    wingsY: 19,
    bodyColour: 'y',
    anchors: {
      eyeL: [11, 16],
      eyeR: [19, 16],
      beak: [15, 18],
      crest: [15, 8],
      headY: 11,
      chestY: 20,
      hand: [25, 21],
      tail: [6, 23],
      feetY: 30,
      skyY: 7,
    },
  },
};

/** Adults share the songbird's body; their species changes colours and adds one feature (speciesArt.ts). */
export const STAGE_ART: Record<BirdStage, StageArt> = { ...ART, adult: ART.songbird };

export type Eyes = 'open' | 'closed' | 'happy';

export interface Pose {
  eyes: Eyes;
  beakOpen: boolean;
}

export const NEUTRAL: Pose = { eyes: 'open', beakOpen: false };

/**
 * The body sprite for a pose: eyes open, closed (a low line) or happy (a
 * little ^ arch), and the beak closed or open. Hatchlings have a 1-row beak,
 * older birds a 2×2 one.
 */
export function posedBody(stage: BirdStage, pose: Pose): Sprite {
  const art = STAGE_ART[stage];
  const grid = art.body.rows.map((r) => r.split(''));
  const put = (x: number, y: number, code: string) => {
    const row = grid[y - art.bodyY];
    if (row && x >= 0 && x < row.length) row[x] = code;
  };
  const b = art.bodyColour;
  for (const [ex, ey] of [art.anchors.eyeL, art.anchors.eyeR]) {
    if (pose.eyes === 'closed') {
      put(ex, ey, b);
      put(ex + 1, ey, b);
      put(ex, ey + 1, 'k');
      put(ex + 1, ey + 1, 'k');
    } else if (pose.eyes === 'happy') {
      put(ex, ey, 'k');
      put(ex + 1, ey, 'k');
      put(ex, ey + 1, b);
      put(ex + 1, ey + 1, b);
      put(ex - 1, ey + 1, 'k');
      put(ex + 2, ey + 1, 'k');
    }
  }
  const [bx, by] = art.anchors.beak;
  const tall = stage !== 'hatchling';
  if (pose.beakOpen) {
    put(bx, by + 1, 'k');
    put(bx + 1, by + 1, 'k');
    put(bx, by + 2, 'o');
    put(bx + 1, by + 2, 'o');
  } else if (tall) {
    put(bx, by + 1, 'o');
    put(bx + 1, by + 1, 'o');
  }
  return sprite(grid.map((r) => r.join('')));
}

/** The row just under the beak's top row (Inky stains it with ink). */
export function beakTip(stage: BirdStage): Point[] {
  const [bx, by] = STAGE_ART[stage].anchors.beak;
  return [
    [bx, by + 1],
    [bx + 1, by + 1],
  ];
}
