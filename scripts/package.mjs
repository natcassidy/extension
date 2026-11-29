// After `vite build`: stamps the package.json version into dist/manifest.json,
// checks the unpacked extension is complete, and zips it into release/ when
// the `zip` tool is available.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const manifestPath = join(dist, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.version = pkg.version;
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const required = [
  manifest.chrome_url_overrides.newtab,
  manifest.options_ui.page,
  manifest.background.service_worker,
  ...manifest.web_accessible_resources.flatMap((w) => w.resources),
  ...Object.values(manifest.icons),
  'fonts/vt323-latin-400-normal.woff2',
  'fonts/pixelify-sans-latin-700-normal.woff2',
];
const missing = required.filter((f) => !existsSync(join(dist, f)));
if (missing.length) {
  console.error(`dist/ is missing: ${missing.join(', ')}`);
  process.exit(1);
}

console.log(`Unpacked extension ready in dist/ (v${pkg.version}). Load it at chrome://extensions with "Load unpacked".`);

try {
  mkdirSync(join(root, 'release'), { recursive: true });
  const zip = join(root, 'release', `pip-${pkg.version}.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qr', zip, '.'], { cwd: dist });
  console.log(`Zipped: release/pip-${pkg.version}.zip`);
} catch {
  console.log('(zip not available; skipped the .zip)');
}
