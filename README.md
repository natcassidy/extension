# Pip

A Chrome extension that replaces the new tab with a pixel-art bird you feed by
answering tiny learning cards. See [`docs/BUILD_PLAN.md`](docs/BUILD_PLAN.md)
for the plan and [`CHANGELOG.md`](CHANGELOG.md) for what's in each build.

## Install the unpacked build

```bash
npm ci
```

```bash
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, choose **Load
unpacked** and pick the `dist/` folder. Open a new tab.

To update later: pull, run `npm run build` again, and press the reload icon on
Pip's card in `chrome://extensions`. Your progress is kept.

## Develop

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server (open `/newtab.html`; Chrome APIs fall back gracefully) |
| `npm run build` | Validate cards, build `dist/`, zip it into `release/` |
| `npm run check` | Lint, typecheck, validate cards, unit tests |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Loads `dist/` into Chromium with Playwright and plays a few cards |
| `npm run validate` | Validate every content file against the schema |
| `npm run check-java` | Run every Java "what does this print?" card on a local JDK (21 or later) and check its answer |
| `npm run check-links` | Fetch every card's source link and report any that don't answer 200 (needs network; on Node 22 behind a proxy, run with `NODE_USE_ENV_PROXY=1`) |
| `npm run icons` | Re-render the PNG icons from the egg sprite |
| `npm run simulate` | Feed the Pip engine 60 days of fake events and print growth, the balance targets per profile, traits and freshness (`-- --profile light`, `-- --seeds 10`, `-- --days 180`, `-- --half-life 14`, `-- --seed 3`) |
| `npm run sprites` | Render a contact sheet of every stage, pose, trait and look to `pip-preview.png` |

## Layout

- `content/` — cards (`content/cards/*.json`), skills, all 107 traits
  (`traits.json`, unlock conditions as data), species, loot palettes, daily
  quests and bosses (`species.json`, `loot.json`, `quests.json`,
  `bosses.json`), weekend raid monsters (`raids.json`), gradual unlocks by
  level (`unlocks.json`), Pip's lines and personality voices (`lines.json`) and
  tunable rules (`rules.json`: growth, hunger, moods, freshness, spaced
  repetition, card sizes, French levels, the card mix, combo, drop rates,
  habits, the toll's minute bank, reveal pacing), the AWS exam outline (`exam.json`)
  and the SQL datasets (`content/datasets/*.sql`). Add a card,
  a line or rebalance a trait by editing JSON; no code change needed. The
  schemas are in `src/content/schema.ts`.
- `src/engine/` — pure functions: event types, stats and XP from the event log,
  session and warm-up ramp, card picker, spaced repetition and weak spots
  (`schedule.ts`), exam focus (`exam.ts`), research quests (`research.ts`),
  the Pip engine (`pip.ts`: stage, species, hunger, mood, freshness, traits,
  loot, reveal pacing), habit counters (`habits.ts`), quests, bosses and the
  minute bank (`game.ts`), advent calendar, feathers, weekend raids and night
  mode (`seasonal.ts`), gradual unlocks (`unlocks.ts`), the weekly letter
  (`letter.ts`), your own cards (`userCards.ts`), line picking and the
  balancing simulator.
- How cards are answered: each card type maps to an answer kind in
  `src/content/constants.ts` (pick, typed, click the line, sort, SQL
  terminal, live JavaScript, craft). `content/checks/java-output.json` holds a
  runnable program for every Java output card, used by `npm run check-java`.
- `src/runners/` — the live code runners: SQLite in WebAssembly in a worker
  (`sqlWorker.ts`, `sql.ts`) and result comparison (`compare.ts`). The
  JavaScript runner lives in the sandboxed page `public/sandbox.js`.
  The SQL terminal around it is `src/ui/SqlTerminal.tsx`, with its pure
  parts (result tables, Tab completion, dot-commands) in
  `src/engine/terminal.ts`. Open `newtab.html#card=<card-id>` to preview any card.
- `src/storage/` — IndexedDB event log, settings in `chrome.storage.local`,
  saved-data migrations and upgrades (`migrate.ts`), export, import and the
  small Chrome sync backup (`backup.ts`). `tests/upgrade.test.ts` loads data
  shaped as every earlier version saved it.
- `src/toll/`, `src/background.ts`, `toll.html` — the Reddit toll:
  `declarativeNetRequest` redirect rules, passes that open the site for the
  banked minutes, and the toll page itself. Off by default.
- `src/sprites/` — palette and text-map sprites, layered canvas renderer, the
  bird for each stage with anchor points (`bird.ts`), trait art
  (`traitArt.ts`), adult species (`speciesArt.ts`), nest decorations
  (`nestArt.ts`), dusty/faded looks and palette swaps (`filters.ts`), raid
  monsters, the envelope and the advent gift (`raidArt.ts`).
- `src/ui/`, `src/options/` — the new tab and the settings page (Preact).
- `docs/research/` — research notes for each stage.
