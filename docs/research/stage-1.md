# Stage 1 research note

_Nov 29, 2026. Answers the four Stage 1 research questions in
[`BUILD_PLAN.md`](../BUILD_PLAN.md#stage-1-foundation-and-a-playable-core-loop)._

> **How this was checked.** The build container for this stage could not reach
> developer.chrome.com, preactjs.com or playwright.dev (blocked by its network
> policy), so the Chrome rules below come from prior knowledge of the
> documentation, not a fresh read. Each claim links the page it comes from;
> please spot-check the starred (★) ones before Stage 3 relies on them. What
> _was_ verified here: everything in "Measured in this build" was tested by
> loading the built extension into Chromium with Playwright.

## 1. Manifest V3 rules for new tab overrides, CSP and WebAssembly

**New tab override**

- An extension replaces the new tab with `"chrome_url_overrides": { "newtab": "newtab.html" }`.
  One extension can override at most one of the new tab, history or bookmarks
  pages, and if several installed extensions override the new tab, the most
  recently installed wins. Incognito windows never show the override.
  ([Override Chrome pages](https://developer.chrome.com/docs/extensions/develop/ui/override-chrome-pages))
- ★ Chrome gives keyboard focus to the address bar, not the page, when a new
  tab opens. The page can't take it back. So the "first move is one keypress"
  pillar holds only once the page has focus; the first move on a fresh tab is
  one **click** (on an answer). Clicking anywhere on the page also enables the
  1/2/3 keys. (Playwright can't reproduce address-bar focus, so this needs a
  check by hand on the installed build.) Worth knowing, not worth a hack: the known workarounds (opening a second tab
  and closing the first) are fragile and fight Chrome's own behaviour.
- The default search engine is reached through
  [`chrome.search.query({ text, disposition })`](https://developer.chrome.com/docs/extensions/reference/api/search)
  with the `"search"` permission. `disposition` is `CURRENT_TAB`, `NEW_TAB` or
  `NEW_WINDOW`. Pip uses it for the fallback search box and opens anything that
  looks like a URL directly.
- ★ Chrome Web Store policy: new-tab extensions fall under the
  [single purpose](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines)
  rule and the settings-override rules. The new tab must be the extension's
  clear purpose, and a search box must use the user's chosen search engine,
  which `chrome.search` does. Relevant only if publishing becomes a goal (open
  question in the plan).

**Content security policy**

- ★ MV3 extension pages run under a CSP of at least
  `script-src 'self'; object-src 'self'`. Pages can't load remote scripts, use
  `eval`/`new Function`, or run inline `<script>`. Only `'self'`, `'none'` and
  `'wasm-unsafe-eval'` may be added to `script-src`.
  ([Manifest: content_security_policy](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy),
  [Remote hosted code](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code))
- What this means for Pip: Vite already emits external module scripts, which
  fit the policy. Fonts are bundled, not loaded from Google Fonts. ESLint bans
  `eval`, implied eval and `new Function`. Inline `<style>` is fine (the policy
  does not restrict styles); the new tab uses one for its background colour so
  the page never flashes white.
- **Sandboxed pages** (`"sandbox": { "pages": [...] }`) run in a unique origin
  with their own, looser CSP and no extension APIs. That is the planned home
  for the Stage 3 JavaScript runner, together with a Web Worker and a timeout.

**WebAssembly**

- ★ WebAssembly compilation needs `'wasm-unsafe-eval'` in the
  `extension_pages` CSP (supported since Chrome 103). Stage 3 (sql.js) will set
  `"content_security_policy": { "extension_pages": "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';" }`
  and ship the `.wasm` file inside the extension, never from a CDN.
- Heavy things load after first paint (pillar 10), so sql.js will be a lazy
  `import()` from the card that needs it.

## 2. Framework for a tiny, fast new-tab bundle

| Option | Runtime size (min+gzip, approx.) | Notes |
| --- | --- | --- |
| **Preact** | ~4–5 kB | React-style components and hooks, no compiler step needed. ([preactjs.com](https://preactjs.com/)) |
| Svelte 5 | small, compiled | Very small output, but needs its compiler and its own file format. ([svelte.dev](https://svelte.dev/)) |
| Solid | ~7 kB | Fine-grained reactivity, JSX, small. ([solidjs.com](https://www.solidjs.com/)) |
| No framework | 0 kB | Smallest, but the card, settings and later journal/wardrobe screens would need a hand-rolled view layer. |

**Choice: Preact + TypeScript + Vite** (the plan's default). Plain JSX, plain
TypeScript, no Babel: Vite compiles the JSX itself. It is the most familiar
model for a Java developer reading the code later, and it is small enough
that the budget is set by content, not the framework.

Measured: the new tab ships about 22 kB gzipped of JavaScript in total
(Preact, the app and all 48 cards; the cards are the biggest part) plus 2 kB
of CSS. Zod is used only by the validator and tests; a check in this stage
caught it leaking into the bundle (133 kB) and it was moved out.

## 3. Pixel art pipeline

| Tool | Licence | Notes |
| --- | --- | --- |
| [Aseprite](https://www.aseprite.org/) | Paid; source-available EULA | The standard. CLI export: `--sheet`, `--data` (JSON), `--split-layers`. |
| [LibreSprite](https://libresprite.github.io/) | GPL-2.0 | Free fork of the last GPL Aseprite. Same file format and most CLI flags. |
| [Piskel](https://www.piskelapp.com/) ([source](https://github.com/piskelapp/piskel)) | Apache-2.0 | Runs in the browser; exports PNG sheets. Simple, fewer layer tools. |

**Decision for Stage 1: sprites are text maps in the code base**
(`src/sprites/sprites.ts`). One character per pixel, each character mapped to
one of the 16 palette colours, `.` for transparent. Reasons:

- **Palette swaps are free.** Shiny and seasonal looks (Stages 2 and 4) remap
  characters to colours; there is no image to re-export.
- **Layers stack by design.** The renderer draws a list of layers in a fixed
  order onto one canvas at a whole-number scale. Stage 1 already uses three
  layers: egg, crack overlay, nest in front.
- **Reviewable and testable.** Sprites diff in git, and unit tests check that
  every row has the right width, uses only palette colours, and that crack
  pixels land on the shell.
- **No paid tool needed** to change art.

**Proposed pipeline for Stage 2** (when the bird and traits arrive): draw in
LibreSprite or Aseprite on a shared 32×32 canvas with one layer per slot
(base, plumage, face, head, neck, held, floating, aura, tail, feet). Export
each layer as its own PNG strip with `--split-layers` plus the JSON frame
data, then a small script converts the PNG pixels back to text maps (failing
on any colour outside the palette). So artists can use a real tool, and the
app keeps the text maps. Anchor point: every layer shares the 32×32 frame, so
no per-layer offsets are needed.

**Rendering choice: Canvas 2D** (the plan asked to pick canvas or DOM layers).
One canvas per sprite group, `image-rendering: pixelated`, integer scale, and
`imageSmoothingEnabled = false`. It handles stacking, palette swaps and later
"dusty" and "faded" filters as pixel operations in one place. Animations that
move the whole sprite (wobble, hop) are CSS transforms on the canvas with
`steps()` timing so they stay frame-based.

## 4. Palette and fonts, tested for 4.5:1 contrast

**Palette: the 16 PICO-8 colours** (see [Lospec](https://lospec.com/palette-list/pico-8)),
which the Pixel Perch mockup was drawn with. A palette is a list of colour
values and is not itself copyrightable; it is credited in `CREDITS.md`. The
mockup used a few off-palette colours (food icons, `#111111` outlines); those
were redrawn in the 16 colours.

| | | | |
| --- | --- | --- | --- |
| `#000000` black | `#1D2B53` navy | `#7E2553` plum | `#008751` forest |
| `#AB5236` brown | `#5F574F` slate | `#C2C3C7` silver | `#FFF1E8` cream |
| `#FF004D` red | `#FFA300` orange | `#FFEC27` yellow | `#00E436` green |
| `#29ADFF` sky | `#83769C` lavender | `#FF77A8` pink | `#FFCCAA` peach |

**Contrast.** Every text/background pair the UI uses is listed in
`src/sprites/palette.ts` and a unit test fails if any drops below the
[WCAG 4.5:1 minimum](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html).
Current lowest: slate on cream, 6.41:1. Pairs to avoid for text: red, lavender
and forest on navy or black; anything light on sky or green.

| Text on background | Ratio | Used for |
| --- | --- | --- |
| black on cream | 19.0 | card and panel text |
| yellow on navy | 11.4 | logo, links on the page |
| cream on navy | 12.5 | header stats |
| yellow on black | 17.3 | card top bar, XP toast |
| sky on black | 8.5 | time estimate |
| black on green | 12.2 | correct answer |
| black on pink | 8.5 | wrong answer |
| slate on cream | 6.4 | secondary text |
| plum on cream | 8.4 | links in panels |

Correct and wrong answers differ in lightness and are also labelled for
screen readers, so colour is never the only signal.

**Fonts** (both [SIL Open Font License 1.1](https://openfontlicense.org/), bundled
as WOFF2 from the [Fontsource](https://fontsource.org/) packages, Latin subset):

- [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans): labels,
  buttons, the card prompt (bold, 26 px).
- [VT323](https://fonts.google.com/specimen/VT323): body text and code at 22 to
  24 px. VT323 runs small for its size, so body text sits well above the plan's
  18 px floor. The smallest body text is 17 to 18 px (pantry labels, source
  links); small key-cap labels use Pixelify at 14 px and are decorative.
- Latin covers French accents (é, è, ç, à, ù, ê, ô, «»). Œ/œ sit in Latin
  Extended; add that subset if a card needs them.

## Measured in this build

Loaded `dist/` into Chromium 1243 (Playwright 1.63, headless) and opened new
tabs in a running browser, as a user would:

- First contentful paint: **median 56 ms** over 7 new tabs (range 44–68 ms).
- Card face up and interactive: **median 33 ms** after navigation start.
- Budget: 150 ms. Note this is a fast cloud machine; the e2e test fails the
  build if the median goes over 150 ms, so slow regressions get caught, but
  please confirm on your own laptop.

## Decisions that differ from or add to the plan

1. **Sprites as text maps** instead of exported PNG sheets (see section 3).
   PNG export stays possible through a conversion script in Stage 2.
2. **Warm-up ramp eases off after a miss.** The plan says difficulty rises one
   step per card. Pip rises one step per _correct_ card and drops one step
   after a wrong one; a skip leaves it where it is. Reason: rising after a
   miss would make a tired session harder right after a stumble, which works
   against pillar 2. The step sizes live in `content/rules.json`.
3. **A miss still earns 2 XP** (a correct card earns 5 + 5 × difficulty). Small,
   but it keeps "no guilt, ever" true in the numbers. Tunable in
   `content/rules.json`.
4. **Explanations show after every answer**, right or wrong, as the content
   guidelines ask. (The Stage 1 brief mentions wrong answers only.)
5. **Card types.** Stage 1 is multiple choice only, as planned; the `type`
   field labels the flavour (quick pick, "what does this print?", vocab) so
   later card types slot in without a schema change.
6. **Up to 4 choices** are allowed by the schema with keys 1 to 4; all starter
   cards use 3, matching the "1, 2, 3 answer" guideline.
