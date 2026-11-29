// Feeds the Pip engine 60 days of fake events and prints Pip's growth, for
// balancing. Usage:
//   npm run simulate                     all three profiles, then steady in detail
//   npm run simulate -- --profile binge  one profile in detail
//   npm run simulate -- --days 90 --seed 3 --half-life 14
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SKILLS, type Skill } from '../src/content/constants.ts';
import type { Rules, Trait } from '../src/content/schema.ts';
import { PROFILES, dayReached, longestDrySpell, simulate, type SimResult } from '../src/engine/simulate.ts';

const root = join(import.meta.dirname, '..', 'content');
const baseRules = JSON.parse(readFileSync(join(root, 'rules.json'), 'utf8')) as Rules;
const traits = (JSON.parse(readFileSync(join(root, 'traits.json'), 'utf8')) as { traits: Trait[] }).traits;

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i]!.replace(/^--/, ''), process.argv[i + 1] ?? '');
const days = Number(args.get('days') ?? 60);
const seed = Number(args.get('seed') ?? 1);
const halfLife = args.has('half-life') ? Number(args.get('half-life')) : baseRules.freshness.halfLifeDays;
const rules: Rules = { ...baseRules, freshness: { ...baseRules.freshness, halfLifeDays: halfLife } };
const priority = rules.defaultPriority;
const skills = SKILLS.filter((s) => s !== 'research'); // no research cards until Stage 3

const run = (profile: string, r: Rules = rules, breaks?: [number, number][]): SimResult =>
  simulate({ profile: PROFILES[profile]!, days, seed, rules: r, traits, priority, skills, breaks });

const pad = (s: unknown, n: number) => String(s).padEnd(n);
const LOOK = { fresh: '█', dusty: '▒', faded: '░' } as const;

function summary(profile: string): void {
  const r = run(profile);
  const s = r.snapshots;
  console.log(
    `${pad(profile, 7)} reps ${pad(r.final.reps, 5)} hatch day ${pad(dayReached(s, 'hatchling') ?? '-', 3)} ` +
      `fledgling day ${pad(dayReached(s, 'fledgling') ?? '-', 3)} songbird day ${pad(dayReached(s, 'songbird') ?? '-', 3)} ` +
      `traits ${pad(r.final.earned.length, 3)} longest gap ${longestDrySpell(s)} days`,
  );
}

function detail(profile: string): void {
  const r = run(profile);
  console.log(`\n${profile} profile, ${days} days, seed ${seed}, half-life ${halfLife} days`);
  console.log(`freshness per skill: ${LOOK.fresh} fresh  ${LOOK.dusty} dusty  ${LOOK.faded} faded   (${skills.join(' ')})`);
  console.log(`${pad('day', 4)}${pad('', 2)}${pad('reps', 6)}${pad('stage', 11)}${pad('traits', 7)}${pad('fresh', 8)}${pad('food', 6)}new`);
  for (const d of r.snapshots) {
    const looks = skills.map((k: Skill) => LOOK[d.looks[k]]).join('');
    console.log(
      `${pad(d.day, 4)}${pad(d.active ? '•' : '', 2)}${pad(d.reps, 6)}${pad(d.stage, 11)}${pad(d.traits, 7)}` +
        `${pad(looks, 8)}${pad(Math.round(d.fullness), 6)}${d.newTraits.join(', ')}`,
    );
  }
  console.log('\nfood eaten:', skills.map((k) => `${k} ${r.final.food[k]}`).join(', '));
}

/** Half-life comparison: steady and light users who take a 14-day break mid-way. */
function halfLives(): void {
  console.log(`\nhalf-life comparison: ${days} days, a 14-day break on days 30-43`);
  console.log(
    `${pad('half-life', 11)}${pad('dusty after', 13)}${pad('faded after', 13)}` +
      `${pad('dull skill-days (steady / light)', 34)}on return (day 43, steady)`,
  );
  for (const h of [7, 10, 14]) {
    const r2: Rules = { ...rules, freshness: { ...rules.freshness, halfLifeDays: h } };
    const f = r2.freshness;
    // From full freshness, days until each threshold is crossed.
    const dusty = h * Math.log2(100 / f.dustyBelow);
    const faded = h * Math.log2(100 / f.fadedBelow);
    const dull = (res: SimResult) => {
      let n = 0;
      for (const d of res.snapshots) for (const k of skills) if (d.stage !== 'egg' && d.looks[k] !== 'fresh') n += 1;
      return n;
    };
    const steady = run('steady', r2, [[30, 43]]);
    const light = run('light', r2, [[30, 43]]);
    const total = days * skills.length;
    const back = steady.snapshots[42]!;
    const onReturn = skills.map((k) => `${k} ${back.looks[k]} (${Math.round(back.freshness[k])})`).join(', ');
    console.log(
      `${pad(`${h} days`, 11)}${pad(`${dusty.toFixed(1)} d`, 13)}${pad(`${faded.toFixed(1)} d`, 13)}` +
        `${pad(`${dull(steady)} / ${dull(light)} of ${total}`, 34)}${onReturn}`,
    );
  }
}

if (args.has('profile')) {
  detail(args.get('profile')!);
} else {
  console.log(`Pip simulator: ${days} days, seed ${seed}, half-life ${halfLife} days\n`);
  for (const p of Object.keys(PROFILES)) summary(p);
  detail('steady');
  halfLives();
}
