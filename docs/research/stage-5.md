# Stage 5 research note

_Nov 29, 2026. Answers the three Stage 5 research questions in
[`BUILD_PLAN.md`](../BUILD_PLAN.md#stage-5-keeping-it-fresh-polish-and-hardening)
and records the design choices for this stage. The balancing results are at
the end._

> **How this was checked.** Web search worked in this container. The links
> below were found through search; most were read only as search summaries,
> and the note says so where it matters. Nothing here was installed or
> benchmarked in a browser except what Pip itself ships (the end-to-end test
> runs the real extension in Chromium).

## 1. Running real Java in the browser

The plan asks for WebAssembly options, their bundle size and their start-up
time. There are three families.

| Option | How it works | Size and start-up | Licence and fit |
| --- | --- | --- | --- |
| **CheerpJ 4** (Leaning Technologies) | A full JVM and OpenJDK in WebAssembly that JIT-compiles bytecode in the page. Java 11 in 4.0, Java 17 as a preview in 4.1 ([CheerpJ 4.0](https://labs.leaningtech.com/blog/cheerpj-4.0), [4.1](https://leaningtech.com/news/cheerpj-41)). | No 4.x figures were published that I could find. The 2.0 notes said even a tiny app pulled over 1 MB of JavaScript and could have "a perceptible waiting time" ([CheerpJ 2.0](https://medium.com/leaningtech/cheerpj-2-0-released-381f6d03e4e)); 3.0 avoids generating code for unused classes ([CheerpJ 3](https://labs.leaningtech.com/blog/announcing-cheerpj-3)). The runtime plus the JDK class library are tens of MB, normally loaded from Leaning Tech's CDN. | Closed source; free for non-commercial use per a 2020 report ([InfoQ](https://www.infoq.com/news/2020/04/cheerpj-wasm-java-compiler/), dated). Pip would have to bundle it to work offline, which the licence may not allow, and the size breaks the "small bundle" rule. |
| **TeaVM** | An ahead-of-time compiler from bytecode to JavaScript or WebAssembly GC ([teavm.org](https://teavm.org/), [GitHub](https://github.com/konsoletyper/teavm)). | Output is small and starts instantly, but the **compiler itself** runs on a JVM. To check a user's own Java in the page, Pip would also need a Java compiler (javac) running in the browser, which TeaVM doesn't provide. | Apache 2.0. Good for shipping Java we wrote; not for compiling Java the user types. |
| **JWebAssembly, Bytecoder, older Doppio** | Other bytecode-to-WebAssembly compilers and an old JavaScript JVM ([JWebAssembly](https://www.github.com/i-net-software/JWebAssembly)). | Same problem as TeaVM (no in-browser javac), or unmaintained. | A 2023 hands-on review calls these projects "not mature or well-documented" ([InfoWorld](https://www.infoworld.com/article/3692456/hands-on-with-java-and-wasm.html)). |

**Answer.** Only a full in-browser JVM with javac (CheerpJ) can run Java the
user writes, and it costs tens of megabytes, seconds of start-up, and a
licence question for an offline bundle. The Java cards already check
hand-written methods against expected output without running them. **The
stretch goal is left for later.** If the user wants it, the cleanest route is
CheerpJ loaded from its CDN only when a Java "write it" card is opened (the
new tab stays fast; that one card needs the network), after checking the
current licence terms.

## 2. Chrome Web Store policies (only what the toll needs)

The user decided Pip is for personal use, so there is no listing. The
question still matters for one thing: is the toll the kind of feature the
Store allows, so a future listing isn't blocked by design?

- **Single purpose.** A new tab page counts as a "narrow browser function";
  features that serve that one purpose are fine
  ([quality guidelines FAQ](https://developer.chrome.com/docs/extensions/mv3/single_purpose/)).
  The new tab must be overridden only through `chrome_url_overrides`
  ([API use policy](https://developer.chrome.com/docs/webstore/program-policies/api-use), search summary), which is what Pip does.
- **Redirecting sites.** There is no rule against `declarativeNetRequest` in a
  new tab extension; a Chrome DevRel engineer said it depends on how closely
  it serves the extension's purpose
  ([chromium-extensions thread](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/417JDW7Rxc4), informal opinion). Pip's toll
  serves the same purpose (a card instead of a reflex visit), is off by
  default and only reacts to sites the user lists.
- **Browsing data.** Collecting browsing activity is allowed only for a
  user-facing feature described prominently in the listing **and** in the
  product's own UI ([Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use/)). Pip collects none: it counts toll visits to
  the listed sites, locally, and shows them only to the user. The Settings
  page says so in plain words next to the toll switch.

**Answer.** The toll is compatible with the policies as written. Nothing
else in this stage needs Store work, so the "Chrome Web Store preparation"
deliverable stays unticked and skipped, per the user's decision.

## 3. Accessibility for pixel fonts and animation-heavy interfaces

**Motion.** WCAG separates motion the page starts by itself (2.2.2 Pause,
Stop, Hide, Level A: anything moving for more than five seconds needs a way to
stop it) from motion an interaction starts (2.3.3 Animation from
Interactions, AAA: it can be turned off unless essential)
([Understanding 2.3.3](https://w3c.github.io/wcag/understanding/animation-from-interactions.html),
[Yale summary of 2.2.2](https://usability.yale.edu/digital-accessibility/accessibility-resources/accessibility-articles/animated-content-and-timing)).
The sufficient techniques are the `prefers-reduced-motion` media query in CSS
([C39](https://www.w3.org/WAI/WCAG22/Techniques/css/C39.html)) and in script
([SCR40](https://www.w3.org/WAI/WCAG22/Techniques/client-side-script/SCR40)),
or a user setting that stops animation.

What Pip does:

- A **Motion** setting: _Follow my system_ (default), _Reduce_, or _Full_.
  "Reduce" stops the idle bob and blink (the only motion longer than five
  seconds), the egg wobble, shakes and flashes, and turns bursts into a short
  static sparkle. Food still lands and reveals still appear; they just don't
  travel.
- No flashing faster than three times a second anywhere (the reveal's white
  flash is one flash; growth flashes are 150 ms apart but run for under a
  second and are removed entirely under "Reduce").

**Pixel fonts.** Pixelify Sans stays for short labels only; all body text and
code use VT323 at 22 px or more (above the plan's 18 px floor), and the
palette's text pairs were contrast-checked in Stage 1. The new **night
palette** reuses only pairs that pass 4.5:1 (cream `#fff1e8` on navy
`#1d2b53` is about 13:1; cream on black is about 19:1; yellow `#ffec27` on
navy about 11:1).

**Screen readers.** The bird is a canvas, so it needs a text alternative.
The common pattern is `role="img"` with a label on the canvas plus a polite
live region for changes, added at page load rather than injected later
([MDN live regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions),
[Rive on animation and live regions](https://rive.app/blog/accesible-web-animations-aria-live-regions)).
Pip now has:

- a label on the scene that says what you'd see ("Pip the fledgling, happy,
  wearing Beret and Spectacles; Winter Scarf is a bit dusty"),
- one polite live region that announces each result ("Right. +15 XP, combo
  3") and what Pip says,
- labels on every icon-only control (envelope, advent calendar, raid monster,
  life-win berries) and visible focus on everything.

**Keyboard.** Everything has a key: `1`-`4` answer, `Enter` continues,
`Escape` skips or closes, `?` shows the key list. Dialogs move focus in,
keep `Tab` inside, and give focus back when closed.

## Decisions and departures (for the user to confirm)

- **Feathers.** The plan says a missed advent door costs "a small cost in
  feathers", but Pip had no feather currency. Feathers are now counted from
  the log: **Pip sheds one feather for every 10 right answers**. Opening a
  door you missed costs **3 feathers**; today's door is free. Feathers are
  never lost any other way and buy nothing else.
- **Advent calendar.** December 1 to 24; a door a day. Opening a door deals
  one gift-wrapped card (worth extra XP); answering it, right or wrong, opens
  the door. Missed doors can be opened any day in December for 3 feathers.
  All 24 opened in one December earns **Advent Star**.
- **Weekend raids.** Every Saturday and Sunday a raid monster sits by the
  nest ("The N+1 Hydra", "Cold Start Yeti"…, 12 in `content/raids.json`).
  Each right answer that weekend is a hit. Its health is set from your own
  pace (0.8 of an active day's right answers, between 5 and 30), so light
  users win too, and one active weekend day is usually enough. **A monster that isn't beaten stays, wounded, for the next
  weekend**: nothing is lost by missing one. Beaten monsters go into a
  collection in the journal. Raids are not traits; the 107-trait catalogue is
  unchanged.
- **Night mode.** From 10 PM (the plan's "after 10 PM") until Pip's wake hour
  the page uses a darker palette. Settings: _Automatic_, _Always_, _Never_.
- **Gradual unlocks.** Card types and screens open with Pip's level
  (`content/unlocks.json`): the easiest choice cards first, typed answers at
  level 2, the Exam screen and listening at 3, scenarios and spot-the-bug at
  4, research quests at 5, crafting and the wardrobe at 6, live SQL and
  JavaScript at 7, and writing your own cards at 8. A light user (3 cards a
  day) has everything within about three weeks; a steady user within three
  days. **Existing installs keep everything they already have**: the upgrade
  marks everything at or below the current level as already found, silently.
- **Onboarding comes after the hatch.** The plan lists "hatch, pick goals,
  choose toll sites", and pillar 1 says a card comes first. So a new user
  answers cards straight away; right after the hatch, Pip asks two quick
  questions (your main goal, and whether Reddit should show a card first),
  each with a default so `Enter`, `Enter` gets through. Five tiny cards plus
  two questions fit in two minutes.
- **The weekly letter** appears as an envelope by the nest from Monday, about
  the week before. It never blocks the card, and never says "you should".
  Dusty skills are mentioned as a tease ("my beret's gathering dust... a
  croissant would fix that").
- **Your own cards** are multiple choice or typed, saved as events (so they
  are in exports and backups), labelled YOURS, and never counted in AWS exam
  readiness.
- **Sync backup is small on purpose.** `chrome.storage.sync` holds about
  100 kB in total and 8 kB per item
  ([storage API](https://developer.chrome.com/docs/extensions/reference/api/storage)).
  The backup is compressed and split into items. It always keeps what can't
  be recomputed (revealed traits, stages, moults, loot, your own cards,
  research notes, raid wins, settings) and as much card history as fits,
  newest first. Off by default. The full JSON export stays the real backup.
- **Not done (stretch goals):** real Java in the browser (see section 1) and
  AI-generated cards with the user's own API key. Both are still open for a
  later round if wanted.

## Balancing: keeping something new coming after two months

Past two months the trait stream thins out (Stage 4's loose end). Raids,
advent doors and unlocks add "new things" that aren't traits, so the
simulator now counts a **new thing** as any of: a trait reveal, a raid
monster beaten, an advent door, or a new unlock.

**60 days, 12 seeds** (`npm run simulate -- --seeds 12`). The Stage 4 trait
targets are unchanged (steady: a new trait every 3.3 days, longest wait 5.3
days on average, worst 8).

| Profile | Longest quiet spell, mean (worst) | Raid monsters beaten |
| --- | --- | --- |
| Light (3 cards a day) | 9.7 days (15) | 3.0 |
| Steady (15) | 4.3 days (6) | 13.3 |
| Binge (40) | 4.0 days (5) | 14.3 |

**180 days, 4 seeds** (`npm run simulate -- --days 180 --seeds 4`), where the
loose end was:

| Profile | Traits only: longest gap, mean (worst) | Anything new: longest quiet spell, mean (worst) | Mean gap after day 60 |
| --- | --- | --- | --- |
| Light | 24.3 days (35) | 13.0 days (15) | 5.1 days |
| Steady | 29.0 days (37) | 7.8 days (8) | 3.1 days |
| Binge | 36.8 days (54) | 8.5 days (12) | 2.7 days |

**Tuning.** With raid health at one full active day of right answers, the
steady profile's worst quiet spell over 180 days was 13 days: a weekend with
only one active day often fell just short. At 0.8 of a day it dropped to 8,
so `raids.hpPerActiveDay` is 0.8. `tests/simulate.test.ts` checks the steady
profile never waits more than 10 days for something new over 150 days (two
seeds), and that a December gives all 24 advent doors and Advent Star.

**What's left.** A light user's quiet spells come mostly before Pip is a
fledgling (raids open at fledgling, about day 24) and from weekends with no
cards. Opening raids at hatchling would shorten that; left as is so a brand
new Pip isn't busy with monsters on day 2.
