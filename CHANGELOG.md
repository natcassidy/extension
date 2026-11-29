# Changelog

## 0.3.0: Stage 3, learning tracks and code challenges (Nov 29, 2026)

What's new when you open a tab:

- **372 cards** (from 48): AWS 170, maths 57, SQL 52, French 51, Java 42.
  Every card cites a source, and every source link was checked.
- **AWS exam bank.** 170 cards across the four SAA-C03 exam domains, weighted
  like the exam (secure 30%, resilient 26%, high-performing 24%,
  cost-optimised 20%). Three kinds: scenarios ("a company needs…"),
  lookalikes (two services that solve nearby problems) and quick concept
  cards. Each one links the AWS documentation page it is based on.
- **Live SQL.** Write real queries against two small datasets: a shop
  (customers, orders, logins, employees…) for interview patterns, and a
  religious-history set (the 21 councils, where they met, the documents they
  produced, Bible translations). Run & Check compares your result with the
  expected one and tells you what differs ("Expected 1 row, got 12", "the
  right rows, in the wrong order"), showing both tables. 23 challenges:
  joins, anti-joins, HAVING, pivots, top-N per group, running totals, LAG,
  de-duplication, gaps and islands, recursive CTEs. Cards point out where
  SQLite differs from PostgreSQL.
- **Live code (JavaScript).** 12 LeetCode-style maths functions (GCD, primes
  and a sieve, fast modular power, n choose k, bit tricks, percentiles) with
  visible test cases: each shows the call, the expected value and what your
  code returned. Code runs offline in a sandbox and is stopped after 2
  seconds, so an endless loop can't freeze anything.
- **Java by hand.** Spot the bug in AI-written code, fill in the missing
  piece of a method (typed), and "what does this print?" gotchas.
- **Maths for data.** A refresher from means and medians through
  percentiles, the normal curve, probability and Bayes, to A/B testing,
  p-values, correlation and regression.
- **French reactivation.** Your first French cards double as a quiet
  placement (A2, B1, B2), then Pip aims at the lowest level that isn't solid
  yet. New card kinds: typed conjugation (a missing accent still counts, with
  a note), listening (the words stay hidden until you answer) and tiny
  dialogues.
- **Research quests.** The new RESEARCH screen is where you add the video
  you're working on and your research questions. After a right answer Pip
  sometimes offers a quest: find a source, answer a question from it, or log
  a quote. Everything lands in a research inbox, with a progress bar per
  video. Quests feed Pip ink drops, so the Inky and Monocle traits can now be
  earned. Pip never adds facts of its own.
- **Spaced repetition.** Pip now remembers every card in Leitner boxes: a
  right answer moves it up (due again in 1, 3, 7, 14, 30, then 60 days), a
  miss brings it back next session. Due and missed cards come first, then
  new ones, and topics you've been missing get a boost. The warm-up ramp and
  the priority dial still decide difficulty and skill.
- **Card sizes.** 10-second cards any time; 1-minute cards right after a
  win; 3-to-10-minute challenges are offered after a win ("TRY IT" or "NOT
  NOW, A QUICK ONE"), never forced, never first.
- **Exam focus.** The new EXAM screen shows readiness and recent accuracy
  per AWS exam domain, your weak spots, what's due for review, and your
  French level. "Drill weak spots" lines those cards up next. No exam date,
  no countdown.

Behind the scenes:

- The SQL engine (SQLite 3.54 via sql.js, about 340 kB compressed) loads only
  when a live SQL card is offered, in a worker with a 4-second limit per
  query. The extension's security policy now allows WebAssembly and nothing
  else; JavaScript challenges run in a separate sandboxed page with no
  network access.
- Research notes for this stage: `docs/research/stage-3.md` (the exam guide,
  SQL interview patterns, LeetCode maths, French reactivation, spaced
  repetition, runner design).
- New checks: every live SQL card's solution runs against its dataset, every
  live code card's solution passes its tests and its starter doesn't,
  `npm run check-links` fetches every source link, and the end-to-end test
  now runs a live SQL card, a live code card (including an endless loop) and
  a typed card in real Chromium.
- Open `newtab.html#card=<card-id>` to preview any card.

Known limits:

- The cards were checked by the validator, the link checker, the runner
  tests and a re-read, not yet by a person. Spot-check any card that looks
  off; the source link is under every answer.
- Java code isn't executed yet (that's a Stage 5 stretch goal); the typed
  Java cards check the missing piece against accepted answers.
- The exam's multiple-response questions ("choose two") wait for the Stage 4
  weekly boss.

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
