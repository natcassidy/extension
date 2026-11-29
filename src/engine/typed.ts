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
    .replace(/\s*([(),;])\s*/g, '$1')
    .replace(/[.!]+$/, '');
}

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

export function checkTyped(input: string, accept: readonly string[]): TypedResult {
  const got = tidy(input);
  for (const a of accept) if (tidy(a) === got) return { correct: got.length > 0, exact: true, expected: a };
  for (const a of accept) {
    if (stripAccents(tidy(a)) === stripAccents(got)) return { correct: got.length > 0, exact: false, expected: a };
  }
  return { correct: false, exact: false, expected: accept[0] ?? '' };
}
