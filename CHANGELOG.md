# Changelog

## 0.2.0: Stage 2, Pip comes alive (Nov 29, 2026)

What's new when you open a tab:

- **Pip hatches.** After your fifth card the egg shakes, splits, and Pip
  climbs out and introduces itself ("Cheep! I'm Pip."). If you already
  answered five cards on 0.1.0, the hatch plays after your next card.
- **Pip grows up.** Hatchling at 5 cards, fledgling at 100, songbird at 500.
  Each stage is a bigger bird, and growing up gets its own little moment.
- **Feeding.** Get a card right and its food flies from your answer into
  Pip's beak. Pip chomps (with a crunch, if sound is on) and hops. A miss
  still gives Pip a crumb.
- **Moods.** Pip bobs, blinks and looks happy after a win. It gets peckish
  over the day (never sick, never worse), yawns late at night, and naps if
  you've been away a couple of hours. Any card wakes it, right or wrong, and
  it always wakes up happy.
- **Pip talks.** A speech bubble replaces the egg's caption: hatchlings
  chirp, fledglings say hello, react to wins and misses, and wonder about
  snacks. More than 100 short lines, picked so they don't repeat too soon.
- **12 traits.** Each skill's food unlocks a tier 1 trait at 10 and a tier 2
  trait at 50, once Pip is a fledgling: Caffeinated and Espresso Shot (Java),
  Fluffy and Personal Cloud (AWS), Tidy and Spectacles (SQL), Dotted and
  Geometric Plumage (maths), Bonjour and Beret (French), Inky and Monocle
  (research, once research quests arrive in Stage 3). Each new trait gets a
  reveal: the card pauses, the trait appears with a jingle, and Enter carries on.
  Food you ate before Pip was a fledgling counts, so a few traits may arrive
  at once.
- **Bonjour.** With this trait Pip greets you in French by time of day, with
  the English underneath.
- **Freshness.** Leave a skill alone and its traits slowly gather dust (after
  about 10 days), then fade to grey (after about 3 weeks). Two or three cards
  of that skill bring them right back. Traits are never taken away.
- **Field Journal.** The new JOURNAL button shows how Pip is growing, how
  fresh each skill is, the traits you've found, and the locked ones with
  what they need ("Eat 50 croissants · 12 / 50").

Behind the scenes:

- Pip's state is worked out from your answers every time, so rules can be
  rebalanced later without losing anything. Trait rules, Pip's lines and all
  the numbers (growth, hunger, naps, freshness) live in plain data files.
- A simulator (`npm run simulate`) plays 60 days of fake use to check the
  growth curve. Findings are in `docs/research/stage-2.md`.

Known limits:

- Research traits can't be earned yet: ink drops come from Stage 3's research
  quests.
- When two traits share a spot (say Spectacles and Monocle), the higher tier,
  then the newest, shows. The wardrobe for choosing comes in Stage 4.

## 0.1.0: Stage 1, the core loop (Nov 29, 2026)

What you get when you open a new tab:

- **A card is already face up.** The new tab now shows Pip's perch and one
  learning card. Click an answer, or press 1, 2 or 3 once the page has focus.
  Enter moves on, Escape skips.
- **The first card of a session is always easy**, and each right answer nudges
  the next card one step harder. A miss eases it back one step. A session ends
  after 30 minutes away, and the next one starts easy again.
- **48 starter cards**: AWS (13, tagged by exam domain), SQL (9), Java "what
  does this print?" (9), maths (9) and French vocabulary (8, with a "hear it"
  button that uses your browser's French voice). Every card has a short
  explanation and a source link. No card repeats within a session.
- **Feedback on every answer**: the right answer lights up green, a burst of
  pixels flies off it, XP ticks up in the header, and the egg wobbles.
  Optional chiptune blips (sound is off until you turn it on in the header).
- **The egg.** Pip is still an egg in this stage. It cracks a little more with
  each of your first five cards and waits there; hatching comes in Stage 2.
  Food you earn goes into the pantry under the egg, one per right answer.
- **Search box.** Type a search to use your default search engine, or a web
  address to go straight there.
- **Settings** (header button or the extension's Options): the priority dial
  (main, steady or treat for each skill; AWS starts as main), sound on or off,
  and "Export JSON" to download everything Pip has recorded.
- **Private.** Everything is stored on your device (IndexedDB and Chrome's local
  storage). Nothing is sent anywhere.

Known limits:

- Chrome puts the cursor in the address bar when a new tab opens, so the 1/2/3
  keys work after your first click on the page. Clicking an answer always works.
- No import yet (planned with backups in Stage 5).
