# Stage 4 research note

_Nov 29, 2026. Answers the three Stage 4 research questions in
[`BUILD_PLAN.md`](../BUILD_PLAN.md#stage-4-the-full-trait-system-and-the-game-layer)
and records the design choices for the trait engine, the game layer and the
Reddit toll. The balancing results are at the end._

> **How this was checked.** Web search worked in this container, and the
> Chrome `declarativeNetRequest` reference was fetched and read directly
> (the first ~40 kB of the page; the rest was not read). The other links were
> found through search results; where only a search summary or an abstract
> was seen, it says so. The toll's redirect behaviour was then checked in
> real Chromium by the end-to-end test (`npm run test:e2e`), not just taken
> from the docs.

## 1. Reward schedules and loot that motivate without manipulating

**What the research worries about.** The recent literature maps which reward
mechanics behave like gambling. A 2025 DiGRA paper found variable-ratio
rewards and rarity tiers in 85% of the top-grossing mobile games it examined
and links loot-box features to gambling-related psychology
([DiGRA 2025](https://dl.digra.org/index.php/dl/article/download/2764/2748/2808),
search summary only). A taxonomy of dark patterns in top-grossing
games-as-a-service lists loot boxes, battle passes, limited-time offers and
pay-to-win as parts of one monetisation system
([deceptive.design](https://deceptive.design/articles/designing-for-monetization-a-taxonomy-of-dark-patterns-in-top-grossing-gaas-video-games)).
An Australian report found 95% of players had met a "dark game pattern" in
the past year and asks for published odds
([APO, 2025](https://apo.org.au/sites/default/files/resource-files/2025-04/apo-nid330381.pdf),
search summary only).

**Where the line is.** Celia Hodent's Ethical Games work draws the line at
purpose, not at randomness: variable rewards become a problem "when [they]
are used not to enhance the gameplay, but to increase players' engagement
with the business model"
([GamesBeat interview](https://gamesbeat.com/?p=338035);
[Ethical Games, ACM](https://games.acm.org/?p=1655)). Her co-authored 2025
paper on an industry code asks for monetisation and marketing that is
"honest, transparent, and protective of audiences"
([ORBi abstract](https://orbi.uliege.be/handle/2268/341471)). The
self-determination theory work cited in the Stage 2 note
([Ryan, Rigby & Przybylski, 2006](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf))
points the same way: rewards help when they signal competence, and hurt when
they feel controlling.

**What Pip does with this (rules for every agent):**

| Risk named in the research | Pip's rule |
| --- | --- |
| Random rewards that cost money or time to roll | Nothing can be bought, and no roll needs anything but a normal card. Drops ride on cards the user was answering anyway. |
| Hidden odds | Every drop rate is in `content/rules.json` (`loot`) and shown in the Field Journal ("1 in 100 on any right answer"). |
| Near misses, "almost!" | Never shown. A drop either happens or nothing is said. |
| Loss and expiry (limited-time offers, decaying currencies) | Nothing expires except the toll's daily earning cap. Seasonal looks are once-a-year treats; missing one costs nothing. Quests that aren't finished just go away at midnight, silently. |
| Rarity tiers that make you feel poor | Rarity changes only the size of the celebration. Common traits get a proper reveal too. |
| Pay-to-win | All loot is cosmetic (palettes, Golden Feather, Shiny) or a bonus of XP. No loot changes which cards you see or how food counts. |
| Streak loss aversion (Stage 2 note) | The combo meter resets to 1× on a miss with no other cost. No streak is shown anywhere. |

Variable rewards stay in, because the plan's pillar 7 asks for them and the
research objects to their *use*, not their existence: here they are tied to
learning (a right answer) and only ever add.

## 2. The toll: `declarativeNetRequest` or a content-script overlay?

**What the docs say** (read on the
[`chrome.declarativeNetRequest` reference](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)):

- Rules can block, allow, redirect or modify requests. The
  `declarativeNetRequest` permission gives implicit access only to "allow,
  allowAllRequests and block rules"; the redirect example "requires host
  permission to `*://*.example.com/*`".
- "A declarativeNetRequest rule cannot redirect from a public resource
  request to a resource that is not web accessible … even if the specified
  web accessible resource is owned by the redirecting extension." So the toll
  page must be in `web_accessible_resources`. MDN says the same for Firefox
  ([MDN, `web_accessible_resources`](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/web_accessible_resources)).
- Rules are ordered by priority, and on a tie "allow … > block >
  upgradeScheme > redirect". A higher-priority `allow` rule lets a request
  through untouched. Session rules are "cleared when the browser shuts down",
  dynamic rules persist.
- "A declarativeNetRequest only applies to requests that reach the network
  stack."

**Single-page sites.** Reddit and YouTube change pages with
`history.pushState`, which is not a network request, so neither a DNR rule nor
a content script's load event sees it. The extension-side signal is
`chrome.webNavigation.onHistoryStateUpdated`, which needs the `webNavigation`
permission; a content script has no event of its own for `pushState`
([Chrome `webNavigation`](https://developer.chrome.com/docs/extensions/reference/api/webNavigation),
[Mozilla bug 1418049](https://bugzilla.mozilla.org/show_bug.cgi?id=1418049)).

| | `declarativeNetRequest` redirect | Content-script overlay |
| --- | --- | --- |
| Catches the first visit (typed URL, link, bookmark) | Yes, before the page loads | Only after Reddit starts loading |
| Catches clicks inside Reddit | No (no new request) | Only with `webNavigation` or page hooks |
| Reads the page | Never | Runs inside every Reddit page |
| Permissions | DNR + host access for the listed sites | Host access + script injection (+ `webNavigation`) |
| Can it trap you? | No: an `allow` rule with a higher priority opens the site | Overlays can be fiddly to dismiss |
| Load cost | None on Reddit itself | A script on every Reddit page |

**Decision: a `declarativeNetRequest` redirect, no content script.** It
reacts only to the domains in the user's list, never runs code on Reddit, and
fits pillar 9. The "automatic visit" the plan targets is the first one (a
typed `r` or a bookmark); clicks inside Reddit after you chose to go are left
alone. How it works:

1. When the toll is switched on in Settings, the background worker adds one
   dynamic rule per listed site: main-frame requests to that domain redirect,
   with `regexSubstitution`, to `toll.html#<original url>`.
2. The toll page shows one card. Finishing it banks minutes. "Go to Reddit"
   spends them: the worker adds a **session** `allow` rule with a higher
   priority and an alarm that removes it when the minutes run out.
3. "Skip anyway" is always on screen and opens the site at once for
   `skipMinutes` (default 10), with no card and no cost.
4. When the minutes run out nothing happens to an open Reddit tab. The next
   fresh visit shows the toll again.

The toll is off by default, and no rule exists until it is switched on.
Reddit's host permission is declared in the manifest (it is the only site the
user picked); any other site added later is asked for at that moment through
`optional_host_permissions`.

## 3. Reveal and evolution animations, for inspiration

Search found no design write-ups specific to rarity reveals, so this leans on
general pixel-art practice and well-known examples rather than sources that
test them:

- **Silhouette first.** Pixel-art character design starts from the
  silhouette, because at low resolution the shape has to read on its own
  ([Unity blog on _Kaze and the Wild Masks_](https://blog.unity.com/fr/games/kaze-and-the-wild-masks-designing-a-great-pixel-art-character)).
  A reveal can use that: show the new shape dark first, then colour it.
- **Anticipation stretches few frames.** Pixel animators use anticipation and
  squash-and-stretch to suggest more motion than 2 to 6 frames allow
  ([Creative Bloq, 2025](https://www.creativebloq.com/3d/video-game-design/why-2d-game-art-is-thriving-in-2025-and-how-you-can-do-it-too),
  search summary).
- **Evolution as light.** The best-known pet-growing reveal surrounds the
  creature with light while it changes shape, white in early series and gold
  or blue later ([Bulbapedia, Evolution](https://bulbapedia.bulbagarden.net/wiki/Evolution)).
  Pip's Stage 2 growth flash already alternates old and new forms; the moult
  reuses it with a coloured wash per species. No art or timing is copied.

**Pip's reveal ladder** (all CSS `steps()` animation on the existing reveal
panel; reduced-motion skips straight to the end):

| Rarity | Reveal |
| --- | --- |
| Common | Pop in, 3-note jingle, one pixel burst. |
| Uncommon | Pop in, 4-note jingle, a gold border. |
| Rare | Silhouette for half a second, then a white flash into colour, 5 notes. |
| Epic | Silhouette, flash, a short shake and three bursts, 6 notes. |
| Legendary | All of the above plus a rainbow border that cycles the palette. |
| Moult (species) | The growth flash between the old and new bird, a species-coloured wash. |

## Decisions and departures (for the user to confirm)

1. **Two new slots.** The catalogue's looks need a `nest` slot (decorations
   and things "by the nest") and a `colour` slot (Shiny, Phoenix, Ancient and
   the loot palettes, which recolour the whole bird). Only one trait shows per
   slot, as the plan says; the wardrobe chooses.
2. **Adult is a stage; legendary forms are traits.** "Adult" joins the stages
   (1,500 reps and 30 active days). Phoenix and Ancient are legendary
   `colour` traits, so they stack with the species instead of replacing it.
   Phoenix is earned by pressing "I passed the exam" in the Journal (the
   extension can't know otherwise).
3. **Species art.** Each species is the songbird body with its own palette
   and one feature layer (crest, beak, tufts, tail), so every trait's anchors
   still fit. Seven full new birds would also mean re-fitting all 107 traits.
4. **Habit conditions are data.** A new condition `{"stat": …, "gte": n}`
   reads named counters the engine computes from events (active days, early
   days, best combo, toll cards…), plus `{"fresh": [skills]}` for combos and
   `{"spread": 1}` for Equilibrium. Every trait is still a data entry.
5. **Explorer** asks for 6 different card types in one day, not "every card
   type": there are 15 types now, and long ones only come after wins.
6. **Life wins** count at most 3 per kind per day toward traits and XP, so a
   tired double-click doesn't skip a tier. Berries don't count as reps, which
   stay "cards answered".
7. **Rare cards** are the "rare card" loot: about 1 card in 25 is dealt with a
   gold frame and is worth 3× XP. Rarity is decided when the card is dealt and
   saved on the answer event, so XP stays recomputable.
8. **Drops are deterministic.** Golden Feather, Shiny and palette drops come
   from a hash of the answer event, so recomputing from the log always gives
   the same loot, and revealed drops are also logged (earned is forever).
9. **Bosses.** Three weekly bosses: an AWS mini-exam (5 cards, pass at 4), a
   SQL puzzle (one hard live query) and a LeetCode-style problem (one hard
   live function). They are offered after a win, never first, and only until
   beaten that week. A 20-card **AWS practice exam** (pass at 72%, close to
   the real 720/1000) can be started from the EXAM screen; it unlocks the
   "practice exam scroll".
10. **Things that wait for Stage 5.** "The Teacher" (write your own card)
    and "Advent Star" (the advent calendar) have conditions in the data but
    can't be earned until those Stage 5 features exist. The journal says so.
11. **Trait behaviours.** Scholar quotes the user's *own* logged research
    back (never new facts, per the content rules), Archivist reports stats as
    SQL, Storyteller tells a one-line story when a tab opens, Personal Cloud
    still drizzles. Other behaviours in the catalogue (Parisian's quizzes in
    chirps, Académicien's corrections) are left as looks for now.
12. **Toll details.** "Go" spends the whole balance at once and only unlocks
    after this visit's card is answered. Each card banks 1 minute (2 for a
    card longer than 30 seconds), up to a daily cap (default 20), and the
    balance never grows past the cap. Nothing expires.

## Balancing pass

The simulator (`npm run simulate`, `src/engine/simulate.ts`) now feeds the
whole game layer: card types and sizes in realistic shares, sittings at
different times of day (so Early Bird, Lunch Break and Night Owl can happen),
research quests (about 6% of reps, so ink drops and research traits appear),
life wins, weekly boss attempts and toll visits. At the end of each active
day it plays the reveals the user would see, so the numbers count traits the
user actually *sees*, not just ones earned by the rules. The three profiles
are the plan's: light (3 cards a day, 75% of days), steady (15, 85%) and
binge (40, 90%), all at 75% accuracy.

**Targets (steady):** a new trait about every 3 to 5 days in the first two
months, never a dry spell over 10 days.

**Before tuning** (all 107 traits, plan numbers, every earned trait revealed
straight away; 5 seeds):

| Profile | First trait | Traits by day 60 | Mean gap | Longest gap (worst seed) |
| --- | --- | --- | --- | --- |
| light | day 42 | 13 | n/a | 13 (16) |
| steady | day 8 | 48 | 2.5 days | 8 (11) |
| binge | day 3 | 70 | 2.0 days | 8 (13) |

Two problems: steady users got traits faster than the target, in bursts (ten
at once the day Pip became a fledgling, six pair combos the day tier 2
landed), with an 11-day lull in one seed; and light users still waited six
weeks for a first trait, the issue flagged in the Stage 2 note.

**Changes (all in `content/rules.json`, so they can be undone):**

1. **Paced trait reveals** (`reveals`): trait reveals come in *moments* at
   least 3 days apart, each showing up to 3 traits, oldest first; the rest
   wait their turn. Earned is still forever, and the journal shows a waiting
   trait as found. Legendary drops (Golden Feather, Shiny, Phoenix, Ancient)
   never wait, and growth, moults and loot palettes are never held back. This
   is a departure from "reveal as soon as earned": it turns bursts into a
   steady trickle and keeps a store of surprises for the quieter weeks.
2. **Fledgling at 60 cards** (was 100). Light users see their first trait
   about two and a half weeks sooner. Steady and binge users barely notice.
3. **Equilibrium** now needs every skill at tier 2 or more (and all within one
   tier). At tier 1 everyone was "balanced" by day 10.
4. **Bosses are offered less often** (`bosses.offerChance` 0.25, and not
   before the third card of a sitting).

**After tuning** (12 seeds; `tests/simulate.test.ts` checks the steady
targets on six seeds):

| Profile | First trait | Fledgling | Songbird | Traits seen by day 60 | Mean gap | Longest gap (worst seed) |
| --- | --- | --- | --- | --- | --- | --- |
| light | day 24 | day 24 | — | 14 | 4.7 days | 12 (17) |
| steady | day 4 | day 4 | day 38 | 46 | **3.3 days** | **5 (8)** |
| binge | day 2 | day 2 | day 15 | 56 | 3.2 days | 5 (6) |

Steady hits both targets. Known limits:

- **Past two months the gaps grow again.** Over 180 days the steady profile's
  longest gap averages 29 days (worst seed 37), once the tier 2 and habit traits are used
  up and tier 3/4 traits (150 and 400 food) are still far off. Moults, loot,
  seasonal looks and bosses fill some of it but aren't counted as traits.
  This is exactly Stage 5's brief (keeping it fresh past week six); seasonal
  events and gradual unlocks are the planned fix.
- **Light users** still have gaps of up to two weeks: at 3 cards a day there is
  only so much to earn. The plan sets no target for them; the first trait now
  arrives before the six-week abandonment point.
- The simulator's life-win, boss and toll rates are guesses. Real use will say
  more; every rate is a number in `simulate.ts` or `rules.json`.
