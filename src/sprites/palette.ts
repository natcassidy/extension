// Pip's fixed 16-colour palette. These are the PICO-8 colour values, which the
// Pixel Perch mockup was drawn with. Every sprite and UI colour comes from here.
export const PALETTE = {
  black: '#000000',
  navy: '#1D2B53',
  plum: '#7E2553',
  forest: '#008751',
  brown: '#AB5236',
  slate: '#5F574F',
  silver: '#C2C3C7',
  cream: '#FFF1E8',
  red: '#FF004D',
  orange: '#FFA300',
  yellow: '#FFEC27',
  green: '#00E436',
  sky: '#29ADFF',
  lavender: '#83769C',
  pink: '#FF77A8',
  peach: '#FFCCAA',
} as const;

export type PaletteName = keyof typeof PALETTE;

/** One-character codes used in sprite maps. '.' is transparent. */
export const SPRITE_CODES: Record<string, PaletteName> = {
  k: 'black',
  n: 'navy',
  u: 'plum',
  f: 'forest',
  b: 'brown',
  d: 'slate',
  s: 'silver',
  w: 'cream',
  r: 'red',
  o: 'orange',
  y: 'yellow',
  g: 'green',
  c: 'sky',
  l: 'lavender',
  p: 'pink',
  e: 'peach',
};

// WCAG 2.x relative luminance and contrast ratio.
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Every text-on-background pair the UI uses. Each must reach 4.5:1 (tested). */
export const TEXT_PAIRS: [fg: PaletteName, bg: PaletteName, where: string][] = [
  ['black', 'cream', 'card and panel body text'],
  ['black', 'peach', 'pressed buttons'],
  ['slate', 'cream', 'secondary text on panels'],
  ['yellow', 'navy', 'logo and links on the page background'],
  ['cream', 'navy', 'header stats'],
  ['yellow', 'black', 'card top bar, XP toast'],
  ['cream', 'black', 'card top bar labels, code text'],
  ['sky', 'black', 'time estimate in the top bar'],
  ['green', 'black', 'combo label'],
  ['silver', 'black', 'code text'],
  ['pink', 'black', 'code keywords'],
  ['orange', 'black', 'code numbers'],
  ['black', 'green', 'correct answer'],
  ['black', 'yellow', 'highlight chips'],
  ['black', 'pink', 'wrong answer'],
  ['black', 'silver', 'pantry tiles'],
  ['black', 'sky', 'scene caption'],
  ['plum', 'cream', 'gentle notes'],
];

/**
 * Night mode (after 10 PM) swaps a few CSS colours: panels go silver, page
 * navy-black, secondary text navy. Every text pair it then uses must also
 * reach 4.5:1 (tested).
 */
export const NIGHT_TEXT_PAIRS: [fg: PaletteName, bg: PaletteName, where: string][] = [
  ['black', 'silver', 'card and panel body text at night'],
  ['navy', 'silver', 'secondary text at night'],
  ['plum', 'silver', 'gentle notes at night'],
  ['silver', 'black', 'card top bar labels at night'],
  ['cream', 'navy', 'header stats on the night sky'],
  ['yellow', 'navy', 'logo and links at night'],
];
