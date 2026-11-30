# Credits and licences

Everything Pip ships is openly licensed or original to this project.

## Fonts

| Font | Authors | Licence | Files |
| --- | --- | --- | --- |
| [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) | The Pixelify Sans Project Authors | SIL Open Font License 1.1 | `public/fonts/pixelify-sans-latin-*.woff2`, licence in `public/fonts/OFL-PixelifySans.txt` |
| [Departure Mono](https://departuremono.com/) v1.500 | Helena Zhang | SIL Open Font License 1.1 | `public/fonts/departure-mono-regular.woff2`, licence in `public/fonts/OFL-DepartureMono.txt` |

The Pixelify Sans WOFF2 files come from the [Fontsource](https://fontsource.org/) npm
package `@fontsource/pixelify-sans`, unmodified. Departure Mono's WOFF2 file is from its
[v1.500 release](https://github.com/rektdeckard/departure-mono/releases/tag/v1.500), unmodified.

## Palette

The 16 colour values are the [PICO-8](https://www.lexaloffle.com/pico-8.php)
palette by Lexaloffle Games, as listed on [Lospec](https://lospec.com/palette-list/pico-8).
Only the colour values are used.

## Art

All sprites (egg, nest, food icons, scene) are original pixel art for this
project, stored as text maps in `src/sprites/sprites.ts`. The extension icons
are rendered from the egg sprite by `scripts/make-icons.ts`.

## Sound

No audio files. Answer blips are synthesised at runtime with the Web Audio API.
French pronunciation uses the browser's built-in speech synthesis.

## Libraries (bundled)

| Library | Licence |
| --- | --- |
| [Preact](https://github.com/preactjs/preact) | MIT |
| [sql.js](https://github.com/sql-js/sql.js) 1.15.2 (SQLite compiled to WebAssembly; loaded only for live SQL cards) | MIT |
| [SQLite](https://www.sqlite.org/copyright.html), inside sql.js | Public domain |

Build and test tools (Vite, TypeScript, Vitest, ESLint, Zod, fake-indexeddb)
are development dependencies and are not shipped in the extension.

## Card sources

Every card cites its source in its `source` field (AWS documentation,
PostgreSQL and SQLite documentation, the Java Language Specification and API
docs, Wiktionary, Le Conjugueur, Wikipedia). `npm run check-links` fetches
them all.

## Datasets

The SQL practice datasets in `content/datasets/` are original. The shop data
is made up. The religious-history data (councils, places, council documents,
Bible translations) lists dates and places from the Wikipedia articles named
in its `sources` table.
