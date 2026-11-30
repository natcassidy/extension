# Changelog

## 0.6.0: Stage 6, hands-on learning (Nov 30, 2026)

Most cards now ask you to produce something instead of picking from a list,
the Java cards are written for a near-senior developer, and the text is much
easier to read.

What's different when you open a tab:

- **Easier to read.** Questions, answers and code are set in Departure Mono, a
  pixel font made for reading, at sizes that keep its pixels crisp. The
  chunky pixel font is now only used for short labels and buttons.
- **Far less multiple choice.** Picks went from 80% of the deck to under a
  third, and a session holds at most about one pick in five. The first card
  of a session is still a single keypress.
- **Think first.** When a pick does come up mid-session, its options stay
  hidden until you press Space, so you recall the answer before you see it.
- **A real SQL terminal.** SQL cards open a `sqlite>` prompt on the dataset.
  Run any query you like: `.tables`, `.schema orders`, ↑ for history, Tab to
  complete names. Every result is checked against the mission, a near miss
  tells you what's off ("Expected 1 row, got 3"), and the first right result
  feeds Pip. Short cards hand you a broken query to fix; the longer missions
  are still there.
- **Type the output.** "What does this print?" cards (Java and SQL) want the
  exact output typed in, or the exception's name if it throws.
- **Click the bug.** Bug cards show numbered code: click the faulty line, or
  press its number. This covers Java concurrency and collections bugs, broken
  SQL, and AWS IAM policies and CloudFormation snippets.
- **Name it.** AWS cards that used to offer four service names now ask you to
  type the service. A small typo still counts and shows the right spelling;
  short names like EKS and SQS have to be exact.
- **Sort it and lightning rounds.** Items come one at a time and you drop each
  into a bucket with one key: Global, Regional or one AZ; SQS, SNS,
  EventBridge or Kinesis; true or false.
- **Java, rewritten.** 56 new cards on the memory model, locks and races,
  streams, collections, boxing, records, sealed types and virtual threads.
  Every output card was run on a real JDK 21.
- **French, the other way round.** Vocab cards give the English and you type
  the French (accents get a gentle note). Listening cards are dictation: hear
  it, type it. The speaker button on vocab cards waits until you've answered.
- **Maths with numbers.** Numeric questions take a typed number, and estimates
  accept anything close enough. Fractions such as 1/4 work too.
- **Hands-on from day one.** Typed answers, bug clicking, sorting and the SQL
  terminal are open from the start; only the Exam screen, listening, crafting
  and live JavaScript still wait for a level.

Good to know:

- The old Java cards and the SQL concept cards were replaced, so their review
  history starts fresh. Everything else, including XP, traits and the AWS exam
  meters, carries over.
- `npm run check-java` runs every Java output card on a local JDK (21 or
  later) and checks its answer.

## 0.5.0: Stage 5, keeping it fresh, polish and hardening (Nov 29, 2026)

What's new when you open a tab:

- **Weekend raids.** Every Saturday and Sunday a monster sits by the nest:
  the Off-by-One Imp, the N+1 Hydra, the Cold Start Yeti and nine more. Each
  right answer that weekend is a hit, and its health is set from your own
  pace, so a few cards can do it. Beat it for +50 XP and a place in the
  journal's new **raid log**. Miss a weekend and nothing is lost: the monster
  just waits, wounded, for the next one.
- **Advent calendar (December).** A gift box by the nest opens a calendar with
  a door a day until the 24th. Each door deals one gift-wrapped card worth
  +20 XP, right or wrong. Missed a door? Open it any day in December for 3
  **feathers** (Pip sheds one for every 10 right answers). All 24 doors earn
  **Advent Star**.
- **Night mode.** From 10 PM until morning the page goes dark: black page,
  softer panels and a night sky with a moon. Settings can make it always on
  or never.
- **Pip's weekly letter.** From Monday, an envelope by the nest holds a short
  note from Pip about last week: what it ate, what it grew, any monster you
  chased off, and which trait is gathering a little dust.
