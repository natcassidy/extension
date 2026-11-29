# Stage 2 research note

_Nov 29, 2026. Answers the three Stage 2 research questions in
[`BUILD_PLAN.md`](../BUILD_PLAN.md#stage-2-pip-comes-alive)._

> **How this was checked.** Web search worked in this stage's container, so
> the links below were found and read through search results. Where a source
> is a summary of a paper rather than the paper itself, it says so. The
> half-life numbers come from the simulator in this repository
> (`npm run simulate`), not from a source.

## 1. Virtual pets and companions that motivate without guilt

**What goes wrong.** The classic virtual pet runs on guilt. Early Tamagotchis
died after a few hours of neglect and showed a ghost and a headstone; later
versions softened this to an angel or a UFO, but the pet still died, and
owners often felt more responsible for it than for a real family pet
([Vice, "The Tamagotchi cemetery"](https://vice.com/en/article/the-tamagotchi-cemetery)).
The most cited academic piece is Block and Lemish, "Disposable Love: The Rise
and Fall of a Virtual Pet" (_New Media & Society_, 1999), which a course
bibliography summarises as arguing that neglect-induced death can leave
lasting guilt
([summary](https://cctp506m.github.io/tamagotchi/bibliography); the paper
itself was not read here). Guilt brings people back for a while and then
makes the app something to avoid, which is the opposite of what Pip is for.

**Streaks.** Losing a streak hurts more than keeping it feels good. Research
in the _Journal of Consumer Research_ ("On or Off Track: How (Broken) Streaks
Affect Consumer Decisions") found that people who break a streak are more
likely to stop altogether, and that a chance to repair the streak weakens the
effect ([INSEAD summary](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive)).
Duolingo says outright that its streak leans on loss aversion and that the
Streak Freeze exists to give slack on days off
([Duolingo blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit)).
A survey of 859 streak designs makes the same point from the design side:
streaks are mostly about the fear of losing them
([Mobbin](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)).

**What works.** Finch, a self-care app with a pet bird, is the closest
example of the tone Pip wants. Reviewers describe the pet as low-stakes, note
there is no leaderboard, and say the bird growing alongside you is what keeps
it pleasant to open
([Engadget](https://www.engadget.com/apps/this-self-care-virtual-pet-is-helping-me-get-my-act-together-160027169.html),
[Pratt IxD critique](https://ixd.prattsi.org/2024/09/design-critique-finch-ios-app)).
The same critique warns that too much to do before you can start puts off
someone who just wants a quick win, which Pip's pillar 1 already covers.

**Why it works.** Self-determination theory explains why a game pulls people
back: players enjoy it and return to the extent that it satisfies autonomy,
competence and relatedness, each on its own
([Ryan, Rigby & Przybylski, 2006](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf)).
For Pip that means: competence from the warm-up ramp and instant feedback;
autonomy from never being told what to do (skip is always there, no "you
should"); relatedness from a bird that notices you and reacts.

**What Stage 2 does with this:**

| Mechanic | Guilt-free version in Pip |
| --- | --- |
| Hunger | Falls slowly over waking hours only, so a night's sleep costs nothing. The lowest state is "peckish": Pip looks at the card and wonders what it tastes like. No health bar, no sickness, no death. A miss still gives a crumb. |
| Being away | Pip naps. Any card, right or wrong, wakes it, and it wakes **happy** with a wake-up line and a hop. Being away is never mentioned. |
| Rust | Fading is cosmetic and reversible: dust, then grey. Two or three review cards restore full colour. Earned traits never disappear. |
| Lines | Validated in CI: under 12 words, at least 10 per situation, and a banned list ("you should", "don't forget", "missed you", "lonely"…) fails the build. |
| Streaks | Not shown in Stage 2. Progress is total reps and the bird itself. |

## 2. Freshness decay: half-lives of 7, 10 and 14 days

Freshness follows `freshness × 0.5^(days / half-life)`, the simple exponential
forgetting model. Real forgetting curves are steeper early and flatter later
(the Ebbinghaus curve, replicated by
[Murre & Dros, 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4492928/)),
but Pip's freshness is a visible nudge, not a memory model, and one
half-life is easy to tune and explain. Each correct card adds 40 and each
miss adds 15 (capped at 100), so two or three cards bring any skill back to
full, as the plan asks. Dusty below 50, faded below 20.

From `npm run simulate` (steady = 15 cards a day on 85% of days, light = 3
cards a day on 75% of days, a 14-day break on days 30 to 43, seed 1; "dull"
counts days × skills that were dusty or faded after hatching, out of 300):

| Half-life | Dusty after | Faded after | Dull skill-days, steady / light | On return from 14 days away |
| --- | --- | --- | --- | --- |
| 7 days | 7.0 days | 16.3 days | 43 / 98 | all dusty at 25, nearly faded |
| **10 days** | **10.0 days** | **23.2 days** | **28 / 70** | **all dusty at 37** |
| 14 days | 14.0 days | 32.5 days | 8 / 44 | just under the dusty line at 50 |

**Recommendation: keep 10 days** (the plan's default, now in
`content/rules.json`).

- 7 days makes a single normal week off show dust everywhere, and a light
  user's traits look tired a third of the time. That reads as a scolding.
- 14 days barely ever shows fading, so the visible spaced-repetition signal
  that the plan wants mostly disappears.
- 10 days: a week away leaves everything fresh (100 falls to 62), two weeks
  shows dust, and grey only appears after more than three weeks away from a
  skill. The light profile sees fading mainly on skills it rarely picks,
  which is exactly the nudge intended.

**Growth curve (same simulator, no break, 5 seeds):**

| Profile | Hatches | Fledgling (100 reps) | Songbird (500 reps) | Traits by day 60 |
| --- | --- | --- | --- | --- |
| light | day 2 to 4 | day 42 to 47 | not reached | 4 to 5 |
| steady | day 1 | day 7 to 9 | day 35 to 42 | 9 to 10 |
| binge | day 1 | day 3 to 4 | day 13 to 16 | 10 (all with cards) |

Research traits can't appear until Stage 3 brings research quests, so 10 of
the 12 are reachable now. Two things to flag for the Stage 4 balancing pass
(not changed here, since they are plan numbers):

1. **Light users wait about six weeks for their first trait**, because traits
   start at Fledgling (100 reps). They still get the hatch, moods, food and
   lines in the meantime, but six weeks is also the plan's abandonment point.
   Options for later: a lower Fledgling threshold, or letting tier 1 show at
   Hatchling.
2. **Steady users hit a dry spell of about four weeks** between the last
   tier 2 trait and the next new thing. That is expected with only 12 traits;
   Stage 4's 95 more traits are meant to fill it (target: a new trait every
   3 to 5 days, never a gap over 10 days).

## 3. Sprite layering and palette swapping

**Palette swapping** keeps each pixel as an index into a palette and changes
the palette, not the image: an old console trick to get variety from one
sprite without new art
([pvigier](https://pvigier.github.io/2019/10/06/palette-swapping-with-shaders.html),
[Lorikeet for GameMaker](https://dragonite.itch.io/lorikeet)). PICO-8 does the
same with `pal()`, remapping colour indices at draw time
([Lexaloffle BBS](https://www.lexaloffle.com/bbs/?pid=77125)). The common
pitfall is tools that recolour by nearest colour instead of by index, which
smears shading ([itch.io thread](https://itch.io/post/3939620)). PNG sprites
aren't indexed, so engines that use them need a shader or a lookup step
([Defold forum](https://forum.defold.com/t/pixel-art-palette-swapping/73052)).

Pip's text-map sprites (Stage 1 decision) are already indexed: every
character is a palette index. So a swap is a character-to-character map
applied when drawing, with no shader and no new art:

- `recolour(sprite, map)` remaps codes, e.g. `{ y: 'p', o: 'u' }` for a pink
  Shiny Pip, or a plumage tint for a seasonal look.
- **Dusty** and **faded** are the same mechanism plus a pattern. Faded maps
  every colour to the grey ramp by lightness (black stays black so outlines
  hold). Dusty keeps the colours, lowers saturation one step toward
  lavender/silver, and sprinkles a fixed 1-in-4 dither of grey "dust" pixels.
  Both run per trait layer, so one skill can fade while another stays bright.

**Layering.** Each growth stage is a base bird drawn in a 32×32 frame, plus
named **anchor points** (crest, eye, beak, chest, wing, tail, feet, hand, sky).
A trait is a small sprite with an offset from one anchor, drawn in a fixed
slot order, back to front:

`aura → tail → base bird → plumage → feet → neck → face → head → held → floating`

This departs from the Stage 1 proposal ("every layer shares the full 32×32
frame, no offsets"). Reason: the bird changes shape at each stage, so
full-frame layers would need one drawing per trait per stage (3× the art,
and more again for Stage 4's seven species). Anchors let one small trait
sprite sit correctly on every stage, and a unit test checks every trait on
every stage stays inside the frame and lands on the bird. Plumage traits
(dots, triangles) are the exception: they are masks applied only where the
base bird's wing pixels are, so they follow the wing on every stage.

Animation is frame-based: the whole stack bobs one pixel (traits move with
the bird), blinks swap the eye pixels, eating opens the beak, sleeping
closes the eyes and floats a "z". The hop and the hatch shake are CSS
transforms with `steps()` timing, as in Stage 1.

## Decisions that differ from or add to the plan

1. **No name prompt.** The user decided the name stays "Pip", so "Naming
   flow at hatch" is a hatch moment where Pip introduces itself ("Cheep! I'm
   Pip."). Logged as a `stage_reached` event.
2. **Hatchlings chirp, fledglings talk.** The plan says Pip starts talking at
   Fledgling, so a hatchling's speech bubbles are chirps ("Cheep!", "Peep?").
   The only full sentence before then is the hatch introduction.
3. **Traits wait for Fledgling.** The plan says hatchlings have no traits
   and tier 1 traits can appear at Fledgling. Food eaten before then still
   counts, so several traits can arrive together the moment Pip becomes a
   fledgling. The gate is `traitsFromStage` in `content/rules.json`.
4. **Reveal events.** Pip's state is computed from card events, but the app
   also logs `trait_unlocked` and `stage_reached` when a reveal has been
   shown. This tells the app which reveals are still waiting (so closing the
   tab never loses one) and keeps "earned is forever" true even if a later
   rebalance raises a threshold.
5. **Slot choices for the 12 traits** (the plan names the look, not the
   slot): Caffeinated → aura, Espresso Shot → held, Fluffy → neck (drawn
   as cumulus puffs round the lower body; a neck ruff read as a toothy grin),
   Personal Cloud → floating, Tidy → tail, Spectacles → face, Dotted and
   Geometric Plumage → plumage, Bonjour → voice, Beret → head, Inky and
   Monocle → face. Spreading them over slots means more of them show at once.
   Where two share a slot, the higher tier shows, then the newest, until the
   Stage 4 wardrobe lets the user choose.
6. **Mood rules** (all in `content/rules.json`): waking hours 7:00 to 23:00;
   Pip naps after 2 hours without a card (30 minutes at night) and is
   "sleepy" (yawning, not asleep) after 22:00; it stays visibly happy for 3
   minutes after a win or waking up; "peckish" below 30 fullness, which takes
   about a full day away.
