// Loads content data files at build time. Adding a card file under
// content/cards/ needs no code change: the glob picks it up.
import rulesJson from '../../content/rules.json';
import skillsJson from '../../content/skills.json';
import traitsJson from '../../content/traits.json';
import linesJson from '../../content/lines.json';
import examJson from '../../content/exam.json';
import type { Card, ExamInfo, Lines, Rules, SkillInfo, Trait } from './schema.ts';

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
export const exam = examJson as ExamInfo;
