// Stage 5's reveals, alongside pendingReveals: new unlocks and raid wins.
// Pure; shared by the app and the simulator.
import type { RaidInfo, Rules, UnlockInfo } from '../content/schema.ts';
import type { PipEvent } from './events.ts';
import type { PipState, Reveal } from './pip.ts';
import { raidState } from './seasonal.ts';
import { pendingUnlocks } from './unlocks.ts';

export interface MomentConfig {
  rules: Rules;
  raids: readonly RaidInfo[];
  unlocks: readonly UnlockInfo[];
}

/**
 * Unlocks reached (shown together, once Pip has hatched) and a beaten raid
 * monster. Raids open at fledgling, like traits.
 */
export function freshReveals(events: readonly PipEvent[], now: number, state: PipState, level: number, cfg: MomentConfig): Reveal[] {
  const out: Reveal[] = [];
  if (state.stage !== 'egg') {
    const ids = pendingUnlocks(level, events, cfg.unlocks).map((u) => u.id);
    if (ids.length > 0) out.push({ kind: 'unlock', ids });
  }
  const raid = raidState(events, now, cfg.rules, cfg.raids, state.stageAt.fledgling);
  if (raid?.beaten && raid.beatenOn) out.push({ kind: 'raid', raidId: raid.raid.id, weekend: raid.beatenOn });
  return out;
}

/** The event that marks a reveal as shown. */
export function revealEvent(r: Reveal, rules: Rules) {
  switch (r.kind) {
    case 'stage':
      return { type: 'stage_reached', stage: r.stage } as const;
    case 'trait':
      return { type: 'trait_unlocked', traitId: r.traitId } as const;
    case 'species':
      return { type: 'species_revealed', species: r.species } as const;
    case 'loot':
      return { type: 'loot_found', lootId: r.lootId } as const;
    case 'unlock':
      return { type: 'feature_unlocked', ids: r.ids } as const;
    case 'raid':
      return { type: 'raid_won', raidId: r.raidId, weekend: r.weekend, xp: rules.raids.xp } as const;
  }
}
