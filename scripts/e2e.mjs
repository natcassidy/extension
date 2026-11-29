// End-to-end check of the built extension in real Chromium.
// Usage: npm run build && npm run test:e2e
// Needs the `playwright` package (preinstalled in the dev container; in CI it
// is installed globally) and a Chromium build that supports extensions.
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const dist = resolve(import.meta.dirname, '..', 'dist');
const profile = mkdtempSync(join(tmpdir(), 'pip-e2e-'));
const FIRST_PAINT_BUDGET_MS = 150;

const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
});

const step = (msg) => console.log(`  ✓ ${msg}`);
let failed = false;

try {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('chrome://newtab/');
  const card = page.getByTestId('card');
  await card.waitFor({ timeout: 5000 });
  step('new tab is overridden and a card is face up');

  const firstId = await card.getAttribute('data-card-id');
  assert.ok(firstId);

  // Keyboard: answer with the key of the correct choice.
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  const choices = page.locator('[data-testid^="choice-"]');
  const n = await choices.count();
  assert.ok(n >= 2 && n <= 4, `expected 2-4 choices, got ${n}`);
  const xpBefore = Number((await page.getByTestId('xp').textContent()).replace(/,/g, ''));

  // Press 1 whichever choice it is: right or wrong, both give feedback and XP.
  await page.keyboard.press('1');
  await page.getByTestId('toast').waitFor({ timeout: 1000 });
  step('pressing 1 answers the card and shows feedback');

  await page.waitForTimeout(450); // let the XP ticker finish
  const xpAfter = Number((await page.getByTestId('xp').textContent()).replace(/,/g, ''));
  assert.ok(xpAfter > xpBefore, `XP should rise (was ${xpBefore}, now ${xpAfter})`);
  step(`XP ticked up ${xpBefore} → ${xpAfter}`);
  assert.equal(await page.getByTestId('reps').textContent(), '1');
  assert.ok(await page.locator('[data-correct="true"]').count(), 'correct answer is highlighted');
  assert.ok((await page.locator('.explain').textContent()).length > 10, 'explanation shown');
  step('correct answer highlighted, explanation shown');

  await page.keyboard.press('Enter');
  await page.waitForFunction((id) => document.querySelector('[data-testid="card"]')?.getAttribute('data-card-id') !== id, firstId);
  assert.equal(await page.getByTestId('toast').count(), 0);
  step('Enter deals the next card');

  const secondId = await card.getAttribute('data-card-id');
  await page.keyboard.press('Escape');
  await page.waitForFunction((id) => document.querySelector('[data-testid="card"]')?.getAttribute('data-card-id') !== id, secondId);
  step('Escape skips to a different card');

  // Saving is async (feedback comes first), so wait until both events are in
  // IndexedDB before reloading; otherwise the reload can cut off the last write.
  const storedCount = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          const req = indexedDB.open('pip');
          req.onsuccess = () => {
            const count = req.result.transaction('events').objectStore('events').count();
            count.onsuccess = () => {
              req.result.close();
              done(count.result);
            };
          };
        }),
    );
  for (let i = 0; i < 50 && (await storedCount()) < 2; i++) await page.waitForTimeout(20);
  assert.equal(await storedCount(), 2, 'both events are saved');

  // Persistence: reload and the rep is still there (computed from IndexedDB events).
  await page.reload();
  await card.waitFor();
  assert.equal(await page.getByTestId('reps').textContent(), '1');
  const seenAfterReload = await card.getAttribute('data-card-id');
  assert.notEqual(seenAfterReload, firstId, 'no repeats within a session, even after reload');
  assert.notEqual(seenAfterReload, secondId, 'skipped card is not dealt again in the same session');
  step('events persist across reloads; no repeats within the session');

  // Open fresh new tabs in the running browser, as a user would, and read
  // first contentful paint and the time the card is ready.
  const fcps = [];
  const readies = [];
  for (let i = 0; i < 7; i++) {
    const tab = await context.newPage();
    await tab.goto('chrome://newtab/');
    await tab.getByTestId('card').waitFor();
    const t = await tab.evaluate(
      () =>
        new Promise((done) => {
          new PerformanceObserver((list, obs) => {
            const fcp = list.getEntries().find((e) => e.name === 'first-contentful-paint');
            if (fcp) {
              obs.disconnect();
              done({ fcp: fcp.startTime, ready: performance.getEntriesByName('pip-card-ready')[0]?.startTime ?? NaN });
            }
          }).observe({ type: 'paint', buffered: true });
        }),
    );
    fcps.push(t.fcp);
    readies.push(t.ready);
    await tab.close();
  }
  const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const median = med(fcps);
  console.log(`    new tabs: first paint ${fcps.map((f) => f.toFixed(0)).join(', ')} ms (median ${median.toFixed(0)}); card ready median ${med(readies).toFixed(0)} ms`);
  assert.ok(median < FIRST_PAINT_BUDGET_MS, `median first paint ${median.toFixed(0)} ms is over the ${FIRST_PAINT_BUDGET_MS} ms budget`);
  step(`first paint within budget (< ${FIRST_PAINT_BUDGET_MS} ms)`);

  // Settings page: change the dial, check it persists.
  const extId = await page.evaluate(() => chrome.runtime.id);
  await page.goto(`chrome-extension://${extId}/options.html`);
  await page.getByRole('radio', { name: /Treat/ }).first().check();
  await page.getByText('Saved.').waitFor();
  await page.reload();
  assert.ok(await page.getByRole('radio', { name: /Treat/ }).first().isChecked());
  step('settings page saves the priority dial');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'EXPORT JSON' }).click()]);
  const path = await download.path();
  const data = JSON.parse(require('node:fs').readFileSync(path, 'utf8'));
  assert.equal(data.app, 'pip');
  assert.equal(data.events.filter((e) => e.type === 'card_answered').length, 1);
  assert.equal(data.events.filter((e) => e.type === 'card_skipped').length, 1);
  step('export downloads a JSON file with the event log');

  assert.deepEqual(errors, [], `page errors: ${errors.join('; ')}`);
  step('no console errors');

  if (process.env.PIP_SCREENSHOT) {
    await page.goto('chrome://newtab/');
    await card.waitFor();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: process.env.PIP_SCREENSHOT, fullPage: true });
  }
} catch (err) {
  failed = true;
  console.error(err);
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}

if (failed) process.exit(1);
console.log('E2E passed.');
