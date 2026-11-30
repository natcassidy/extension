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

/**
 * Answers whatever card is showing, so the run doesn't depend on which card
 * the scheduler deals: a choice card by pressing 1, a typed card by typing,
 * a live code card by running the starter and revealing the solution. A
 * longer card offered after a win is waved away with Escape (no rep).
 */
async function answerAny(page) {
  for (let guard = 0; guard < 5; guard++) {
    if (await page.getByTestId('boss-offer').count()) {
      await page.getByTestId('boss-decline').click();
      await page.getByTestId('card').waitFor();
      continue;
    }
    if (await page.getByTestId('offer').count()) {
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('Escape');
      await page.getByTestId('card').waitFor();
      continue;
    }
    const kind = await page.getByTestId('card').getAttribute('data-kind');
    if (kind === 'choice') {
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      if (await page.getByTestId('think').count()) await page.keyboard.press(' '); // think first: show the answers
      await page.keyboard.press('1');
    } else if (kind === 'line') {
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('1');
    } else if (kind === 'sort') {
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      for (let i = 0; i < 12 && (await page.getByTestId('sort-item').count()); i++) await page.keyboard.press('1');
    } else if (kind === 'typed') {
      await page.getByTestId('typed-input').fill('not it');
      await page.getByTestId('typed-input').press('Enter');
    } else if (kind === 'craft') {
      await page.getByTestId('tile-1').click();
      await page.getByTestId('craft-check').click();
    } else if (kind === 'sql' || kind === 'js') {
      if (kind === 'sql') await page.getByTestId('editor').fill('SELECT 1');
      await page.getByTestId('run').click();
      await page.getByTestId('reveal').click({ timeout: 20000 });
    } else {
      await page.getByTestId('skip').click();
      continue;
    }
    await page.getByTestId('toast').waitFor({ timeout: 2000 });
    return kind;
  }
  throw new Error('could not answer a card');
}

