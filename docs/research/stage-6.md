# Stage 6 research note

_Nov 30, 2026. Answers the three Stage 6 research questions in
[`BUILD_PLAN.md`](../BUILD_PLAN.md#stage-6-hands-on-learning) and records the
choices made for this stage. Stage 6 was asked for by the user after trying
v0.5.0: too much multiple choice, Java pitched far below a near-senior
developer, and question text that was hard to read._

> **How this was checked.** Web search worked in this container; the links
> below come from search results and were read as search summaries. This
> environment's network blocks most of their hosts, so apart from
> sqlite.org they were not opened directly; check them before relying on a
> detail. Two Java-in-the-browser sites (graalvm.org, labs.leaningtech.com)
> could not be reached at all. The font comparison, the SQL terminal and the card
> mix were checked in the real extension in Chromium, and every Java "what
> does this print?" card was compiled and run on OpenJDK 21.

## 1. Readable pixel fonts at body size

**The problem.** Questions were set in Pixelify Sans bold at 26 px and body
text in VT323 at 18 to 24 px. Pixelify's letter shapes are made for short
headlines: in a full sentence, letters like `a`, `g` and `j` slow reading
down. VT323 is narrow and its small text (hints at 18 px) is very small.
Neither was drawn on a grid that matched the sizes used, so stroke widths
varied from letter to letter.

**What I compared.** The same AWS card rendered three ways (Pixelify plus
VT323 as before, Departure Mono, and Atkinson Hyperlegible Mono). The image was
shown to the user, who picked Departure Mono.

**Departure Mono** is a monospaced pixel font by Helena Zhang under the SIL
Open Font License ([departuremono.com](https://departuremono.com/),
[GitHub](https://github.com/rektdeckard/departure-mono)). Its README says to
set it in multiples of 11 px for pixel-perfect results; the site's own
examples use 11 px and 16.5 px. Pip now uses:

| Use | Size | Grid multiple |
| --- | --- | --- |
| Small notes, hints, sort logs, the SQL terminal | 16.5 px | 1.5× |
| Answers, explanations, code, typed input | 22 px | 2× |
| Questions | 27.5 px | 2.5× |
| Reveal and boss headlines | 33 px | 3× |

Pixelify Sans stays for short labels only (buttons, the card bar, pantry
names). VT323 is no longer shipped.

**One catch found in testing.** Departure Mono has no box-drawing characters
(`┌─┐`). Result tables drawn with them came out with gaps, so the SQL terminal
uses the plain ASCII style of the sqlite3 shell's `.mode table` instead
(`+---+`), which every font has.

## 2. Recall versus recognition

The user's complaint ("multiple choice is not fun") matches what memory
research says about learning, not just taste.

- **Testing beats rereading.** Retrieval practice improves long-term retention
  more than restudying ([Roediger and Karpicke 2006, *Test-Enhanced
  Learning*](https://psychology.ecu.edu/wp-content/pv-uploads/sites/216/2019/03/Roediger-Karpicke-2006.pdf)).
  Their later review argues the effort of retrieving is what does the work.
- **Producing an answer beats picking one.** In Kang, McDermott and Roediger
  (2007), an initial short-answer test led to better final-test performance
  than an initial multiple-choice test, when feedback was given
  ([PDF](https://www.gwern.net/docs/spaced-repetition/2007-kang.pdf), read as
  a summary via [Smith and Karpicke 2014](https://learninglab.psych.purdue.edu/downloads/2014/2014_Smith_Karpicke_Memory.pdf)).
- **Multiple choice can teach the wrong answer.** Lures picked on a
  multiple-choice test later intrude as answers ([Roediger and Marsh
  2005](https://profiles.wustl.edu/en/publications/the-positive-and-negative-consequences-of-multiple-choice-testing/));
  feedback after the test removes most of that cost ([Butler and Roediger
  2008](https://mrbartonmaths.com/resourcesnew/8.%20Research/Formative%20Assessment/Feedback%20enhances%20the%20positive%20effects%20and%20reduces.pdf)).
  Both read as search summaries only. Pip already shows the right answer and an explanation after
  every card, so the remaining picks keep that protection.
- **Mixing kinds of problems helps.** Interleaved practice beat blocked
  practice on delayed tests in Rohrer and Taylor (2007), [*The shuffling of
  mathematics practice problems boosts
  learning*](https://digitalcommons.usf.edu/psy_facpub/1767/).

**What Pip does with this.**

- Most cards now ask you to produce the answer: type the output, the service
  or the French, click the faulty line, run a query, sort items.
- **Think first:** a choice card's options stay hidden until you've thought of
  your answer, which turns recognition back into recall. It is skipped for the
  first card of a session (pillar 1: one keypress to start) and in exam runs
  (the real exam shows options straight away).
- **A cap on picks:** choice cards are at most 20% of a session's answers
  (`rules.json` `mix.choiceMaxShare`). In 40 simulated 20-card sessions the
  share was 15%.
- Picks stay where picking is the real skill: AWS "which design fits this
  scenario" questions (the exam's format) and French dialogue replies.

## 3. What makes a small SQL terminal feel real

The sqlite3 command-line shell sets the conventions an SQL user expects
([sqlite.org/cli.html](https://www.sqlite.org/cli.html)):

- A `sqlite>` prompt, with continuation lines for multi-line statements.
- Dot-commands are handled by the shell, not by SQLite: `.tables` lists
  tables, `.schema PATTERN` prints `CREATE` statements, and `.mode` sets the
  output style (`box`, `table`, `markdown` and `json` were added in 3.33.0).

**Pip's terminal** keeps those conventions and adds what a learning card
needs:

- `.tables`, `.schema [table]` (read from the real `sqlite_master`), `.help`,
  `.clear`, plus `.expected` (show the mission's result) and `.mission`.
- ↑ and ↓ for history (kept across cards in the same tab), Tab completion of
  table names, column names and keywords, Enter to run, Shift+Enter for a new
  line.
- Every query you run is compared with the mission. A near miss says what's
  different ("Expected 1 row, got 3"); the first matching result feeds Pip.
- Each query runs on a fresh copy of the dataset, so nothing can break it.
- Short cards (20 to 90 seconds) start with a broken or gapped query to fix.
  The longer missions from Stage 3 are kept.

## Other choices

- **No Java runner** (the user's decision). Java cards are read-and-reason.
  To keep them correct anyway, `npm run check-java` compiles and runs every
  "what does this print?" card on a local JDK (21 or later) and compares the
  real output with the card's answer. All 22 pass on OpenJDK 21. CI has no
  JDK, so this is run by hand after changing Java cards.
- **Typo tolerance for names.** "Name it" cards accept one slip per word of 5
  to 11 letters (two from 12 letters) and show the right spelling. Words under
  5 letters must match exactly, so EKS is never accepted for ECS, or gp2 for
  gp3.
- **Dictation ignores punctuation** but still notices accents, which get the
  same gentle note as before.
- **Gradual unlocks:** typed answers, click-the-line, sort and the SQL
  terminal are open from the start. Exam focus opens at level 2, listening at
  3, craft and live JavaScript at 4.

## Card counts

| | Before (v0.5.0) | After (v0.6.0) |
| --- | --- | --- |
| Cards | 384 | 420 |
| Pick an answer | 309 (80%) | 121 (29%) |
| Typed (output, names, French, numbers, fill-ins) | 20 | 193 |
| Click the line | 0 | 38 |
| Sort and lightning rounds | 0 | 11 |
| SQL terminal | 23 | 33 |
| Live JavaScript, craft | 24 | 24 |

Java was rewritten from scratch (56 cards: concurrency, the memory model,
collections, streams, boxing, records, sealed types). SQL keeps its live
missions and adds fix-its, predictions, click-the-line, sorts and index
questions (62 cards). AWS dropped five beginner cards, turned 78 name answers
into typed "Name it" cards, and added 17 hands-on cards: IAM and bucket
policies and CloudFormation snippets to fix, and sort and lightning rounds.
