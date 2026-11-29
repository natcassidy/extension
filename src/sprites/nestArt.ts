// Nest decorations: small sprites drawn on the branch beside Pip's nest,
// one at a time (the 'nest' slot). Up to 12×12, bottom row on the branch.
import { sprite, type Sprite } from './sprites.ts';

const S = sprite;

export const NEST_ART: Record<string, Sprite> = {
  'server-rack': S(['kkkkkk', 'kdddgk', 'kkkkkk', 'kdddrk', 'kkkkkk', 'kdddgk', 'kkkkkk', '.k..k.']),
  'schema-whiteboard': S(['kkkkkkkkk', 'kwwwwwwwk', 'kwcckwwwk', 'kwwkkkcwk', 'kwwwwwcwk', 'kkkkkkkkk', '..k...k..', '.k.....k.']),
  'proof-chalkboard': S(['bbbbbbbbb', 'bfwfffffb', 'bfwwfwffb', 'bffffwwfb', 'bfwffffwb', 'bbbbbbbbb', '..b...b..', '.b.....b.']),
  'espresso-machine': S(['.kkkkk.', 'kdddddk', 'kdrdddk', 'kkkkkkk', 'k.kwk.k', 'k..b..k', 'kkkkkkk']),
  'eiffel-tower': S(['...k...', '...b...', '..bkb..', '..b.b..', '.bkkkb.', '.b...b.', 'bkkkkkb', 'b.....b']),
  'candle-manuscript': S(['..o......', '..y......', '.kwk.....', '.kwk.eeee', '.kwk.ekke', '.kwk.eeee', 'kkkkkkkkk']),
  'film-camera': S(['.kk.kk.', 'kddkddk', '.kkkkk.', 'kddddkk', 'kddddkc', 'kkkkkkk', '..k.k..', '.k...k.']),
  bookshelf: S(['bbbbbbbbb', 'brcgybrgb', 'brcgybrgb', 'bbbbbbbbb', 'bguyrcgub', 'bguyrcgub', 'bbbbbbbbb']),
  'carved-keyboard': S(['bbbbbbbbb', 'bebebebeb', 'bbbbbbbbb', 'beeeeeeeb', 'bbbbbbbbb']),
  'trophy-shelf': S(['.oyo.....', '..o......', '.kkk.....', 'bbbbbbbbb', '.b.....b.']),
  'exam-scroll': S(['.eeeeee.', 'ewwwwwwe', 'ewkkwgwe', 'ewwwwwwe', 'ewkkwgwe', '.eeeeee.', '....r...', '...r.r..']),
  'four-leaf-clover': S(['.g.g.', 'ggggg', '.ggg.', 'g.f.g', '..f..', '.bbb.', '.bbb.']),
  'on-air': S(['kkkkkkk', 'krrrrrk', 'krwrwrk', 'krrrrrk', 'kkkkkkk', '...k...', '..kkk..']),
  'reading-nook': S(['.kkk..', 'kyyyk.', '.kkk..', '..k...', '..k...', '..k...', '.kkk..']),
  bibliothecaire: S(['bbbbbbb', 'bokbokb', 'bbbbbbb', 'bokbokb', 'bbbbbbb', 'b.....b']),
};
