// Feeds the Pip engine fake events and prints Pip's growth, for balancing.
// Usage:
//   npm run simulate                     the three profiles, then steady in detail
//   npm run simulate -- --profile binge  one profile in detail
//   npm run simulate -- --days 90 --seed 3 --half-life 14
//   npm run simulate -- --seeds 10       balance table averaged over 10 seeds
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SKILLS, type Skill } from '../src/content/constants.ts';
import type { RaidInfo, Rules, Trait, UnlockInfo } from '../src/content/schema.ts';
import { PROFILES, dayReached, longestDrySpell, longestQuiet, simulate, traitDays, type SimResult } from '../src/engine/simulate.ts';

const root = join(import.meta.dirname, '..', 'content');
const read = (f: string) => JSON.parse(readFileSync(join(root, f), 'utf8'));
const baseRules = read('rules.json') as Rules;
const traits = (read('traits.json') as { traits: Trait[] }).traits;
const raids = (read('raids.json') as { raids: RaidInfo[] }).raids;
const unlocks = (read('unlocks.json') as { unlocks: UnlockInfo[] }).unlocks;
const palettes = (read('loot.json') as { palettes: { id: string }[] }).palettes.map((p) => p.id);

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i]!.replace(/^--/, ''), process.argv[i + 1] ?? '');
const days = Number(args.get('days') ?? 60);
const seed = Number(args.get('seed') ?? 1);
const seeds = Number(args.get('seeds') ?? 5);
const halfLife = args.has('half-life') ? Number(args.get('half-life')) : baseRules.freshness.halfLifeDays;
const rules: Rules = { ...baseRules, freshness: { ...baseRules.freshness, halfLifeDays: halfLife } };
const priority = rules.defaultPriority;
const skills = SKILLS.filter((s) => s !== 'research'); // research comes from quests

const run = (profile: string, r: Rules = rules, breaks?: [number, number][], s = seed): SimResult =>
  simulate({ profile: PROFILES[profile]!, days, seed: s, rules: r, traits, palettes, priority, skills, breaks, raids, unlocks, start: args.has('start') ? new Date(args.get('start')!) : undefined });

const pad = (s: unknown, n: number) => String(s).padEnd(n);
const LOOK = { fresh: '█', dusty: '▒', faded: '░' } as const;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

/** The Stage 4 balance targets, averaged over seeds. */
function balance(profile: string): void {
  const rows = Array.from({ length: seeds }, (_, i) => {
    const r = run(profile, rules, undefined, i + 1);
    const d = traitDays(r.snapshots);
    const gaps = d.slice(1).map((x, j) => x - d[j]!);
    const things = r.snapshots.filter((x) => x.newThings.length > 0).map((x) => x.day);
    const late = things.filter((x) => x > 60);
    const lateGaps = late.slice(1).map((x, j) => x - late[j]!);
    return {
      quiet: longestQuiet(r.snapshots),
      lateMean: mean(lateGaps),
      raidsWon: r.events.filter((e) => e.type === 'raid_won').length,
      first: d[0] ?? NaN,
      by30: r.snapshots[29]?.traits ?? NaN,
      by60: r.snapshots.at(-1)!.traits,
      days: d.length,
      meanGap: mean(gaps),
      longest: longestDrySpell(r.snapshots),
      fledgling: dayReached(r.snapshots, 'fledgling') ?? NaN,
      songbird: dayReached(r.snapshots, 'songbird') ?? NaN,
    };
  });
  const avg = (k: keyof (typeof rows)[number]) => mean(rows.map((x) => x[k])).toFixed(1);
  const worst = Math.max(...rows.map((x) => x.longest));
  console.log(
    `${pad(profile, 7)} first trait day ${pad(avg('first'), 5)} fledgling ${pad(avg('fledgling'), 5)} songbird ${pad(avg('songbird'), 5)} ` +
      `traits by 30 ${pad(avg('by30'), 5)} by end ${pad(avg("by60"), 5)} days with a new trait ${pad(avg('days'), 5)} ` +
      `mean gap ${pad(avg('meanGap'), 5)} longest gap ${avg('longest')} (worst ${worst})`,
  );
  console.log(
    `${pad('', 7)} anything new (traits, raids, unlocks, doors): longest quiet spell ${avg('quiet')} (worst ${Math.max(...rows.map((x) => x.quiet))}), ` +
      `mean gap after day 60 ${avg('lateMean')}, raid monsters beaten ${avg('raidsWon')}`,
  );
}

function detail(profile: string): void {
  const r = run(profile);
  console.log(`\n${profile} profile, ${days} days, seed ${seed}, half-life ${halfLife} days`);
  console.log(`freshness per skill: ${LOOK.fresh} fresh  ${LOOK.dusty} dusty  ${LOOK.faded} faded   (${SKILLS.join(' ')})`);
  console.log(`${pad('day', 4)}${pad('', 2)}${pad('reps', 6)}${pad('stage', 11)}${pad('traits', 7)}${pad('fresh', 8)}${pad('food', 6)}new`);
  for (const d of r.snapshots) {
    const looks = SKILLS.map((k: Skill) => LOOK[d.looks[k]]).join('');
    console.log(
      `${pad(d.day, 4)}${pad(d.active ? '•' : '', 2)}${pad(d.reps, 6)}${pad(d.stage, 11)}${pad(d.traits, 7)}` +
        `${pad(looks, 8)}${pad(Math.round(d.fullness), 6)}${d.newTraits.join(', ')}`,
    );
  }
  console.log('\nfood eaten:', SKILLS.map((k) => `${k} ${r.final.food[k]}`).join(', '));
}

/** Half-life comparison: steady and light users who take a 14-day break mid-way. */
function halfLives(): void {
  console.log(`\nhalf-life comparison: ${days} days, a 14-day break on days 30-43`);
  console.log(`${pad('half-life', 11)}${pad('dusty after', 13)}${pad('faded after', 13)}${pad('dull skill-days (steady / light)', 34)}`);
  for (const h of [7, 10, 14]) {
    const r2: Rules = { ...rules, freshness: { ...rules.freshness, halfLifeDays: h } };
    const f = r2.freshness;
    const dusty = h * Math.log2(100 / f.dustyBelow);
    const faded = h * Math.log2(100 / f.fadedBelow);
    const dull = (res: SimResult) => {
      let n = 0;
      for (const d of res.snapshots) for (const k of skills) if (d.stage !== 'egg' && d.looks[k] !== 'fresh') n += 1;
      return n;
    };
    const total = days * skills.length;
    console.log(
      `${pad(`${h} days`, 11)}${pad(`${dusty.toFixed(1)} d`, 13)}${pad(`${faded.toFixed(1)} d`, 13)}` +
        `${pad(`${dull(run('steady', r2, [[30, 43]]))} / ${dull(run('light', r2, [[30, 43]]))} of ${total}`, 34)}`,
    );
  }
}

if (args.has('profile')) {
  detail(args.get('profile')!);
} else {
  console.log(`Pip simulator: ${days} days, ${seeds} seeds, half-life ${halfLife} days\n`);
  for (const p of Object.keys(PROFILES)) balance(p);
  if (!args.has('seeds')) {
    detail('steady');
    halfLives();
  }
}