try {
  const page = await context.newPage();
  globalThis.pipPage = page;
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
  if ((await card.getAttribute('data-kind')) === 'choice') assert.ok(n >= 2 && n <= 4, `expected 2-4 choices, got ${n}`);
  const xpBefore = Number((await page.getByTestId('xp').textContent()).replace(/,/g, ''));

  // Press 1 whichever choice it is (or type, on a typed card): right or wrong,
  // both give feedback and XP.
  const firstKind = await answerAny(page);
  step(`answering the first card (${firstKind}) shows feedback`);

  await page.waitForTimeout(450); // let the XP ticker finish
  const xpAfter = Number((await page.getByTestId('xp').textContent()).replace(/,/g, ''));
  assert.ok(xpAfter > xpBefore, `XP should rise (was ${xpBefore}, now ${xpAfter})`);
  step(`XP ticked up ${xpBefore} → ${xpAfter}`);
  assert.equal(await page.getByTestId('reps').textContent(), '1');
  if (firstKind === 'choice') assert.ok(await page.locator('[data-correct="true"]').count(), 'correct answer is highlighted');
  assert.ok((await page.locator('.explain').textContent()).length > 10, 'explanation shown');
  step('answer shown, explanation shown');

  await page.keyboard.press('Enter');
  await page.waitForFunction((id) => document.querySelector('[data-testid="card"]')?.getAttribute('data-card-id') !== id, firstId);
  assert.equal(await page.getByTestId('toast').count(), 0);
  step('Enter deals the next card');

  const secondId = await card.getAttribute('data-card-id');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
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

  // ---------- Stage 2: Pip hatches, grows and earns traits ----------
  const shot = async (name) => {
    if (!process.env.PIP_SHOTS) return;
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(process.env.PIP_SHOTS, `${name}.png`) });
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('chrome://newtab/');
  await card.waitFor();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await shot('1-egg');
  // One rep so far; four more cards hatch the egg.
  for (let i = 0; i < 4; i++) {
    await answerAny(page);
    await page.getByTestId('next').click();
    if (i < 3) await page.getByTestId('toast').waitFor({ state: 'detached' });
  }
  await page.getByTestId('reveal').waitFor({ timeout: 2000 });
  assert.equal(await page.getByTestId('reveal').getAttribute('data-reveal'), 'hatchling');
  await page.waitForTimeout(400);
  await shot('2-hatching');
  await page.waitForTimeout(1800);
  assert.equal(await page.getByTestId('pip').getAttribute('data-stage'), 'hatchling');
  await shot('3-hatched');
  await page.keyboard.press('Enter');
  step('the egg hatches after 5 cards, with a reveal moment');

  // ---------- Stage 5: onboarding right after the hatch ----------
  // (Level 2 may open typed answers first: a small "something new" reveal.)
  await page.getByTestId('onboarding').or(page.getByTestId('reveal')).first().waitFor();
  for (let i = 0; i < 5 && (await page.getByTestId('reveal').count()); i++) {
    assert.equal(await page.getByTestId('reveal').getAttribute('data-kind'), 'unlock');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  await page.getByTestId('onboarding').waitFor();
  await shot('3b-onboarding');
  await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid')?.startsWith('goal-'));
  await page.keyboard.press('3'); // SQL is the third skill
  await page.getByTestId('ob-done').waitFor();
  assert.match(await page.getByTestId('ob-done').textContent(), /NOT NOW/);
  await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'ob-done');
  await page.keyboard.press('Enter');
  await card.waitFor();
  assert.equal(await page.getByTestId('stage').textContent(), 'HATCHLING');
  const ob = await page.evaluate(() => chrome.storage.local.get('settings').then((g) => g.settings));
  assert.equal(ob.onboarded, true);
  assert.equal(ob.priority.sql, 'main');
  assert.equal(ob.priority.aws, 'steady');
  assert.equal(ob.toll.enabled, false);
  // Gradual unlocks: a new install doesn't show every screen at once.
  assert.equal(await page.getByTestId('teach-button').count(), 0, 'TEACH waits for level 8');
  step('after the hatch, two quick questions (main goal, toll) with keyboard defaults; screens open gradually');

  // Seed enough past progress to reach Fledgling with traits, then reload.
  await page.evaluate(
    () =>
      new Promise((done) => {
        const req = indexedDB.open('pip');
        req.onsuccess = () => {
          const tx = req.result.transaction('events', 'readwrite');
          const store = tx.objectStore('events');
          const start = Date.now() - 3 * 24 * 3600e3;
          for (let i = 0; i < 120; i++) {
            const skill = i % 2 ? 'sql' : 'french';
            store.add({ v: 1, ts: start + i * 60e3, type: 'card_answered', cardId: `${skill}-seed`, skill, difficulty: 1, correct: true, choice: 0, ms: 3000 });
          }
          tx.oncomplete = () => {
            req.result.close();
            done();
          };
        };
      }),
  );
  await page.reload();
  // The session is still warm (a win just now), so a longer card may be offered first.
  await card.or(page.getByTestId('offer')).first().waitFor();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  assert.ok(await page.getByTestId('speech').count(), 'Pip says something (or naps) once hatched');
  await answerAny(page);
  await page.getByTestId('next').click();
  await page.getByTestId('reveal').waitFor();
  assert.equal(await page.getByTestId('reveal').getAttribute('data-reveal'), 'fledgling');
  await page.waitForTimeout(1400);
  await page.keyboard.press('Enter');
  const revealed = [];
  const kinds = [];
  for (let i = 0; i < 30 && (await page.getByTestId('reveal').count()); i++) {
    const kindOf = await page.getByTestId('reveal').getAttribute('data-kind');
    kinds.push(kindOf);
    if (kindOf === 'unlock') await shot('4b-unlock-reveal');
    if (kindOf === 'trait') revealed.push(await page.getByTestId('reveal').getAttribute('data-reveal'));
    if (i === 0) await shot('4-trait-reveal');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  if (await page.getByTestId('boss-offer').count()) await page.getByTestId('boss-decline').click();
  // Trait reveals come in paced moments: a few now, the rest in a few days.
  assert.ok(revealed.length >= 1 && revealed.length <= 3 + 2, `one paced moment of traits (got ${revealed})`);
  assert.ok(kinds.includes('unlock'), `levelling up shows what's new (got ${kinds})`);
  await card.waitFor();
  assert.equal(await page.getByTestId('stage').textContent(), 'FLEDGLING');
  await shot('5-fledgling');
  step(`Pip grows into a fledgling and reveals its traits: ${revealed.join(', ')}`);

  await page.getByTestId('journal-button').click();
  await page.getByTestId('journal').waitFor();
  assert.ok(await page.getByTestId('trait-tidy').evaluate((el) => el.classList.contains('found')));
  assert.ok(await page.getByTestId('trait-caffeinated').evaluate((el) => el.classList.contains('locked')));
  await shot('6-journal');
  await page.keyboard.press('Escape');
  await page.getByTestId('journal').waitFor({ state: 'detached' });
  step('the Field Journal lists found and locked traits, and Escape closes it');

  // ---------- Stage 5: accessibility basics ----------
  const a11y = await page.evaluate(() => {
    const problems = [];
    const nameOf = (el) =>
      (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim() ||
      (el.id && document.querySelector(`label[for="${el.id}"]`)?.textContent?.trim()) ||
      el.closest('label')?.textContent?.trim() ||
      el.getAttribute('placeholder');
    for (const el of document.querySelectorAll('button, a[href], input, select, textarea')) {
      if (el.type === 'hidden' || el.closest('[aria-hidden="true"]')) continue;
      if (!nameOf(el)) problems.push(`no name: ${el.outerHTML.slice(0, 80)}`);
    }
    for (const c of document.querySelectorAll('canvas')) {
      if (c.getAttribute('aria-hidden') !== 'true' && !c.getAttribute('aria-label')) problems.push(`canvas without a label: ${c.outerHTML.slice(0, 80)}`);
    }
    if (!document.querySelector('[aria-live]')) problems.push('no live region');
    if (document.documentElement.lang !== 'en') problems.push('page language not set');
    return problems;
  });
  assert.deepEqual(a11y, [], a11y.join('\n'));
  step('accessibility basics: every control has a name, every picture a label, and there is a live region');

  // ---------- Stage 5: keys, teach, raids log ----------
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  await page.getByTestId('keys').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-testid="keys"]')?.contains(document.activeElement));
  await page.keyboard.press('Escape');
  await page.getByTestId('keys').waitFor({ state: 'detached' });
  step('"?" lists the keys, Escape closes it');

  await page.getByTestId('teach-button').click();
  await page.getByTestId('teach').waitFor();
  await page.getByTestId('teach-save').click();
  await page.locator('.teach-errors').waitFor();
  await page.getByTestId('teach-skill').selectOption('sql');
  await page.getByTestId('teach-prompt').fill('Which clause filters groups after GROUP BY?');
  await page.getByTestId('teach-choice-1').fill('WHERE');
  await page.getByTestId('teach-choice-2').fill('HAVING');
  await page.locator('input[name="teach-answer"]').nth(1).check();
  await page.getByTestId('teach-explanation').fill('HAVING filters groups; WHERE filters rows before grouping.');
  await page.getByTestId('teach-save').click();
  await page.getByTestId('teach-list').waitFor();
  assert.match(await page.getByTestId('teach-list').textContent(), /filters groups/);
  await shot('6b-teach');
  await page.keyboard.press('Escape');
  await page.getByTestId('teach').waitFor({ state: 'detached' });
  const mine = await page.evaluate(() =>
    new Promise((done) => {
      const req = indexedDB.open('pip');
      req.onsuccess = () => {
        const all = req.result.transaction('events').objectStore('events').getAll();
        all.onsuccess = () => done(all.result.filter((e) => e.type === 'card_made').map((e) => e.card.id));
      };
    }),
  );
  assert.equal(mine.length, 1);
  await page.goto(`chrome-extension://${extId}/newtab.html#card=${mine[0]}`);
  await card.waitFor();
  assert.equal(await card.getAttribute('data-card-id'), mine[0]);
  assert.ok(await page.locator('.mine-tag').count(), 'your own card is labelled YOURS');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  if (await page.getByTestId('think').count()) await page.keyboard.press(' '); // think first
  await page.keyboard.press('1');
  await page.getByTestId('toast').waitFor();
  step('Teach Pip: a card you write is checked, saved, dealt and labelled YOURS');

  // ---------- Stage 3: live code, typed answers, exam focus, research ----------
  const openCard = async (id) => {
    await page.goto(`chrome-extension://${extId}/newtab.html#card=${id}`);
    await page.getByTestId('card').waitFor();
    assert.equal(await page.getByTestId("card").getAttribute("data-card-id"), id, `opened ${page.url()}`);
  };
  const editor = page.getByTestId('editor');

  await openCard('sql-live-never-ordered');
  const terminal = page.getByTestId('terminal');
  await editor.fill('.schema orders');
  await editor.press('Enter');
  await terminal.locator('.t-out', { hasText: 'CREATE TABLE orders' }).waitFor({ timeout: 20000 });
  await editor.fill('SELECT name FROM customers');
  await editor.press('Enter');
  await terminal.locator('.t-miss').waitFor({ timeout: 20000 });
  assert.match(await terminal.locator('.t-miss').textContent(), /Expected 1 row, got 12/);
  assert.match(await terminal.textContent(), /12 rows/, 'prints the result as a table');
  await editor.press('ArrowUp');
  assert.equal(await editor.inputValue(), 'SELECT name FROM customers', '↑ recalls the last command');
  await shot('7-sql-terminal-miss');
  await editor.fill('SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders)');
  await editor.press('Enter');
  await page.getByTestId('toast').waitFor({ timeout: 5000 });
  assert.ok(await terminal.locator('.t-ok').count(), 'the mission result is marked');
  await shot('8-sql-terminal-pass');
  step('SQL terminal: .schema reads the real tables, a near miss explains itself, ↑ recalls, the mission result feeds Pip');

  await openCard('math-live-gcd');
  await page.getByTestId('run').click();
  await page.getByTestId('check-message').waitFor({ timeout: 10000 });
  assert.match(await page.getByTestId('check-message').textContent(), /0 of 5 tests pass/);
  await editor.fill('function gcd(a, b) {\n  while (true) {}\n}');
  await page.getByTestId('run').click();
  await page.locator('.run-error', { hasText: 'Stopped after 2 seconds' }).waitFor({ timeout: 6000 });
  await editor.fill('function gcd(a, b) {\n  return b === 0 ? a : gcd(b, a % b);\n}');
  await page.getByTestId('run').click();
  await page.getByTestId('toast').waitFor({ timeout: 6000 });
  assert.match(await page.getByTestId('check-message').textContent(), /5 of 5 tests pass/);
  await shot('9-live-js');
  step('live JavaScript: runs in the sandbox, an endless loop is stopped after 2 s, passing tests feed Pip');

  await openCard('java-fill-merge');
  await page.getByTestId('typed-input').fill('merge');
  await page.getByTestId('typed-input').press('Enter');
  await page.getByTestId('toast').waitFor();
  assert.match(await page.getByTestId('toast').textContent(), /XP/);
  assert.ok(await page.locator('.typed-input.correct').count(), 'typed answer marked right');
  step('typed answers are checked (Java fill-in)');

  await openCard('java-tomap-duplicate');
  await page.getByTestId('typed-input').fill('IllegalStateException');
  await page.getByTestId('typed-input').press('Enter');
  await page.getByTestId('toast').waitFor();
  assert.ok(await page.locator('.typed-input.correct').count(), 'predicted output marked right');
  step('what does this print: the output is typed, not picked');

  await openCard('aws-guardduty');
  await page.getByTestId('typed-input').fill('Gaurdduty');
  await page.getByTestId('typed-input').press('Enter');
  await page.getByTestId('toast').waitFor();
  assert.match(await page.getByTestId('toast').textContent(), /SPELLED: Amazon GuardDuty/);
  step('name it: a near-miss spelling counts and shows the right spelling');

  await openCard('java-bug-off-by-one');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('3');
  await page.getByTestId('toast').waitFor();
  assert.equal(await page.locator('.code-line.correct').count(), 1);
  assert.equal(await page.locator('.code-line.wrong').count(), 0);
  await shot('9a-click-the-line');
  step('click the line: pressing a line number picks it, the faulty line turns green');

  await openCard('sql-rows-collapse');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  for (const k of ['1', '2', '2', '1', '2', '1']) await page.keyboard.press(k);
  await page.getByTestId('toast').waitFor();
  assert.match(await page.getByTestId('toast').textContent(), /6\/6 SORTED/);
  step('sort it: one keypress per item, all six sorted');

  await openCard('java-pick-lru-cache');
  await page.getByTestId('think').waitFor();
  assert.equal(await page.locator('[data-testid^="choice-"]').count(), 0, 'options hidden while thinking');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press(' ');
  await page.getByTestId('choice-1').waitFor();
  step('think first: a choice card mid-session hides its options until Space');

  await openCard('french-listen-heure');
  assert.match(await page.getByTestId('speak-text').textContent(), /Listen first|“/);
  await page.getByTestId('typed-input').fill('Il est quelle heure');
  await page.getByTestId('typed-input').press('Enter');
  await page.getByTestId('toast').waitFor();
  assert.ok(await page.locator('.typed-input.correct').count(), 'dictation ignores the missing question mark');
  step('listening cards hide the French text until answered, and dictation is typed');

  await page.getByTestId('exam-button').click();
  await page.getByTestId('exam').waitFor();
  assert.equal(await page.locator('[data-testid^="domain-"]').count(), 4);
  await shot('10-exam');
  await page.keyboard.press('Escape');
  await page.getByTestId('exam').waitFor({ state: 'detached' });
  step('Exam focus shows readiness for the four exam domains');

  await page.getByTestId('research-button').click();
  await page.getByTestId('research').waitFor();
  await page.getByTestId('video-topic').fill('Test video');
  await page.getByTestId('add-video').click();
  await page.getByTestId('video').waitFor();
  await page.getByTestId('question-text').fill('When did it begin?');
  await page.getByTestId('add-question').click();
  await page.locator('.questions li').waitFor();
  assert.match(await page.getByTestId('video').textContent(), /0 of 5 quests done/);
  await shot('11-research');
  await page.keyboard.press('Escape');
  step('research inbox: add a video and a question; quests are counted');

  // ---------- Stage 4: the game layer ----------
  await openCard('aws-craft-fan-out');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await page.getByTestId('toast').waitFor();
  assert.match(await page.getByTestId('toast').textContent(), /BUILT IT/);
  assert.equal(await page.locator('.tile.correct').count(), 2);
  await shot('12-craft');
  step('craft an architecture: number keys pick tiles, Enter builds, the right set feeds Pip');

  await page.getByTestId('life-reading').click();
  await page.getByTestId('life-note').fill('Two chapters of a novel');
  await page.getByTestId('life-log').click();
  await page.waitForFunction(() => document.querySelector('[data-berry="reading"] .count')?.textContent === '1');
  step('a life win is logged with a note and Pip gets a berry');

  assert.ok(await page.getByTestId('combo-meter').count());
  assert.equal(await page.locator('[data-testid^="quest-"]').count(), 3);
  step('the combo meter and three daily quests are on the page');

  await page.getByTestId('wardrobe-button').click();
  await page.getByTestId('wardrobe').waitFor();
  const none = page.locator('[data-testid^="w-"][data-testid$="-none"]').first();
  const noneId = await none.getAttribute('data-testid');
  await none.click();
  await page.waitForFunction((id) => document.querySelector(`[data-testid="${id}"]`)?.getAttribute('aria-checked') === 'true', noneId);
  await page.getByTestId(noneId.replace(/-none$/, '-auto')).click();
  await shot('13-wardrobe');
  await page.keyboard.press('Escape');
  await page.getByTestId('wardrobe').waitFor({ state: 'detached' });
  await page.getByTestId('journal-button').click();
  await page.getByTestId('journal').waitFor();
  assert.match(await page.getByTestId('found-count').textContent(), /\/ 107 traits found/);
  assert.equal(await page.locator('[data-testid^="species-"]').count(), 7);
  assert.equal(await page.locator('[data-testid="raid-log"] li').count(), 12);
  await shot('14-journal-v2');
  await page.keyboard.press('Escape');
  step('wardrobe picks per slot; the journal lists all 107 traits, 7 species and the 12 raid monsters');

  await page.getByTestId('exam-button').click();
  await page.getByTestId('practice').click();
  await page.getByTestId('boss-progress').waitFor();
  assert.match(await page.getByTestId('boss-progress').textContent(), /BOSS 1\/20/);
  await shot('15-boss');
  for (let i = 0; i < 20; i++) {
    await page.getByTestId('skip').click();
    if (i < 19) await page.waitForFunction((n) => document.querySelector('[data-testid="boss-progress"]')?.textContent?.includes(`${n}/20`), i + 2);
  }
  await page.getByTestId('boss-result').waitFor();
  assert.equal(await page.getByTestId('boss-result').getAttribute('data-won'), 'false');
  await page.getByTestId('boss-continue').click();
  await page.getByTestId('card').or(page.getByTestId('reveal')).first().waitFor();
  step('the AWS practice exam runs as a 20-card boss and ends with a no-penalty result');

  // The toll. Reddit itself is stubbed so the test never touches the network.
  await context.route(/^https?:\/\/([a-z0-9-]+\.)*reddit\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub reddit</title><h1>stub reddit</h1>' }),
  );
  await page.goto('https://www.reddit.com/r/learnprogramming/');
  assert.match(await page.title(), /stub reddit/, 'toll off by default: Reddit opens normally');
  await page.goto(`chrome-extension://${extId}/options.html`);
  await page.getByTestId('toll-enabled').check();
  await page.getByText('Saved.').waitFor();
  const tollUrl = new RegExp(`^chrome-extension://${extId}/toll\\.html#https://www\\.reddit\\.com/r/learnprogramming/`);
  for (let i = 0; i < 50; i++) {
    const n = await page.evaluate(() => chrome.declarativeNetRequest.getDynamicRules().then((r) => r.length));
    if (n > 0) break;
    await page.waitForTimeout(50);
  }
  await page.goto('https://www.reddit.com/r/learnprogramming/');
  await page.waitForURL(tollUrl);
  await page.getByTestId('card').waitFor();
  await shot('16-toll');
  step('with the toll on, Reddit redirects to the toll page with one card');

  await page.getByTestId('skip-anyway').click();
  await page.waitForURL(/^https:\/\/www\.reddit\.com\/r\/learnprogramming\//);
  assert.match(await page.title(), /stub reddit/);
  step('"skip anyway" goes straight through, no card needed');

  await page.goto('https://old.reddit.com/');
  assert.match(await page.title(), /stub reddit/, 'the pass covers subdomains too');
  await page.goto(`chrome-extension://${extId}/options.html`);
  await page.evaluate(async () => {
    const r = await chrome.declarativeNetRequest.getSessionRules();
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: r.map((x) => x.id) });
  });
  await page.goto('https://www.reddit.com/');
  await page.waitForURL(/toll\.html/);
  await page.getByTestId('card').waitFor();
  const kind = await page.getByTestId('card').getAttribute('data-kind');
  if (kind === 'choice' || kind === 'line') await page.keyboard.press('1');
  else if (kind === 'sort') {
    for (let i = 0; i < 12 && (await page.getByTestId('sort-item').count()); i++) await page.keyboard.press('1');
  } else if (kind === 'craft') {
    await page.getByTestId('tile-1').click();
    await page.getByTestId('craft-check').click();
  } else {
    await page.getByTestId('typed-input').fill('x');
    await page.getByTestId('typed-input').press('Enter');
  }
  await page.getByTestId('bank-toast').waitFor();
  assert.ok(Number(await page.getByTestId('bank-balance').textContent().then((t) => t.split(' ')[0])) >= 1);
  await page.getByTestId('toll-go').click();
  await page.waitForURL(/^https:\/\/www\.reddit\.com\//);
  assert.match(await page.title(), /stub reddit/);
  step('a card at the toll banks minutes; spending them opens Reddit');

  // ---------- Stage 5: settings for night, motion; import ----------
  await page.goto(`chrome-extension://${extId}/options.html`);
  await page.getByText('Always', { exact: true }).click();
  await page.getByTestId('motion-reduce').check();
  await page.getByText('Saved.').waitFor();
  await page.goto('chrome://newtab/');
  // Whatever is up first (a card, an offer after the toll card's win, or a reveal) is fine here.
  await page.locator('.card-panel').first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.night), 'on');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'reduce');
  await shot('17-night');
  step('night mode and reduced motion follow Settings');

  await page.goto(`chrome-extension://${extId}/options.html`);
  page.once('dialog', (d) => d.accept());
  await page.getByTestId('import-file').setInputFiles(path);
  await page.getByText(/^Imported \d+ events/).waitFor();
  const after = await page.evaluate(() =>
    new Promise((done) => {
      const req = indexedDB.open('pip');
      req.onsuccess = () => {
        const all = req.result.transaction('events').objectStore('events').getAll();
        all.onsuccess = () => done(all.result.length);
      };
    }),
  );
  assert.equal(after, data.events.length, 'the import replaced the log with the exported one');
  await page.goto('chrome://newtab/');
  await page.locator('.card-panel').first().waitFor();
  assert.equal(await page.getByTestId('stage').textContent(), 'EGG');
  step('importing an export replaces the log (after asking), and Pip follows it');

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
  if (process.env.PIP_FAIL_SHOT) await globalThis.pipPage?.screenshot({ path: process.env.PIP_FAIL_SHOT }).catch(() => {});
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}

if (failed) process.exit(1);
console.log('E2E passed.');
