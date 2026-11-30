# Pip: Pixel New-Tab Learning Companion — Staged Build Plan

_Nov 28, 2026 · Nathaniel Cassidy_

> This is the working copy of the build plan. The original is kept unchanged at
> [`docs/build-plan.pdf`](build-plan.pdf). Agents tick deliverable checkboxes here
> as work lands (see [`AGENTS.md`](../AGENTS.md) for the rules). Changes to the
> plan itself are proposed in writing, never made silently.

## Contents

- [Status and next up](#status-and-next-up)
- [Vision and goals](#vision-and-goals)
- [Design pillars (rules for every agent)](#design-pillars-rules-for-every-agent)
- [Architecture guidelines](#architecture-guidelines)
- [Pip's trait system](#pips-trait-system)
- [Stage 1: Foundation and a playable core loop](#stage-1-foundation-and-a-playable-core-loop)
- [Stage 2: Pip comes alive](#stage-2-pip-comes-alive)
- [Stage 3: Learning tracks and code challenges](#stage-3-learning-tracks-and-code-challenges)
- [Stage 4: The full trait system and the game layer](#stage-4-the-full-trait-system-and-the-game-layer)
- [Stage 5: Keeping it fresh, polish and hardening](#stage-5-keeping-it-fresh-polish-and-hardening)
- [Stage 6: Hands-on learning](#stage-6-hands-on-learning)
- [Content guidelines and open questions](#content-guidelines-and-open-questions)

---

## Status and next up

_Kept current by whichever agent finishes a piece of work. Last updated Nov 30, 2026._

- **Done:** Stages 1 to 4 (v0.1.0 to v0.4.0), merged. Stage 5 deliverables and research (v0.5.0), see [`CHANGELOG.md`](../CHANGELOG.md) and [`docs/research/stage-5.md`](research/stage-5.md). All five stages' main deliverables are built.
- **Done:** [Stage 6: Hands-on learning](#stage-6-hands-on-learning) (v0.6.0), asked for by the user on Nov 29, 2026 after trying v0.5.0 (too much multiple choice, Java far too easy, text hard to read). Research and numbers in [`docs/research/stage-6.md`](research/stage-6.md); the user's decisions are in the Stage 6 section.
- **Next:** the user tries v0.6.0 and says what still feels like a quiz. Then, if wanted: more AWS hands-on cards (the 54 scenario cards are still picks), more Java click-the-line cards, and more SQL fix-its.
- **Later options:** the AI-generated cards stretch goal, real Java in the browser (the user chose no Java runner for now), and real-use tuning of the simulator's guesses. The Chrome Web Store item stays skipped.
- **Sign-off doesn't block.** The user has said not to wait for the "Stage N accepted by the user" box before starting the next stage. Never tick that box yourself.

**Decisions the user has made (from the open questions at the end of this plan):**

- **The name stays "Pip".** The Stage 2 deliverable "Naming flow at hatch" became a hatch moment where Pip introduces itself; there is no name prompt.
- **The toll covers Reddit only** (Stage 4). The site list is in Settings so it can change later; Reddit's host permission is in the manifest, other sites are asked for when added.
- **Personal use only; no Chrome Web Store.** Skip the Stage 5 Web Store preparation item; keep privacy and permissions minimal anyway.
- **Video topic:** a sect of Catholicism that broke away in the 1900s and had a blind pope. The user has not given the research questions yet. They go in the RESEARCH screen, which turns them into quests. Follow the content rules: research quests use the user's own topic and questions, never invent facts about religious traditions, and point to sources the user checks.

**Stage 4 departures and tuning, written up in the research note for the user to confirm:**

- **Fledgling at 60 cards, not 100** (`rules.json` `growth.fledgling`). Light users (3 cards a day) now see a first trait around day 24 instead of day 42. The growth table below still says 100 until the user agrees.
- **Paced trait reveals:** trait reveals come in moments at least 3 days apart, up to 3 traits each; the rest wait. Legendary drops never wait; growth, moults and loot palettes are never held back. This is how the steady profile hits "a new trait every 3 to 5 days, never a gap over 10" (3.3 days mean, worst gap 8 over 12 seeds).
- **Two new slots:** `nest` (decorations beside the nest) and `colour` (Shiny, Phoenix, Ancient and loot palettes recolour the bird). Adult is a stage; Phoenix and Ancient are legendary colour traits, not separate stages. Phoenix is unlocked from the Journal ("I passed the AWS exam").
- **Species art** is the songbird body with a species palette and one feature, so all 107 traits fit every species.
- **Habit conditions** are data (`{"stat": …}`, `{"fresh": […]}`, `{"spread": n}`). Explorer asks for 6 card types in a day, not every type. Equilibrium needs all skills at tier 2+ within one tier. Life wins count at most 3 per kind per day.
- **Rare cards** (1 in 25, gold frame, 3× XP) are the "rare card" loot. Drops come from a hash of the answer event, so recomputing the log gives the same loot.
- **Bosses:** weekly AWS mini-exam (5 cards, win at 4), SQL puzzle and LeetCode-style problem (one hard live card each), offered after a win, never first, not for skills set to "treat". A 20-card AWS practice exam (pass at 15) starts from the EXAM screen.
- **The toll** is a `declarativeNetRequest` redirect (no content script). It catches fresh visits, not clicks inside Reddit once you're there. "Skip anyway" is always on screen and opens the site for 10 minutes at no cost.

**Stage 5 departures and choices, written up in the research note for the user to confirm:**

- **Feathers** didn't exist; they are now counted from the log (one per 10 right answers) and only spent on missed advent doors (3 each).
- **Onboarding comes after the hatch**, not before the first card (pillar 1). Two questions with defaults: main goal, and which sites (if any) get the toll.
- **Gradual unlocks** (`content/unlocks.json`) apply to new installs only. The v0.5 upgrade marks everything as found for anyone who already used Pip, silently.
- **Weekend raids** are a collection of 12 monsters, not traits (the 107-trait catalogue is unchanged). An unbeaten monster waits for the next weekend, wounded. Health is 0.8 of an active day's right answers (5 to 30), tuned so one active weekend day is usually enough.
- **Your own cards** live in the event log (`card_made`, `card_removed`) and never count toward AWS exam readiness.
- **The sync backup** keeps everything that can't be recomputed plus as much recent card history as fits in about 90 kB.

**Handy from Stage 6:**

- Answer kinds live in `KIND_OF_TYPE` (`src/content/constants.ts`): `typed`, `line` (click the line, `lines` field), `sort` (`sort` field), `choice`, `sql`, `js`, `craft`, `quest`. A session's first card is a one-keypress kind (`ONE_KEY_KINDS`); choice cards are capped by `rules.json` `mix.choiceMaxShare`; both live in `mixed()` in `src/engine/picker.ts`.
- `checkTyped` (`src/engine/typed.ts`) takes options: `tolerance` for numbers, `typos` for "Name it" cards (judged word by word), `loosePunctuation` for dictation.
- After changing Java "what does this print?" cards, run `npm run check-java` (needs a JDK 21+). The runnable programs are in `content/checks/java-output.json`.
- The SQL terminal is `src/ui/SqlTerminal.tsx`; its pure parts (tables, completion, dot-commands) are `src/engine/terminal.ts`.

**Handy for whoever comes next:**

- Saved data: `src/storage/migrate.ts` cleans every record as it's read and runs one-off upgrades when `DATA_VERSION` rises. Add a fixture to `tests/upgrade.test.ts` whenever an event's shape changes.
- `npm run simulate` now prints "anything new" (traits, raids, unlocks, advent doors) per profile. `tests/simulate.test.ts` checks the steady profile never goes over 10 days without something new for five months.

**Handy from Stage 4:**

- `npm run simulate` prints the balance table per profile (`-- --seeds 12`, `-- --days 180`). `tests/simulate.test.ts` checks the steady targets; keep it green.
- New card types need a label in `src/ui/CardPanel.tsx` (`TYPE_LABEL`), an entry in `CARD_TYPES` and `KIND_OF_TYPE` (`src/content/constants.ts`). New trait conditions on counters go in `STATS` (`constants.ts`) and `HabitTracker` (`src/engine/habits.ts`).
- Trait art: `src/sprites/traitArt.ts` (anchored to the bird), `nestArt.ts`, `speciesArt.ts`, colour maps in `traitArt.ts`. `npm run sprites` renders a contact sheet; the sprite tests check every trait on every stage and species stays in frame.
- Card sizes, spaced repetition, weak spots, French levels, drop rates, combo, habits, the minute bank and reveal pacing are in `content/rules.json`. The AWS exam outline is `content/exam.json` (guide v1.1, Oct 29, 2026).
- `npm run check-links` fetches every card source (on Node 22 behind the proxy: `NODE_USE_ENV_PROXY=1`). Open `newtab.html#card=<id>` to preview a card.
- Network: a personal cloud environment called "extension" (created in Stage 3) allows the documentation sites the cards cite.

**Known loose ends:**

- **Stage 6 content is agent-written.** All Java output cards run correctly on JDK 21, every SQL query and prediction was run through sql.js, and every source link answered; no person has reviewed the new cards yet. Worth a spot-check: the Java click-the-line cards and the AWS policy cards.
- **Old answers for removed cards no longer count.** The Java deck and the SQL concept cards got new ids, so spaced repetition starts fresh for them. AWS, maths and French cards kept their ids.

- **Past two months the trait stream still thins out** (steady: trait gaps up to 37 days over six months), but weekend raids and advent doors now fill the gaps: over six months the steady profile's longest wait for something new is 7.8 days on average (worst 8), tested at 10 or less over five months. A light user's longest quiet spell is 13 days on average (worst 15), mostly before Pip is a fledgling and on weekends with no cards.
- **Advent and letters depend on the clock.** Unit tests cover them with fixed dates; the end-to-end test can't set the date, so they were checked by hand with a fixed clock (Dec 5, 2026).
- The toll doesn't see navigation inside Reddit (it's a single-page site), so an open Reddit tab keeps working after the minutes run out; the next fresh visit shows a card. A content script could close that gap but would run on every Reddit page; not done, by design (pillar 9).
- "Reviewed" for the 384 cards means: schema-valid, every source link answered 200, every live solution runs and passes, and an agent re-read them. No person has reviewed them yet; a spot-check by the user is worth doing, AWS first (including the 12 new craft cards).
- Card content ships in the first-paint bundle (about 85 kB gzipped of JavaScript shared by the new tab, toll and settings). First paint measured 76 to 80 ms median in the e2e test (68 ms in v0.4; the upgrade check and the new reveals add a little), well inside the 150 ms budget.
- Saving an event is asynchronous. Closing the tab within a few milliseconds of answering could still lose that one event.
- Simulator rates for life wins, bosses and toll visits are guesses; real use will tell.

---

## Vision and goals

Pip is a Chrome extension that replaces the new tab page with a pixel-art bird you feed by answering tiny learning cards. The aim is that opening a tab after work leads to one easy win instead of Reddit or YouTube. Build it in five stages, each ending with something usable every day.

**The user.** A Java developer, tired after work, who does not know where to start and drifts to Reddit because starting anything else feels too hard. Learning goals, in priority order:

1. AWS Solutions Architect Associate exam (main focus)
2. SQL for a future data analyst or data engineer role
3. Math for programming (LeetCode-style) and for data work (statistics, probability)
4. Java written by hand, without AI
5. French (certified B1 in high school about ten years ago, barely used since)
6. Research for a small YouTube channel on religious topics

**The problem to solve.** Motivation is low and starting costs too much. The extension must never depend on willpower: it decides what to do, starts the user on something easy, and makes continuing feel better than leaving.

**Success looks like:**

- The user does at least one card on most days without forcing it.
- The tab gets opened on purpose, out of curiosity about Pip.
- Fewer automatic visits to Reddit and YouTube, measured locally and only shown to the user.
- Measurable progress on the AWS exam domains and SQL interview problems.
- Still in use after six weeks, past the point where most new-tab extensions are abandoned.

**Visual direction.** The Pixel Perch mockup is the chosen look. See the [design canvas](https://claude.ai/artifact/HikjaKatjVMGp5zmHNpxLU) for the pixel home screen, the growth stages and the first draft of the trait catalogue.

## Design pillars (rules for every agent)

Every feature, card and screen is checked against these rules. When a stage brief and a pillar conflict, the pillar wins.

1. **No decisions to start.** A card is already face up when the tab opens. The first move is one click or keypress. No menus, no "what do you want to study?"
2. **Warm-up ramp.** The first card of a session is easy, aiming for about a 90% success rate. Difficulty rises one step per card after that. Never open with a hard card.
3. **Always offer a tiny version.** Every card has a 10-second form. Longer work (code challenges, bosses) is offered _after_ a win, never first.
4. **Curiosity, not obligation.** Copy asks questions and teases ("what does this print?"). Never "you should" or "don't forget".
5. **No guilt, ever.** Pip never dies, never gets sick and never scolds. Missed days are not punished: progress is counted as total reps, and streaks have freeze tokens. Coming back is rewarded.
6. **Juice on every win.** Each correct answer gets instant feedback within 100 ms: a sound, a pixel burst, Pip reacting, XP ticking up. Feedback is the product.
7. **Unpredictable rewards, steered toward learning.** Loot drops, rare cards and surprise traits take Reddit's best hook and point it at learning.
8. **Pip is the progress bar.** Wherever possible, show progress on the bird (traits, stage, mood) rather than in charts.
9. **Private by default.** All data stays on the device unless the user turns on sync. No accounts, no analytics servers, no tracking of browsing beyond the user's chosen sites.
10. **Fast.** The new tab paints in under 150 ms. Heavy things (the SQL engine, the code runner) load after first paint.

**Art direction (pixel).**

- Base sprite 16×16 or 32×32, scaled up by whole numbers with crisp edges (`image-rendering: pixelated`). Never blurry scaling.
- A fixed limited palette, about 16 colours, in the spirit of the PICO-8 palette used in the mockup. Agents can propose a final palette in Stage 1.
- Chunky UI: 4 px black borders, hard drop shadows, pixel fonts for labels (Pixelify Sans) and a readable pixel-style font for body and code (VT323 or similar). Body text stays at least 18 px for readability.
- Traits are layered sprites: a base bird plus overlay layers (head, face, body, held item, aura, floating), so traits can stack without new art for every combination.
- Animation is frame-based (2 to 6 frames): idle bob, blink, eat, happy hop, sleepy, evolve.
- Sound is optional, off by default, with a mute toggle always visible: chiptune blips for correct answers, crunches for eating, a jingle for a new trait.

## Architecture guidelines

Build Pip as a Manifest V3 Chrome extension that overrides the new tab, runs fully offline, and keeps its content in plain data files so cards and traits can be added without code changes. Agents choose the exact libraries, but should justify any departure from the defaults below.

**Recommended stack (agents can confirm or replace with reasons):**

| Area | Default choice | Notes |
| --- | --- | --- |
| Extension shell | Manifest V3, `chrome_url_overrides.newtab` | Check current MV3 rules and Chrome Web Store policy before Stage 1. |
| UI | TypeScript + a small framework (Preact, Svelte or Solid) + Vite | Keep the new-tab bundle small. Lazy-load everything else. |
| Rendering Pip | Canvas 2D or layered sprites in the DOM | Pick one in Stage 1. It must support stacked trait layers and frame animation. |
| Storage | `chrome.storage.local` for state, IndexedDB for history and card logs | Optional `chrome.storage.sync` for a small backup later. |
| SQL runner | SQLite compiled to WebAssembly (for example sql.js), loaded after first paint | Card datasets ship as small seed scripts. |
| JavaScript runner | A sandboxed iframe or Web Worker with a timeout | Never `eval` in the page. MV3 content security rules apply. |
| Java cards | Version 1: predict the output, spot the bug, write by hand with test checks. Later: research running Java in the browser (WebAssembly JVMs). | Real Java execution is a Stage 5 stretch goal. |
| Site toll (Reddit, YouTube) | `declarativeNetRequest` redirect to an extension page, or a content script overlay | The user picks the sites. Off by default. |
| French audio | The browser's built-in speech synthesis | No network needed. |
| Tests | Unit tests for the engine and trait rules, plus a few end-to-end tests of the new tab | The trait engine must be deterministic and fully tested. |

**Core modules:**

- **Card engine.** Picks the next card using the priority dial, the warm-up ramp, spaced repetition (start with a simple Leitner or SM-2 style scheduler), and the user's weak spots.
- **Card content.** Cards are data (JSON or YAML) validated by a schema. Every card has: id, skill, type, difficulty 1 to 5, estimated seconds, prompt, answer or tests, explanation, food type, and tags such as the AWS exam domain.
- **Event log.** Every action is an event (`card_answered`, `life_win_logged`, `toll_shown`, `trait_unlocked`…). XP, levels, traits and quests are all computed from events, so rules can change and be recomputed safely.
- **Pip engine.** Turns the event log into Pip's state: stage, hunger, mood, traits gained, traits fading. Pure functions, no side effects.
- **Reward engine.** XP, combos, loot drops, banked Reddit minutes, quests.
- **Settings.** Priority dial, sites to toll, sound, night mode hours, data export and import.

**Data and privacy rules.** No backend in versions 1 to 4. Export and import as a JSON file from Settings. Never read browsing history. The toll only reacts to the domains the user lists.

## Pip's trait system

Pip can grow 7 adult species and 107 traits across 9 families, all earned from what the user actually does. Traits stack in slots, never disappear once earned, and fade visibly when a skill gets rusty. Every number below is a starting value to tune in Stage 4 playtesting.

### Foods: one per skill

| Skill or activity | Food Pip eats | Where it comes from |
| --- | --- | --- |
| Java (by hand) | Coffee beans | Java cards: predict output, spot the bug, write by hand |
| AWS | Cloud puffs | Scenario cards, lookalike comparisons, architecture crafting |
| SQL | Table crackers | Live SQL challenges, "why is this slow", data modelling |
| Math | Pie (π) | LeetCode math, statistics and probability, visual proofs |
| French | Croissants | Vocab, conjugation, listening, mini dialogues |
| Video research | Ink drops | Research quests: find a source, answer a question, log a quote |
| Life wins | Berries (a different colour per kind) | The life-win buttons: video work, coding without AI, reading |

### Growth stages

| Stage | Unlocks at | What changes |
| --- | --- | --- |
| Egg | Install | Wobbles with each card. Hatches after 5 cards. |
| Hatchling | 5 cards | The user names Pip. Pale, fluffy, sleepy. No traits yet. |
| Fledgling | 100 reps | Tier 1 skill traits can appear. Pip starts talking. |
| Songbird | 500 reps | Combo traits, personality and nest decorations unlock. |
| Adult species | 1,500 reps and 30 active days | Pip moults into one of 7 species based on the last 30 days of food. |
| Legendary | Special milestones | Phoenix (passing the AWS exam) or Ancient (365 active days). |

### Adult species: Pip moults into what you feed it

At adulthood, and again at every seasonal moult (about every 3 months), Pip becomes the species that matches its main food over the last 30 days. Every species Pip has been is kept in the journal, so collecting all 7 is a long-term goal. A moult changes the base sprite only; earned traits carry over.

| Species | Main food | Personality |
| --- | --- | --- |
| Swift | Cloud puffs (AWS) | Lives in the sky, barely lands, talks about scale |
| Heron | Table crackers (SQL) | Patient, waits by its data lake for the perfect query |
| Crow | Pie (Math) | Clever puzzle solver, collects shiny numbers |
| Woodpecker | Coffee beans (Java, by hand) | Pecks out code one keystroke at a time |
| Parrot | Croissants (French) | Talks constantly, mostly in French |
| Owl | Ink drops and reading | Wise, quotes old texts, loves your video research |
| Kingfisher | Balanced (no food above 30%) | Every colour at once, the rarest everyday species |

```mermaid
flowchart LR
  Egg["Egg<br/>On install"] --> Hatchling["Hatchling<br/>5 cards · named"]
  Hatchling --> Fledgling["Fledgling<br/>100 reps · traits"]
  Fledgling --> Songbird["Songbird<br/>500 reps · combos"]
  Songbird --> Moult["Adult moult<br/>1,500 reps + 30 days · species = main food"]
  Moult --> Swift["Swift (AWS)"]
  Moult --> Heron["Heron (SQL)"]
  Moult --> Crow["Crow (Math)"]
  Moult --> Woodpecker["Woodpecker (Java)"]
  Moult --> Parrot["Parrot (French)"]
  Moult --> Owl["Owl (Research)"]
  Moult --> Kingfisher["Kingfisher (Balanced)"]
  Kingfisher -. re-moults each season .-> Moult
  Swift & Heron & Crow & Woodpecker & Parrot & Owl & Kingfisher -- special milestones --> Phoenix["Phoenix<br/>Pass the AWS SAA exam"]
  Swift & Heron & Crow & Woodpecker & Parrot & Owl & Kingfisher -- special milestones --> Ancient["Ancient<br/>365 active days"]
```

_Pip's growth path · 4 stages, 7 species, 2 legendary forms._

The species is recalculated at every seasonal moult, so a change in study habits shows up as a new bird; earned traits carry over every time.

### Rules for traits

- **Slots.** Each trait sits in one slot: head, face, neck, plumage, held item, floating (beside or above Pip), aura, tail, feet, nest, or voice. Only one trait shows per slot at a time. A **Wardrobe** screen lets the user pick which earned trait to show in each slot, and a "surprise me" mode rotates them daily.
- **Earned is forever.** A trait is never taken away once earned. It stays in the journal and the wardrobe.
- **Freshness and fading.** Each skill has a freshness score from 0 to 100 that halves after about 10 days without practice. Below 50 its traits look dusty; below 20 they look faded and greyed. Two or three review cards restore full freshness. This is the visible version of spaced repetition.
- **Combos** need both parent skills at tier 2 _and_ fresh (above 50). A combo trait fades when either parent fades.
- **Rarity** sets how special the unlock moment feels: Common (tier 1), Uncommon (tier 2), Rare (tier 3, pair combos), Epic (tier 4, triple combos, big habits) and Legendary. The higher the rarity, the bigger the reveal animation and jingle.
- **Secrets** show only a riddle in the journal until they are found.
- **Personality (voice)** traits change what Pip says, not how it looks. Only one is active; the user can switch between earned ones.
- **Rules as data.** Every trait is a data entry with a condition, for example `{"food":"coffee","gte":50}` or `{"all":[{"tier":{"sql":2}},{"tier":{"math":2}}]}`. The engine checks conditions against the event log, so traits can be added or rebalanced without code changes.
- **Never punishing.** No trait comes from failing, quitting or being away. "Comeback Kid" exists to reward returning.

### Skill traits (24): four tiers per skill

Tiers unlock at 10, 50, 150 and 400 of that skill's food.

| Skill | Tier 1 (Common) | Tier 2 (Uncommon) | Tier 3 (Rare) | Tier 4 (Epic) |
| --- | --- | --- | --- | --- |
| Java | **Caffeinated**: steam curls off its crest | **Espresso Shot**: holds a tiny cup, slightly jittery | **Barista**: tiny apron, latte art in speech bubbles | **Compiler**: a tiny anvil; hammers out code with a clang |
| AWS | **Fluffy**: feathers puff up like a cumulus | **Personal Cloud**: a cloud floats overhead, drizzles on misses | **Sky Architect**: cloud wings and a hard hat | **Well-Architected**: a little cloud castle orbits it |
| SQL | **Tidy**: feathers sorted, nest in neat rows | **Spectacles**: round reading glasses | **Archivist**: clipboard; answers questions about your stats in SQL | **Query Whisperer**: tiny table rows orbit its head |
| Math | **Dotted**: polka dots on the wings | **Geometric Plumage**: triangle patterns | **Golden Spiral**: tail curls into a spiral | **Infinite**: an ∞-shaped halo |
| French | **Bonjour**: greets you in French by time of day | **Beret**: red beret at an angle | **Parisian**: striped scarf and baguette; slips French quizzes into chirps | **Académicien**: embroidered green coat; corrects your French gently |
| Research | **Inky**: ink-stained beak tip | **Monocle**: gold monocle on a chain | **Scholar**: quill in its crest; brings facts about your video topic | **Lorekeeper**: an old book floats beside it, pages turning |

### Life-win traits (9)

| Life win | Tier 1 (5 logs) | Tier 2 (20 logs) | Tier 3 (milestone) |
| --- | --- | --- | --- |
| Video | **On Air**: a tiny "on air" light by the nest | **Director**: clapperboard; shouts "action" | **Premiere**: spotlight follows it; rolls credits (publish a video) |
| Coding without AI | **Handmade**: taps a tiny keyboard | **Wild Crest**: crest sticks up, hacker style | **Artisan**: hand-stitched feathers, "made by hand" badge (50 logs) |
| Reading | **Bookworm Buddy**: a worm friend moves in | **Reading Nook**: a tiny lamp in the nest | **Bibliophile**: perches on a stack of books (50 logs) |

### Pair combo traits (15): one for every pair of skills (Rare)

| Pair | Trait | Looks like |
| --- | --- | --- |
| AWS + Java | Backend Bird | Tiny hoodie and a sticker-covered laptop |
| AWS + SQL | Data Lake Duck | Webbed feet; paddles in a little pond |
| AWS + Math | Cost Optimizer | A tiny calculator and a coin purse |
| AWS + French | Jet-setter | A passport and a little suitcase |
| AWS + Research | Cloud Detective | Magnifying glass and deerstalker cap |
| Java + SQL | Full Stack | Balances a stack of tiny pancakes |
| Java + Math | Algorithmist | Flicks the beads of a tiny abacus |
| Java + French | Polyglot | Speech bubbles switch between French and code |
| Java + Research | Code Archaeologist | A brush and a fossilised semicolon |
| SQL + Math | Data Sage | A glowing data orb hovers beside it |
| SQL + French | Bibliothécaire | A tiny card-catalogue drawer |
| SQL + Research | Fact Checker | A red pencil; ticks marks appear beside facts |
| Math + French | Pascal's Pupil | A powdered wig and a tiny triangle of numbers |
| Math + Research | Sacred Geometry | A soft halo of geometric patterns, a nod to the video topics |
| French + Research | Sorbonne Scholar | An academic gown and a French book |

### Triple and grand combos (5, Epic)

| Trait | Needs | Looks like |
| --- | --- | --- |
| Data Engineer | AWS, SQL and Math at tier 3 | Hard hat with a data orb on top; the career-goal trait |
| Interview Ready | Java and Math at tier 3, plus 20 no-AI logs | Tiny tie and a confident strut |
| Documentary Maker | French, Research and 20 video logs | A beret plus a boom mic |
| Storyteller | Research, 20 video logs and 20 reading logs | Reads you a one-line story when a tab opens |
| Renaissance Bird | All six skills at tier 2 and fresh at once | Shimmering plumage that cycles through every skill colour |

### Habit traits (16)

| Trait | Slot | Earned by |
| --- | --- | --- |
| Early Bird | Aura: sunrise halo | Cards before 9 AM on 5 days |
| Night Owl | Face: glowing eyes, ear tufts | Cards after 10 PM on 5 days |
| Lunch Break | Held: tiny sandwich | Cards between noon and 2 PM on 5 days |
| Speed Stripes | Aura: motion lines | 25 correct answers in under 5 seconds |
| Combo Crest | Head: crest grows with best combo | Reach a 10-card combo |
| Weekend Warrior | Head: red sweatband | Study on 4 different weekends |
| Steady Wings | Plumage: calm, even glow | Active 7 of any 10 days |
| Comeback Kid | Plumage: one bright new feather | Return after 7 or more days away |
| Snack Attack | Face: chubby cheeks for a day | 20 cards in one sitting |
| Explorer | Held: tiny backpack | Every card type in one day |
| Unbothered | Aura: calm zen glow | Choose a card at the Reddit toll 10 times |
| Bug Hunter | Held: butterfly net | Solve 25 spot-the-bug cards |
| Perfectionist | Face: a gleam in one eye | 10 correct in a row with no hints |
| Deep Diver | Head: tiny snorkel | Finish a 10-minute challenge |
| Tiny Steps | Feet: little footprints trail behind | 100 warm-up cards |
| No Peeking | Face: proud closed-eye smile | Beat a weekly boss with no hints |

### Personality (voice) traits (8)

| Voice | How Pip talks | Earned by |
| --- | --- | --- |
| Chatty | Lots of small talk and encouragement | Default at Songbird |
| Punny | Bad programming and bird puns | Laugh at 10 puns (a reaction button) |
| Philosophical | Short reflections and wisdom quotes from many traditions | 30 research quests |
| Dramatic | Gasps, swoons and big reactions | 5 combos of 8 or more |
| Calm | Slow, gentle, low-pressure lines | 20 sessions after 10 PM |
| Cheeky | Teases you about Reddit (kindly) | Visit the toll screen 25 times |
| Nerdy | Fun facts about AWS, SQL and math | Tier 3 in any two technical skills |
| Bilingue | Speaks mostly French, with hints on hover | French at tier 3 |

### Nest decorations (12)

| Decoration | Earned by |
| --- | --- |
| Tiny server rack | 100 cloud puffs |
| Mini whiteboard with a schema sketch | 100 table crackers |
| Chalkboard of proofs | 100 slices of pie |
| Little espresso machine | 100 coffee beans |
| Eiffel Tower model | 100 croissants |
| Candle and old manuscript | 100 ink drops |
| Film camera | 10 video logs |
| Bookshelf | 10 reading logs |
| Hand-carved keyboard | 10 no-AI logs |
| Trophy shelf | First weekly boss beaten |
| Practice exam scroll | Beat a full AWS practice boss |
| Four-leaf clover | Find a Golden Feather |

### Rare, legendary and secret (10)

| Trait | Rarity | Earned by |
| --- | --- | --- |
| Golden Feather | Legendary | 1-in-100 chance on any correct card |
| Shiny | Legendary | 1-in-500 chance at hatch or moult: an alternate colour palette |
| Phoenix | Legendary | Pass the AWS Solutions Architect Associate exam: full flame transformation |
| Ancient | Legendary | 365 active days in total, any order |
| Rainbow Tail | Epic | 100 active days in total |
| Boss Slayer | Epic | Beat 10 weekly bosses: a tiny crown |
| Premiere Night | Epic | Publish the first video: a tiny trophy |
| Secret: Midnight Snack | Secret | Riddle: "Something stirs when both hands point up." |
| Secret: The Teacher | Secret | Riddle: "Pip wants to learn something from _you_." (write your own card) |
| Secret: Equilibrium | Secret | Riddle: "When every feather weighs the same." (all skills within one tier of each other) |

### Seasonal looks (8)

| Look | When |
| --- | --- |
| Winter Scarf | Any card in December |
| Advent Star | Open all advent-calendar cards in December |
| Party Hat | First card of the new year |
| Spring Blossom | 20 cards in April |
| Sunglasses | 20 cards in July |
| Autumn Leaf | 20 cards in October |
| Pumpkin Hat | A card on October 31 |
| Hatch-day Cake | Pip's hatching anniversary |

---

## Stage 1: Foundation and a playable core loop

**Goal:** an installable extension where every new tab shows a pixel-styled card, answering it gives satisfying feedback, and everything is logged. Pip appears only as an egg. This stage proves the loop is fun before any bird logic exists.

**Deliverables**

- [x] Repository, build setup, linting, unit tests and a script that produces an unpacked extension
- [x] Manifest V3 extension that overrides the new tab, with a fallback search box (the default search engine through the `chrome.search` API)
- [x] Pixel UI shell matching the Pixel Perch mockup: header, scene panel, card panel, bottom row
- [x] Card schema (JSON Schema or Zod) and a validator that runs in CI
- [x] About 40 starter cards, multiple choice only: SQL, AWS, Java "what does this print", French vocab and basic math
- [x] Card engine v1: warm-up ramp (easy first card), simple skill weighting, no repeats within a session
- [x] Answer feedback: correct and wrong states, XP tick, a pixel burst, a short explanation on wrong answers
- [x] Event log in IndexedDB; XP and reps computed from events
- [x] Settings page: priority dial (main, steady, treat per skill), sound on/off, data export
- [x] Egg sprite that wobbles on each card and cracks a little more each time

**Guidelines**

- Hit the performance budget from day one: first paint under 150 ms on a mid-range laptop.
- Keep cards and rules in data files. Nothing about specific cards is hard-coded.
- Keyboard first: 1, 2, 3 answer; Enter continues; Escape skips.
- Every font, sound and palette must be openly licensed (for example SIL Open Font License). Record licences in a `CREDITS.md`.

**Research for agents**

- [x] Current Manifest V3 constraints for new tab overrides, content security policy and WebAssembly.
- [x] Framework choice for a tiny, fast new-tab bundle.
- [x] Pixel art pipeline: tool (Aseprite, LibreSprite or Piskel), sprite sheet format, and how layers will be exported for stacked traits.
- [x] Final palette and fonts, tested for readability and 4.5:1 contrast.

**Done when:** the user installs the unpacked build, uses it for 7 days, and reports that opening a tab and answering one card feels quick and good.

- [ ] Stage 1 accepted by the user

## Stage 2: Pip comes alive

**Goal:** Pip hatches, eats, reacts, grows through the first four stages, and earns tier 1 and tier 2 skill traits that fade with rust. After this stage, people open the tab to check on Pip.

**Deliverables**

- [x] Layered sprite system: base bird plus slot layers (head, face, neck, plumage, held, floating, aura, tail, feet), drawn in a fixed order
- [x] Animations: idle bob, blink, eat, happy hop, sleepy, and a hatch sequence
- [x] Feeding: on a correct answer the right food flies from the card into Pip's beak, with a crunch
- [x] Hunger and mood: hunger falls slowly over waking hours; Pip falls asleep when ignored and wakes happy. It never dies or gets sick.
- [x] Naming flow at hatch _(per the user's decision, a hatch moment where Pip introduces itself; no name prompt)_
- [x] Growth stages Egg, Hatchling, Fledgling, Songbird with their thresholds
- [x] Pip engine: a pure function from event log to Pip state, with full unit tests
- [x] Tier 1 and tier 2 skill traits (12) with art and unlock reveals
- [x] Freshness score per skill, with dusty and faded looks
- [x] Speech bubbles: a line library keyed by situation (greeting, hungry, after a win, after a miss, late night), with French greetings for the Bonjour trait
- [x] Field Journal v1: earned traits, locked traits with how to earn them
- [x] A simulator script that feeds the engine 60 days of fake events and prints Pip's growth, for balancing

**Guidelines**

- Design every trait sprite against all four stages and against the dusty and faded filters before it ships.
- Pip's lines are short (under 12 words), kind and never guilt-tripping. Write at least 10 variants per situation so they don't repeat too soon.
- The reveal of a new trait is a moment: pause the card, show the trait, play the jingle, then continue.

**Research for agents**

- [x] Best practice for virtual pets and companion characters that stay motivating without guilt.
- [x] Decay curves for freshness that feel fair: test half-lives of 7, 10 and 14 days in the simulator.
- [x] Sprite layering and palette swapping (needed later for Shiny and seasonal looks).

**Done when:** a 60-day simulation produces a believable growth curve, all trait rules pass tests, and the user can name Pip and watch it gain its first traits in real use.

- [ ] Stage 2 accepted by the user

## Stage 3: Learning tracks and code challenges

**Goal:** real study value. Live SQL and JavaScript challenges, an AWS exam bank organised by exam domain, a French deck, hand-written Java cards, and research quests for the video, all scheduled by spaced repetition and the priority dial.

**Deliverables**

- [x] **SQL runner:** SQLite in WebAssembly, lazy-loaded; challenge cards with a seed dataset, an editor, a results table and checks that compare against the expected result
- [x] **SQL datasets:** an e-commerce set for interview problems, plus a small religious-history dataset (texts, translations, councils, places) so SQL practice turns up video ideas
- [x] **JavaScript runner:** sandboxed worker with a time limit for LeetCode-style math (modular arithmetic, primes, GCD, combinatorics, bit tricks, fast powers), with visible test cases
- [x] **Java cards (no execution yet):** predict the output, spot the bug in AI-written code, fill in a method checked against expected output, Java gotchas
- [x] **AWS bank:** scenario questions, "pick between lookalikes" cards and short concept cards, every card tagged with its exam domain
- [x] **Math for data:** percentiles, distributions, probability, A/B test intuition, regression basics, starting from refreshers for someone 5 years out of university
- [x] **French deck:** a reactivation track for a rusty B1 learner. Start with a quick placement, then vocab, conjugation, listening with speech synthesis and tiny dialogues, aiming back to B1 and then toward B2
- [x] **Research quests:** the user enters the current video's topic and research questions; quests are "find one source", "answer this question", "log your best quote", with a research inbox and a progress bar per video
- [x] **Scheduler:** spaced repetition (Leitner or SM-2 style) across all skills, mixed with the warm-up ramp and priority weights
- [x] **Exam focus:** per-domain accuracy, a readiness meter per domain and a weak-spot queue. No exam date or countdown.
- [x] **Card sizes:** 10-second, 1-minute and 3-to-10-minute cards, with the longer ones only offered after a win
- [x] At least 300 reviewed cards in total, about half of them AWS

**Guidelines**

- Accuracy matters more than volume. Every AWS card cites the AWS documentation page it is based on, in the card data.
- Code challenges must give useful failures: show the input, the expected and the actual output.
- Write SQL in a portable style and flag where SQLite differs from PostgreSQL or other engines interviews tend to use.
- No card should need the network.

**Research for agents**

- [x] The current AWS Solutions Architect Associate exam guide: domains, weightings and services in scope. Re-check it before writing cards, since AWS revises it.
- [x] Which SQL patterns data analyst and data engineer interviews test most (window functions, CTEs, gaps and islands, running totals, de-duplication).
- [x] Which math topics LeetCode-style problems lean on most.
- [x] A French frequency list, and how best to reactivate a B1 level that has gone unused for about ten years: what fades first (usually vocabulary and listening) and what comes back fastest.
- [x] Spaced repetition algorithms suited to mixed card types and short sessions.

**Done when:** the user can study for the AWS exam and SQL interviews on the new tab, the scheduler surfaces weak spots, and code challenges run offline with clear feedback.

- [ ] Stage 3 accepted by the user

## Stage 4: The full trait system and the game layer

**Goal:** all 107 traits and 7 species, plus the systems that make people come back: combos, loot, quests, bosses, the Reddit toll with banked minutes, and life wins.

**Deliverables**

- [x] Every trait in the catalogue, with art, unlock conditions as data, and reveal animations by rarity
- [x] Adult moult into the 7 species, seasonal re-moults, and species history in the journal
- [x] Wardrobe screen: choose which earned trait shows in each slot, plus a "surprise me" rotation
- [x] Pair combos, triple combos and Renaissance Bird, with fading tied to the parent skills
- [x] Personality voices that change Pip's line library
- [x] Nest decorations shown in the scene
- [x] Combo meter with an XP multiplier; a broken combo just resets, with no penalty
- [x] Loot: rare cards, Golden Feather, Shiny, cosmetic palettes; drop rates kept in data
- [x] Daily quests (3 small ones) and a weekly boss per main skill (an AWS mini-exam, a SQL puzzle, a LeetCode-style problem)
- [x] Life-win buttons (video, coding without AI, reading) with optional one-line notes
- [x] Reddit toll: on a listed site, show one card first; finishing it unlocks the site for the banked minutes. A visible "skip anyway" link is always there. Off by default.
- [x] Minute bank: each card banks 1 to 2 minutes for listed sites, with a daily cap the user sets
- [x] AWS architecture crafting: combine service cards into patterns (static site, decoupled worker, data lake) as a card type
- [x] Field Journal v2: all families, silhouettes, riddles, species collection, rarity counts
- [x] A balancing pass using the simulator, with three user profiles: light (3 cards a day), steady (15) and binge (40)

**Guidelines**

- Balance target for the steady profile: a new trait about every 3 to 5 days in the first two months, never a dry spell over 10 days.
- The toll must never trap the user. One click always gets through, and banked minutes are a reward, not a fee.
- Loot rewards must be cosmetic or fun. Nothing pay-to-win, nothing that can be bought.
- Show which traits are close ("3 more croissants to Beret") to create pull.

**Research for agents**

- [x] Reward schedules and loot design that stay motivating without being manipulative; check recent writing on ethical game design.
- [x] `declarativeNetRequest` versus content-script overlays for the toll, including how each behaves with single-page sites like Reddit and YouTube.
- [x] Pixel-art reveal and evolution animations in well-loved games, for inspiration (not copying).

**Done when:** the steady simulation hits the balance targets, the user has earned traits from at least four families in real use, and the toll has redirected at least some Reddit visits into cards.

- [ ] Stage 4 accepted by the user

## Stage 5: Keeping it fresh, polish and hardening

**Goal:** keep Pip interesting past week six, and make the extension robust enough to rely on every day and, optionally, publish.

**Deliverables**

- [x] Seasonal events: an advent calendar in December (one door a day), weekend raids, a night-owl mode after 10 PM with a darker palette
- [x] Gradual unlocks: new card types and screens open as Pip levels, so there is always something new to find
- [x] Pip's weekly letter: a short in-character summary of the week (skills fed, traits gained, what's getting dusty)
- [x] Write-your-own cards (also unlocks the Teacher secret)
- [x] Onboarding: hatch, pick goals, choose toll sites, all in under 2 minutes _(the questions come right after the hatch, so a card still comes first; see the research note)_
- [x] Sound pack and settings, reduced-motion mode, full keyboard support, screen reader labels
- [x] Data export and import, plus optional small backup through `chrome.storage.sync`
- [x] Error handling, migrations for saved data, and a test suite for upgrades between versions
- [ ] Chrome Web Store preparation if wanted: privacy policy, listing art, permission justifications _(skipped: personal use only, per the user's decision)_
- [ ] Stretch: run real Java in the browser for Java challenges _(not done; options and a route are in the research note)_
- [ ] Stretch: generate extra cards with an AI model using the user's own API key, always marked as generated and reviewable _(not done)_

**Guidelines**

- Every new screen still follows the pillars: a card first, no decisions to start, no guilt.
- Events add fun but never punish missing them: a missed advent door can be opened later at a small cost in feathers.
- Generated cards are opt-in, clearly labelled, and never mixed into AWS exam scoring until the user approves them.

**Research for agents**

- [x] WebAssembly options for running Java in the browser, their bundle size and start-up time.
- [x] Chrome Web Store policies for new-tab extensions and for sites that change how other sites load.
- [x] Accessibility for pixel fonts and animation-heavy interfaces.

**Done when:** the user is still opening Pip by choice after six weeks, and the build passes the accessibility and upgrade test suites.

- [ ] Stage 5 accepted by the user

---

## Stage 6: Hands-on learning

_Added Nov 29, 2026 at the user's request, after trying v0.5.0: "multiple choice is not fun", the Java cards are far too easy for someone "nearly a senior dev", the question text is hard to read, and "the more hands-on I can be, the better"._

**Goal:** most cards make you produce something (type the output, point at the bug, run a query, sort, build) instead of picking from a list, at a level that respects a near-senior developer, in text that is easy to read.

**The user's decisions (Nov 29, 2026)**

- **Java:** pitched at a near-senior developer. **No Java runner for now**: Java cards are read-and-reason (predict the output by typing it, click the faulty line, fill in the API), nothing executes.
- **Multiple choice:** a small share, at most about 1 in 5 cards in a session, kept where picking really fits (AWS "which service" trade-offs, French dialogue replies), and "think first": the options stay hidden until you've thought of your answer.
- **SQL and AWS:** intermediate. Everyday SQL and AWS basics are assumed; cards start at joins, aggregates and core services and push into window functions, query plans and Solutions Architect trade-offs.
- **Font:** Departure Mono for questions, answers and code, at multiples of its 11 px grid. Pixelify Sans stays for short labels only.

**Changes to earlier plan text** (proposed here rather than edited in place):

- _Content guidelines, "a 1 should be answerable while tired":_ a 1 is now easy **for this user** (a near-senior Java developer), not for a beginner.
- _Card types table:_ "What does this print?" is answered by typing the output; "Spot the bug" by clicking the faulty line; French vocab and listening are typed. New types: the SQL terminal replaces the plain editor, "Sort it" and "Lightning round" (sort items into buckets, one keypress each), and "Name it" (type the AWS service).
- _Pillar 1 ("the first move is one click or keypress"):_ still holds for the **first card of a session**, which the picker keeps to one-keypress cards (pick, click a line, sort). Later cards can ask you to type.
- _Stage 5 gradual unlocks:_ typed answers, click-the-line and the SQL terminal are open from the start. Hands-on cards are the point, so they no longer wait for a level.

**Deliverables**

- [x] Readable text: Departure Mono for questions, answers and code; darker hints; Pixelify Sans only for labels _(the hints already met 4.5:1 contrast, so they got bigger instead of darker)_
- [x] Typed answers for "what does this print?", French vocab and listening, numeric answers with a tolerance for estimates
- [x] Click the line: spot-the-bug cards show numbered code lines; click (or press the number of) the faulty one
- [x] Sort it and lightning rounds: items one at a time, one keypress per item
- [x] Think first: choice cards hide their options until you ask for them (not on the first card of a session, and not in exam runs)
- [x] Card mix: choice cards capped per session (`rules.json` `mix`), and a one-keypress first card
- [x] SQL terminal: a `sqlite>` prompt with history, `.tables`, `.schema`, box-drawn results; every query is checked against the mission _(ASCII tables like `.mode table`: Departure Mono has no box-drawing characters)_
- [x] Java cards rewritten for a near-senior developer
- [x] SQL cards rewritten at intermediate level, most of them in the terminal
- [x] AWS, maths and French cards reworked: fewer choice cards, more typed, click-the-line, sort and craft cards

**Research for agents**

- [x] Readable pixel fonts at body size, and how to render them crisply.
- [x] Recall versus recognition: what the research says about typed answers, "think first" and interleaving formats.
- [x] What makes a small in-browser SQL terminal feel real (the sqlite3 shell's conventions).

**Done when:** in a normal session most cards ask you to produce an answer, the Java cards feel worth a senior developer's time, and the user finds the text easy to read.

- [ ] Stage 6 accepted by the user

---

## Content guidelines and open questions

Cards decide whether Pip teaches anything, so every card follows the same rules whoever writes it, person or agent.

**Rules for every card**

- One idea per card. If it needs two explanations, split it.
- State the estimated time honestly: 10 seconds, 1 minute, or 3 to 10 minutes.
- Wrong answers that are plausible, built from real misconceptions rather than jokes.
- Every card has a short explanation (under 40 words) shown after answering, right or wrong.
- Technical facts carry a source in the card data: AWS docs, official SQL or Java documentation, a textbook.
- Difficulty 1 to 5, checked by trying it: a 1 should be answerable while tired.
- French cards give the English meaning and use the speech button; no audio files needed.
- Research quests use the user's own video topic and questions and never invent facts about religious traditions. They point to sources the user then checks.
- Tone: friendly and specific. No "Great job!" filler; Pip's reactions do that work.

**Card types to support**

| Type | Skills | Size |
| --- | --- | --- |
| Multiple choice | All | 10 sec |
| What does this print? | Java, JavaScript, SQL | 10 to 30 sec |
| Spot the bug (AI-written code) | Java, SQL | 30 sec to 1 min |
| Live query with checks | SQL | 1 to 5 min |
| Live function with tests | Math via JavaScript | 2 to 10 min |
| Scenario (pick the architecture) | AWS | 30 sec to 1 min |
| Pick between lookalikes | AWS | 10 to 30 sec |
| Craft an architecture | AWS | 1 to 2 min |
| Visual proof or estimate | Math | 30 sec |
| Vocab, conjugation, listening | French | 10 sec |
| Research quest | Video | 2 to 10 min |

**Open questions for the user**

- [ ] What is the current video topic and its main research questions?
  - _Answered in part (Nov 29, 2026):_ a sect of Catholicism that broke away in the 1900s and had a blind pope. The main research questions are still to come.
- [x] Which sites should the toll cover: only Reddit and YouTube, or others too?
  - _Answer (Nov 29, 2026):_ **Reddit only.**
- [x] Should Pip's name stay "Pip", or be chosen at hatch?
  - _Answer (Nov 29, 2026):_ **The name stays "Pip".**
- [x] Is publishing to the Chrome Web Store a goal, or is this personal only?
  - _Answer (Nov 29, 2026):_ **Personal only.** No Web Store publishing.

**How agents should work**

- Each stage starts with a short research note answering that stage's research questions, with links, before code.
- Propose departures from this plan in writing, with the reason, rather than drifting quietly.
- Keep the simulator and trait tests green; a change that breaks balance needs a note on why.
- End each stage with a build the user can install and a short changelog written in plain language.
