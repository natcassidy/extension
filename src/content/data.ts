// Loads content data files at build time. Adding a card file under
// content/cards/ needs no code change: the glob picks it up.
import type { Card, Rules, SkillInfo } from './schema.ts';
import rulesJson from '../../content/rules.json';
import skillsJson from '../../content/skills.json';

const cardModules = import.meta.glob<{ cards: Card[] }>('../../content/cards/*.json', {
  eager: true,
  import: 'default',
});

export const cards: Card[] = Object.keys(cardModules)
  .sort()
  .flatMap((k) => cardModules[k]!.cards.map((c) => ({ ...c, tags: c.tags ?? [] })));

export const rules = rulesJson as Rules;
export const skills = skillsJson.skills as SkillInfo[];
export const skillInfo = Object.fromEntries(skills.map((s) => [s.id, s])) as Record<SkillInfo['id'], SkillInfo>;