- **Teach Pip.** The TEACH button lets you write cards of your own (pick an
  answer, or type one). They join the deck marked YOURS, travel with your
  exports, and never count toward the AWS exam meters. Writing your first one
  earns the secret trait **The Teacher**.
- **Something new as you level up.** On a fresh install the easiest cards
  come first; typed answers, the Exam screen, listening cards, scenarios and
  bug hunts, research quests, crafting, the wardrobe, live SQL and JavaScript,
  and Teach Pip open between levels 2 and 8 (a few days for a steady user,
  about three weeks for a light one). The bottom row says what's next.
  **If you already use Pip, you keep everything you have.**
- **Onboarding for a new Pip.** Right after the egg hatches, Pip asks two
  quick questions: what to feed you most, and whether any site should show a
  card first. Each has a default, so Enter, Enter gets through.
- **Sound packs and volume.** Chiptune (as before), Soft or Bubbly, with a
  volume slider and a sample button in Settings. Sound is still off by
  default.
- **Motion setting.** _Follow my system_, _Reduce_ (no bobbing, shaking or
  flying food) or _Full_.
- **Keyboard and screen readers.** Press `?` for the key list. The bird has a
  spoken description (stage, mood and what it's wearing, by name), raid hits
  and advent doors are announced, and every new button has a label.
- **Import, and an optional backup in Chrome sync.** Settings can now import
  a JSON export (it asks first, then replaces what's on this device). A small
  backup in Chrome sync can be switched on: it keeps traits, stages, your
  own cards and research notes, plus as much recent card history as fits in
  about 100 kB. Off by default.

Behind the scenes:

- Research notes for this stage: `docs/research/stage-5.md` (running Java in
  the browser, the Chrome Web Store policies that touch the toll, and
  accessibility for pixel fonts and animation), with the design decisions
  for you to confirm.
- **Saved-data upgrades.** Every saved record is checked as it's read; a
  damaged one is skipped instead of breaking the page. A one-time upgrade
  step runs when the data version changes. A new test suite loads data
  shaped exactly as v0.1, v0.2, v0.3 and v0.4 saved it, and checks it
  loads, keeps every earned trait and survives an export and import.
- If part of the page crashes, Pip shows "Pip tripped over something" with a
  TRY AGAIN button instead of a blank tab, and a notice appears if events
  can't be saved.
- The simulator now counts **anything new** (traits, raid wins, unlocks,
  advent doors). For the steady profile, the longest wait for something new
  is 4.3 days on average in the first two months (worst 6). Over six months
  it's 7.8 days (worst 8), where traits alone left gaps of up to 37 days. A
  test checks it stays at 10 days or less over five months.
- The end-to-end test now also covers onboarding, gradual unlocks, the key
  list, writing and answering your own card, the raid log, night mode,
  reduced motion and importing an export.
- Not done (stretch goals): real Java in the browser (the research note says
  why and how it could be done later) and AI-generated cards. The Chrome Web
  Store item is skipped, as you decided.

## 0.4.0: Stage 4, the full trait system and the game layer (Nov 29, 2026)

What's new when you open a tab:

- **All 107 traits.** Pip can now earn every trait in the catalogue: four
  tiers per skill, life-win traits, 15 pair combos, five big combos
  (Data Engineer, Interview Ready, Renaissance Bird…), 16 habits (Early Bird,
  Night Owl, Combo Crest…), eight personality voices, twelve nest
  decorations, rare and legendary traits, three secrets with riddles, and
  eight seasonal looks. Each one has its own pixel art and its rule in
  `content/traits.json`.
- **Bigger reveals for rarer things.** Common traits pop in. Rare ones appear
  as a dark silhouette, flash white, then colour in. Epic ones shake, and
  legendary ones get a shimmering rainbow border.
- **Traits arrive in moments.** Every few days Pip shows off up to three new
  traits at once. If you earn more, the rest wait for the next moment, so
  there's nearly always something on the way. Lucky drops like the Golden
  Feather never wait.
- **Pip grows up.** After 1,500 cards on 30 different days, Pip moults into
  one of seven species, picked by what it ate most in the last month: Swift
  (AWS), Heron (SQL), Crow (maths), Woodpecker (Java), Parrot (French), Owl
  (research and reading) or Kingfisher (balanced). It moults again each
  season. The journal keeps every species Pip has been.
- **Wardrobe.** Choose which earned trait shows in each slot, hide a slot,
  pick a voice and a colour scheme, or let "surprise me" change things daily.
- **Personality voices.** Punny, Philosophical, Dramatic, Calm, Cheeky, Nerdy
  (real facts about AWS, SQL and maths) and Bilingue (in French, with the
  English underneath). Now and then Pip tries a pun; press HA! if it lands.
- **Combo meter.** Each right answer in a row adds 0.1× to your XP, up to 2×.
  A miss just resets it.
- **Loot.** About 1 card in 25 is a gold-framed rare card worth 3× XP.
  Right answers can also drop a Golden Feather (1 in 100) or a new colour
  scheme for Pip (1 in 100). Shiny Pip is a 1 in 500 chance at hatching and
  at each moult. Every rate is shown in the journal; nothing can be bought.
- **Daily quests.** Three small ones a day ("Feed Pip 3 different foods",
  "Reach a 3-card combo"…), with bonus XP. Unfinished ones just disappear at
  midnight.
- **Weekly bosses.** After a win, Pip may offer an AWS mini-exam (5
  questions, win with 4), a hard SQL puzzle or a LeetCode-style problem.
  "Not today" always works, and losing costs nothing. The EXAM screen also
  has a 20-question AWS practice exam spread across the four domains.
- **Life wins.** Three buttons under the pantry: VIDEO, NO-AI CODE and
  READING. Log one, with a note if you like, and Pip eats a berry. Tick "it
  went out" when you publish a video.
- **Craft an architecture.** A new AWS card type: pick the services that
  build a pattern (static site, decoupled worker, data lake, fan-out…). 12
  cards, each citing an AWS documentation page.
- **Field Journal v2.** Every family, counts by rarity, silhouettes for
  locked traits, riddles for secrets, the species collection, drop rates, and
  "Almost there": the traits you're closest to. The bottom row now shows the
  nearest one too ("3 more croissants to Beret").
- **The Reddit toll (off by default).** Turn it on in Settings. Opening
  Reddit then shows one quick card first. Each card you answer anywhere banks
  a minute (two for longer cards), up to a daily cap you choose. After the
  card, "Open Reddit" spends your banked minutes. **Skip anyway** is always on
  screen and lets you straight through. When the minutes run out, the next
  fresh visit shows a card again.

Changed:

- Pip becomes a fledgling at **60 cards** instead of 100, so traits start
  showing about two and a half weeks sooner if you only do a few cards a day.

Behind the scenes:

- Research notes for this stage: `docs/research/stage-4.md` (ethical reward
  design, how the toll works, reveal animations, and the balancing pass).
- The balancing simulator now runs research quests, life wins, bosses, toll
  visits and the paced reveals. For the steady profile (15 cards a day) a new
  trait arrives every 3.3 days on average in the first two months, and the
  longest wait is 8 days (12 seeds). A test keeps it that way.
- New permissions: `declarativeNetRequestWithHostAccess` and `alarms`, plus
  access to reddit.com, all for the toll. Chrome will mention Reddit when you
  reload the extension. Other sites added to the toll list are asked for
  when you add them. Pip never reads the pages; it only redirects fresh
  visits to the sites you list.
- The end-to-end test now also checks a craft card, a life win, the
  wardrobe, the practice exam, and the toll (redirect, skip, and spending
  minutes) in real Chromium, with Reddit stubbed out.

Known limits:

- Past about two months, new traits come less often (the remaining ones need
  a lot of food or a lot of days). Stage 5's seasonal events are meant to
  fill that.
- The toll catches fresh visits to Reddit, not clicks inside an open Reddit
  tab.
- "The Teacher" and "Advent Star" can't be earned yet: they need Stage 5's
  write-your-own cards and advent calendar.
- The 12 craft cards were checked by the validator, the link checker and a
  re-read, not by a person yet.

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
