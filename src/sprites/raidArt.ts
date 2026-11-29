// Weekend raid monsters, the weekly letter's envelope and the advent gift.
// Monsters share four 16×16 shapes; 'B' (body) and 'A' (accent) are filled
// with each monster's palette codes from content/raids.json.
import type { RaidInfo } from '../content/schema.ts';
import { sprite, type Sprite } from './sprites.ts';

export const RAID_SHAPES: Record<RaidInfo['shape'], readonly string[]> = {
  horned: [
    '..k..........k..',
    '.kAk........kAk.',
    '.kAAk......kAAk.',
    '..kAAkkkkkkAAk..',
    '...kBBBBBBBBk...',
    '..kBBBBBBBBBBk..',
    '.kBBwwkBBwwkBBk.',
    '.kBBwkkBBwkkBBk.',
    '.kBBBBBBBBBBBBk.',
    '.kBBBkwkwkwkBBk.',
    '.kBBBBkkkkkBBBk.',
    '..kBBBBBBBBBBk..',
    '..kBBBBBBBBBBk..',
    '...kBkBBBBkBk...',
    '...kAk.kk.kAk...',
    '....k......k....',
  ],
  blob: [
    '................',
    '......kkkk......',
    '....kkBBBBkk....',
    '...kBBBBBBBBk...',
    '..kBBBBBBBBBBk..',
    '..kBwwkBBwwkBk..',
    '.kBBwkkBBwkkBBk.',
    '.kBBBBBBBBBBBBk.',
    '.kBBBBkkkkBBBBk.',
    'kBBBBBkAAkBBBBBk',
    'kBBBBBBkkBBBBBBk',
    'kBABBBBBBBBBBABk',
    'kBBBBABBBBABBBBk',
    '.kBBBBBBBBBBBBk.',
    '..kkkkkkkkkkkk..',
    '................',
  ],
  ghost: [
    '......kkkk......',
    '....kkwwwwkk....',
    '...kBBBBBBBBk...',
    '..kBBBBBBBBBBk..',
    '..kBkkBBBBkkBk..',
    '..kBkwBBBBkwBk..',
    '.kBBBBBBBBBBBBk.',
    '.kBBBBBkkBBBBBk.',
    '.kBBBBkAAkBBBBk.',
    '.kBBBBBkkBBBBBk.',
    '.kBBBBBBBBBBBBk.',
    '.kBBABBBBBBABBk.',
    '.kBBBBBBBBBBBBk.',
    '.kBkBBkBBkBBkBk.',
    '.kk.kk.kk.kk.kk.',
    '................',
  ],
  winged: [
    '....k......k....',
    '.....k....k.....',
    '......kkkk......',
    '.kk..kBBBBk..kk.',
    'kAAk.kBwBwk.kAAk',
    'kAAAkkBkBkkkAAAk',
    'kAAAAkBBBBkAAAAk',
    'kAAAAkBkkBkAAAAk',
    '.kAAAkBBBBkAAAk.',
    '..kkkkBBBBkkkk..',
    '.kAAAkBBBBkAAAk.',
    'kAAAAkBBBBkAAAAk',
    'kAAAk.kBBk.kAAAk',
    '.kkk..kBBk..kkk.',
    '.......kk.......',
    '................',
  ],
};

const cache = new Map<string, Sprite>();

/** A raid monster's sprite, coloured. A beaten monster can be drawn grey. */
export function raidSprite(raid: Pick<RaidInfo, 'id' | 'shape' | 'body' | 'accent'>, beaten = false): Sprite {
  const key = `${raid.id}:${beaten}`;
  let s = cache.get(key);
  if (!s) {
    const body = beaten ? 's' : raid.body;
    const accent = beaten ? 'd' : raid.accent;
    s = sprite(RAID_SHAPES[raid.shape].map((row) => row.replace(/B/g, body).replace(/A/g, accent)));
    cache.set(key, s);
  }
  return s;
}

export const ENVELOPE = sprite([
  'kkkkkkkkkkkk',
  'kwkwwwwwwkwk',
  'kwwkwwwwkwwk',
  'kwwwkwwkwwwk',
  'kwwwwkkwwwwk',
  'kwwwwrrwwwwk',
  'kwwwwwwwwwwk',
  'kwwwwwwwwwwk',
  'kkkkkkkkkkkk',
]);

export const GIFT = sprite([
  '..kk....kk..',
  '.kyyk..kyyk.',
  '..kkykkykk..',
  'kkkkkkkkkkkk',
  'krrrryyrrrrk',
  'kkkkkkkkkkkk',
  '.krrryyrrrk.',
  '.krrryyrrrk.',
  '.krrryyrrrk.',
  '.krrryyrrrk.',
  '.kkkkkkkkkk.',
]);

export const FEATHER = sprite([
  '......kk',
  '.....kwk',
  '....kwwk',
  '...kwwk.',
  '..kwwk..',
  '.kwwk...',
  '.kkk....',
  'k.......',
]);
