// "3 more croissants to Beret": how close the nearest traits are.
import { rules, skills, traits } from '../content/data.ts';
import type { Trait } from '../content/schema.ts';
import { traitProgress, type PipState, type Progress } from '../engine/pip.ts';

export function foodName(food: string): string {
  const s = skills.find((x) => x.food === food);
  return s ? s.foodLabel.toLowerCase() : food;
}

/** Share of the way there, 0..1, or null when progress isn't a count. */
export function share(p: Progress | null): number | null {
  if (!p || !('need' in p)) return null;
  return Math.min(1, p.have / p.need);
}

export function nextText(trait: Trait, p: Progress): string {
  const name = trait.riddle ? 'a secret' : trait.name;
  if (p.kind === 'food') return `${p.need - p.have} more ${foodName(p.food)} to ${name}`;
  if (p.kind === 'stage') return `${p.need - p.have} more cards until traits can show`;
  if (p.kind === 'reps') return `${p.need - p.have} more cards to ${name}`;
  if (p.kind === 'stat') return `${name}: ${trait.how.toLowerCase()} (${p.have}/${p.need})`;
  if (p.kind === 'fresh') return `${name}: freshen up ${p.skills.join(' and ')}`;
  return `${name}: ${trait.how.toLowerCase()}`;
}

/** The unearned traits that are furthest along, nearest first. */
export function closest(state: PipState, n: number): { trait: Trait; progress: Progress }[] {
  const earned = new Set(state.earned.map((e) => e.id));
  return traits
    .filter((t) => !earned.has(t.id) && !t.waitsFor)
    .map((t) => ({ trait: t, progress: traitProgress(t, state, rules)! }))
    .filter((x) => x.progress && share(x.progress) !== null && x.progress.kind !== 'stage')
    .sort((a, b) => share(b.progress)! - share(a.progress)!)
    .slice(0, n);
}
