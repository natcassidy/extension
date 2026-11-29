// Fetches every card's source link and reports any that don't answer 200.
// Needs network access, so it is not part of `npm run check`.
// Usage: npm run check-links [-- skill]   (e.g. -- aws)
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', 'content', 'cards');
const only = process.argv[2];
const urls = new Map<string, string[]>();
for (const f of readdirSync(root).filter((x) => x.endsWith('.json'))) {
  for (const c of JSON.parse(readFileSync(join(root, f), 'utf8')).cards as { id: string; skill: string; source: { url: string } }[]) {
    if (only && c.skill !== only) continue;
    const u = c.source.url;
    urls.set(u, [...(urls.get(u) ?? []), c.id]);
  }
}

async function status(url: string): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'pip-link-check' } });
      if (res.status === 200) {
        // docs.aws.amazon.com answers unknown pages with a soft redirect to a landing page.
        if (new URL(res.url).pathname !== new URL(url).pathname) return `redirected to ${res.url}`;
        return 'ok';
      }
      if (res.status !== 429 && res.status < 500) return `HTTP ${res.status}`;
    } catch (e) {
      if (attempt === 2) return `error ${(e as Error).message}`;
    }
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
  return 'gave up';
}

const list = [...urls.keys()];
const bad: string[] = [];
const queue = [...list];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let u = queue.shift(); u; u = queue.shift()) {
      const s = await status(u);
      if (s !== 'ok') bad.push(`${s}: ${u} (${urls.get(u)!.join(', ')})`);
    }
  }),
);
console.log(`Checked ${list.length} links.`);
if (bad.length) {
  console.error(`${bad.length} link(s) need a look:`);
  for (const b of bad.sort()) console.error(`  - ${b}`);
  process.exit(1);
}
console.log('All links answer 200.');
