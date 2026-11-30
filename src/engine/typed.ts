// Checks a typed answer against a card's accepted answers. Forgiving about
// case, spacing, apostrophe style and a final full stop; accents must match
// for full marks, but a missing accent still counts with a gentle note.

export interface TypedResult {
  correct: boolean;
  /** False when it only matched once accents were ignored. */
  exact: boolean;
  /** The accepted answer it matched, or the first accepted answer. */
  expected: string;
}

function tidy(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/\s*([()[\]{},;=:])\s*/g, '$1')
    .replace(/[.!]+$/, '');
}

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

/** A typed number: "2.5", "2,5", "2.5%", "~40", "about 40", "1,000", "1/4". Null when it isn't one. */
export function parseNumber(s: string): number | null {
  let t = s.trim().replace(/^(about|around|roughly|~|≈)\s*/i, '').replace(/\s*%$/, '').replace(/\s/g, '');
  const frac = /^(-?\d+)\/(\d+)$/.exec(t);
  if (frac) return Number(frac[2]) === 0 ? null : Number(frac[1]) / Number(frac[2]);
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Edit distance (insert, delete, substitute, swap neighbours), stopping early past `max`. */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

/** Typos allowed in one word of this length: none under 5 letters (EKS vs ECS), one up to 11, two from 12. */
function typosFor(n: number): number {
  return n < 5 ? 0 : n < 12 ? 1 : 2;
}

/** A near miss, judged word by word so short names (SQS, gp3, EKS) must still match exactly. */
function nearMiss(want: string, got: string): boolean {
  const w = want.split(' ');
  const g = got.split(' ');
  if (w.length !== g.length) {
    // One word typed as two, or two as one ("Guard Duty"): that space is the only slip allowed.
    return w.length + g.length === 3 && want.replace(/ /g, '') === got.replace(/ /g, '') && want.replace(/ /g, '').length >= 5;
  }
  return w.every((word, i) => editDistance(word, g[i]!, 2) <= typosFor(word.length));
}

export interface TypedOptions {
  /** A number within this distance of accept[0] counts. */
  tolerance?: number;
  /** A near miss on a name counts too (exact: false, so the UI can show the spelling). */
  typos?: boolean;
  /** Dictation: commas, full stops, question marks and quotes don't matter. */
  loosePunctuation?: boolean;
}

/** Drops sentence punctuation for dictation, keeping apostrophes and hyphens. */
function unpunctuate(s: string): string {
  return s.replace(/[.,!?;:«»"“”…()]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Checks a typed answer against a card's accepted answers. */
export function checkTyped(input: string, accept: readonly string[], opts: TypedOptions = {}): TypedResult {
  const { tolerance, typos = false, loosePunctuation = false } = opts;
  if (tolerance !== undefined) {
    const got = parseNumber(input);
    const want = Number(accept[0]);
    const ok = got !== null && Math.abs(got - want) <= tolerance + 1e-9;
    return { correct: ok, exact: ok, expected: accept[0] ?? '' };
  }
  const got = tidy(input);
  for (const a of accept) if (tidy(a) === got) return { correct: got.length > 0, exact: true, expected: a };
  for (const a of accept) {
    if (stripAccents(tidy(a)) === stripAccents(got)) return { correct: got.length > 0, exact: false, expected: a };
  }
  if (loosePunctuation && got.length > 0) {
    const g = unpunctuate(got);
    for (const a of accept) if (unpunctuate(tidy(a)) === g) return { correct: true, exact: true, expected: a };
    for (const a of accept) if (stripAccents(unpunctuate(tidy(a))) === stripAccents(g)) return { correct: true, exact: false, expected: a };
  }
  if (typos && got.length > 0) {
    for (const a of accept) {
      if (nearMiss(stripAccents(tidy(a)), stripAccents(got))) return { correct: true, exact: false, expected: a };
    }
  }
  return { correct: false, exact: false, expected: accept[0] ?? '' };
}
