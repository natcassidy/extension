// Loads content data files at build time. Adding a card file under
// content/cards/ needs no code change: the glob picks it up.
import rulesJson from '../../content/rules.json';
import skillsJson from '../../content/skills.json';
import traitsJson from '../../content/traits.json';
import linesJson from '../../content/lines.json';
import examJson from '../../content/exam.json';
import speciesJson from '../../content/species.json';
import lootJson from '../../content/loot.json';
import questsJson from '../../content/quests.json';
import bossesJson from '../../content/bosses.json';
import raidsJson from '../../content/raids.json';
import unlocksJson from '../../content/unlocks.json';
import type {
  BossInfo,
  Card,
  DailyQuestInfo,
  ExamInfo,
  Lines,
  PaletteLoot,
  RaidInfo,
  UnlockInfo,
  Rules,
  SkillInfo,
  SpeciesInfo,
  Trait,
  VoiceLines,
} from './schema.ts';

const cardModules = import.meta.glob<{ cards: Card[] }>('../../content/cards/*.json', {
  eager: true,
  import: 'default',
});

/** Fills in schema defaults the JSON may leave out. */
function withDefaults(c: Card): Card {
  const out = { ...c, tags: c.tags ?? [] };
  if (c.sql) out.sql = { ...c.sql, starter: c.sql.starter ?? '', ordered: c.sql.ordered ?? false };
  return out;
}

export const cards: Card[] = Object.keys(cardModules)
  .sort()
  .flatMap((k) => cardModules[k]!.cards.map(withDefaults));
export const cardById = new Map(cards.map((c) => [c.id, c]));

export const rules = rulesJson as Rules;
export const skills = skillsJson.skills as SkillInfo[];
export const skillInfo = Object.fromEntries(skills.map((s) => [s.id, s])) as Record<SkillInfo['id'], SkillInfo>;

export const traits = traitsJson.traits as Trait[];
export const traitById = new Map(traits.map((t) => [t.id, t]));
export const lines = linesJson.lines as Lines;
export const voiceLines = ((linesJson as { voices?: unknown }).voices ?? {}) as VoiceLines;
export const exam = examJson as ExamInfo;
export const species = speciesJson.species as SpeciesInfo[];
export const speciesById = new Map(species.map((s) => [s.id, s]));
export const palettes = lootJson.palettes as PaletteLoot[];
export const paletteById = new Map(palettes.map((p) => [p.id, p]));
export const dailyQuestPool = questsJson.quests as DailyQuestInfo[];
export const bosses = (bossesJson.bosses as BossInfo[]).map((b) => ({ ...b, byDomain: b.byDomain ?? false }));
export const bossById = new Map(bosses.map((b) => [b.id, b]));

export const raids = raidsJson.raids as RaidInfo[];
export const raidById = new Map(raids.map((r) => [r.id, r]));
export const unlocks = unlocksJson.unlocks as UnlockInfo[];

/** Everything the Pip engine needs. */
export const pipConfig = { rules, traits, species, palettes: palettes.map((p) => p.id) };
