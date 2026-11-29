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
| `npm run icons` | Re-render the PNG icons from the egg sprite |

## Layout

- `content/` — cards (`content/cards/*.json`), skills and tunable rules. Add a
  card by editing JSON; no code change needed. The schema is in
  `src/content/schema.ts`.
- `src/engine/` — pure functions: event types, stats and XP from the event log,
  session and warm-up ramp, card picker.
- `src/storage/` — IndexedDB event log, settings in `chrome.storage.local`.
- `src/sprites/` — palette and text-map sprites, layered canvas renderer.
- `src/ui/`, `src/options/` — the new tab and the settings page (Preact).
- `docs/research/` — research notes for each stage.
