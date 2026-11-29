# Stage 3 research note

_Nov 29, 2026. Answers the five Stage 3 research questions in
[`BUILD_PLAN.md`](../BUILD_PLAN.md#stage-3-learning-tracks-and-code-challenges),
re-checks the starred WebAssembly fact from Stage 1, and records the design
choices for the runners and the scheduler._

> **How this was checked.** At the start of this stage the container could not
> reach docs.aws.amazon.com or developer.chrome.com. A personal cloud
> environment called "extension" was created for this repository that allows
> docs.aws.amazon.com, aws.amazon.com, developer.chrome.com, www.sqlite.org
> and en.wikipedia.org (later also www.postgresql.org, docs.oracle.com,
> en.wiktionary.org and leconjugueur.lefigaro.fr, the other sites cards cite).
> After that the AWS exam guide PDF, the Chrome CSP and sandbox pages and the
> SQLite pages below were downloaded and read directly, and every card's
> source link was fetched by `npm run check-links` (see "Card review" at the
> end). The other links in this note (prep blogs, papers, the Anki and FSRS
> pages, the CEFR page, SuperMemo) could not be opened from the container;
> they were found through web search results or are well-known references,
> and where a source is a blog or a summary rather than a primary source, it
> says so.

## 0. The starred Stage 1 fact: WebAssembly and the extension CSP (re-checked)

Read on [Manifest: content_security_policy](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy)
and [Manifest: sandbox](https://developer.chrome.com/docs/extensions/reference/manifest/sandbox):

- The default `extension_pages` policy is `script-src 'self'; object-src 'self';`
  and with it "WebAssembly will be disabled". The minimum Chrome enforces is
  `script-src 'self' 'wasm-unsafe-eval'; object-src 'self';`, and it "cannot be
  relaxed beyond this minimum" (`'unsafe-eval'` is an install-time error). So
  the Stage 1 note was right: sql.js needs `'wasm-unsafe-eval'` and nothing more.
  The policy covers "page and worker contexts", so a Web Worker started from
  an extension page can compile WebAssembly too.
- Sandboxed pages "won't have access to extension APIs, or direct access to
  non-sandboxed pages (it may communicate with them using `postMessage()`)",
  run in a unique origin, and have their own CSP. The default sandbox CSP
  allows `'unsafe-eval'`. A custom one "MUST include the `sandbox` directive
  and MUST NOT have the `allow-same-origin` token".

**Tested in this container, not just read:** a throwaway extension with a
sandboxed page that starts a Worker from a `blob:` URL and runs code with
`new Function` inside it was loaded into Chromium with Playwright. The
function ran and returned its result to the new tab by `postMessage`, and a
`while (true) {}` was stopped by `worker.terminate()` after the time limit
without freezing the page. That is the JavaScript runner's design (section 6).

## 1. The AWS Solutions Architect Associate exam guide (SAA-C03)

Source: the official exam guide, [HTML](https://docs.aws.amazon.com/aws-certification/latest/examguides/solutions-architect-associate-03.html)
and [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.pdf),
read on Nov 29, 2026. Its change history lists **version 1.0 (Aug 28, 2026)
and version 1.1 (Oct 29, 2026)**. Version 1.1 only changed the service lists
(Amazon Elastic Transcoder left the in-scope list). No newer exam code was
announced in the guide. Re-check it before each big batch of AWS cards; AWS
says guide updates come "approximately one month before" the exam changes.

**Format.** 50 scored questions plus 15 unscored ones (not marked). Scaled
score 100 to 1,000, pass at 720, compensatory (no per-domain pass mark). Two
question types: multiple choice (one right answer, three distractors) and
multiple response (two or more right out of five or more). "Distractors are
generally plausible responses", the same rule as Pip's content guidelines.

| Domain | Weight | Task statements |
| --- | --- | --- |
| 1. Design Secure Architectures | 30% | 1.1 secure access to AWS resources (IAM, Identity Center, STS, SCPs, Control Tower, MFA, resource policies, shared responsibility) · 1.2 secure workloads (VPC security groups, NACLs, NAT, subnets, WAF, Shield, Cognito, GuardDuty, Macie, Secrets Manager, VPN, Direct Connect) · 1.3 data security controls (KMS, ACM, encryption at rest and in transit, key policies and rotation, backups, lifecycle) |
| 2. Design Resilient Architectures | 26% | 2.1 scalable, loosely coupled (API Gateway, SQS, SNS, EventBridge, Step Functions, Lambda, Fargate, ECS/EKS, ALB, caching, read replicas, CDN) · 2.2 highly available and fault tolerant (AZs, Regions, Route 53, DR strategies with RPO and RTO, RDS Proxy, quotas, X-Ray, immutable infrastructure) |
| 3. Design High-Performing Architectures | 24% | 3.1 storage (S3, EFS, EBS, hybrid) · 3.2 compute (EC2 types, Auto Scaling, Lambda memory, Batch, EMR) · 3.3 databases (Aurora, DynamoDB, ElastiCache, read replicas, capacity units, Provisioned IOPS) · 3.4 networking (CloudFront, Global Accelerator, PrivateLink, subnets, load balancing) · 3.5 ingestion and transformation (Kinesis, Glue, Athena, Lake Formation, DataSync, Storage Gateway, Quick) |
| 4. Design Cost-Optimized Architectures | 20% | 4.1 storage (S3 classes and lifecycles, EBS volume types, FSx, Requester Pays, Snow Family) · 4.2 compute (Spot, Reserved Instances, Savings Plans, instance families, ALB vs NLB vs GWLB, hibernation) · 4.3 databases (DynamoDB vs RDS, serverless, snapshots, DMS) · 4.4 networking (NAT gateway per AZ vs shared, VPC endpoints, data transfer between AZs and Regions, Transit Gateway vs peering, Direct Connect vs VPN) |

**In scope** (abridged from the guide's list): Athena, EMR, Glue, Kinesis,
Lake Formation, MSK, OpenSearch, Quick, Redshift; AppFlow, EventBridge, MQ,
SNS, SQS, Step Functions; Budgets, Cost Explorer, CUR, Savings Plans; Batch,
EC2, EC2 Auto Scaling, Elastic Beanstalk, Outposts, Wavelength; ECR, ECS, EKS;
Aurora, Aurora Serverless, DocumentDB, DynamoDB, ElastiCache, Keyspaces,
Neptune, RDS; X-Ray; Amplify, API Gateway; Comprehend, Lex, Polly,
Rekognition, SageMaker AI, Textract, Transcribe, Translate; CloudFormation,
CloudTrail, CloudWatch, Compute Optimizer, Config, Control Tower,
Organizations, Systems Manager, Well-Architected Tool; DataSync, DMS,
Application Migration Service, Snow Family, Transfer Family; Client VPN,
CloudFront, Direct Connect, ELB, Global Accelerator, PrivateLink, Route 53,
Site-to-Site VPN, Transit Gateway, VPC; ACM, CloudHSM, Cognito, Detective,
Directory Service, Firewall Manager, GuardDuty, IAM Identity Center,
Inspector, KMS, Macie, Network Firewall, RAM, Secrets Manager, Security Hub,
Shield, WAF, IAM; Fargate, Lambda; Backup, EBS, EFS, FSx, S3, S3 Glacier,
Storage Gateway.

**Out of scope** (so no cards): Lightsail, MWAA, CDK, CodeBuild/CodeCommit/
CodeDeploy, Cloud Map, IoT, GameLift, Braket, Ground Station and others in the
guide's list.

**What this means for the AWS bank.** Cards are tagged `aws-domain:1..4` and
spread by the weights: about 30/26/24/20 of every 100 cards. The readiness
meter weights domains the same way. Card types follow the guide's two kinds
of item: scenario cards ("a company needs…, which solution…") with three
plausible options, lookalike cards (two or three services that solve nearby
problems), and short concept cards for one fact. Multiple-response items are
left for the Stage 4 boss (a mini-exam), since a 10-second card should have
one answer.

## 2. SQL patterns that analyst and data engineer interviews test most

Sources are prep guides and blogs, not primary research, but they agree
closely: [DataCamp's SQL interview questions](https://www.datacamp.com/blog/top-sql-interview-questions-and-answers-for-beginners-and-intermediate-practitioners),
[DataLemur on window functions](https://datalemur.com/blog/sql-window-functions-interview-questions),
[techinterview.org, "The SQL patterns behind almost every interview question"](https://www.techinterview.org/post/3233476262/sql-interview-question-patterns/),
and [30 patterns for data engineers (dev.to)](https://dev.to/de_clerke/sql-interview-problems-for-data-engineers-30-patterns-that-actually-get-asked-4npk).

In rough order of how often they come up:

1. **Joins and aggregation**: `GROUP BY` with `HAVING`, `LEFT JOIN` to find
   rows with no match ("customers who never ordered"), counting with `NULL`s.
2. **Ranking and top N per group**: `ROW_NUMBER`, `RANK`, `DENSE_RANK` over a
   partition ("best-selling product per category", "second highest salary").
3. **De-duplication**: number rows within each key with `ROW_NUMBER()` and
   keep row 1. Effectively top N per group with N = 1.
4. **Running totals and moving averages**: `SUM(...) OVER (ORDER BY ...)`
   with a frame (`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`).
5. **Period over period**: `LAG`/`LEAD` for month-over-month growth.
6. **CTEs** to break a query into steps; recursive CTEs for date spines and
   hierarchies.
7. **Gaps and islands**: date minus `ROW_NUMBER()` is constant across a run
   of consecutive days, so grouping by it finds streaks; sessionizing events.
8. **Conditional aggregation / pivot**: `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`.
9. **Retention and funnels**: first event per user, then later events
   relative to it.
10. **"Why is this slow"**: indexes, `SELECT *`, functions on indexed
    columns, `EXPLAIN`.

**SQLite versus PostgreSQL and other engines** (the plan asks cards to flag
these). Read on [SQLite quirks](https://www.sqlite.org/quirks.html),
[window functions](https://www.sqlite.org/windowfunctions.html) and
[SELECT](https://www.sqlite.org/lang_select.html). The engine shipped in
sql.js 1.15.2 is SQLite 3.54.0 (checked with `select sqlite_version()`).

- Flexible typing: a column's declared type is a preference ("affinity"),
  not a rule. Postgres rejects `'abc'` in an `INTEGER` column; SQLite stores it.
- No date type: dates are ISO-8601 text here, so cards use `date()`,
  `strftime()` and string comparison. Postgres uses `DATE`, `INTERVAL`,
  `date_trunc`, `EXTRACT`.
- `7 / 2` is `3` in both SQLite and Postgres (integer division), but `5 / 2.0`
  is needed for a decimal. Cards that compute rates multiply by `1.0`.
- No `BOOLEAN` type: true/false are 1/0.
- Double-quoted strings fall back to string literals if no column matches, a
  "misfeature" that hides typos. Cards always use single quotes for strings.
- `RIGHT` and `FULL OUTER JOIN` work in this SQLite version (added in 3.39),
  so the e-commerce cards can use them; older SQLite builds lack them.
- Window functions, `FILTER`, `NULLS FIRST/LAST` and recursive CTEs all work
  as in Postgres. `QUALIFY` (Snowflake, BigQuery, DuckDB) does not exist in
  either; cards filter window results in an outer query or CTE.

## 3. Math topics LeetCode-style problems lean on most

LeetCode's own tag list could not be read (no access to leetcode.com), so
this comes from mirrors of its tags and pattern guides:
[NeetCode-style number theory templates](https://lufftw.github.io/neetcode/patterns/math_number_theory/templates),
[walkccc's LeetCode "Mathematics" topic list](https://walkccc.me/LeetCode/topics/algorithms/mathematics/)
and [a math cheat sheet for interviews](https://yennj12.js.org/CS_basics/cheatsheets/math.html).
They agree on a short core:

- **GCD and LCM** (Euclid's algorithm; `lcm = a / gcd * b` to avoid overflow).
- **Primes**: trial division to √n, the Sieve of Eratosthenes (Count Primes, #204).
- **Modular arithmetic**: `(a * b) % m` at every step, the `1e9 + 7` modulus,
  negative remainders in JavaScript and Java (`-7 % 3 === -1`).
- **Fast power**: binary exponentiation, O(log n), with and without a modulus (Pow(x, n), #50).
- **Combinatorics**: n choose k with Pascal's triangle or multiplicative
  formula; counting paths in a grid.
- **Bit tricks**: `n & (n - 1)` clears the lowest set bit (power of two
  test, counting bits), XOR to find the single number, shifts.
- **Digits and bases**: digit sums, reversing an integer, palindromes, base
  conversion.

JavaScript wrinkle: numbers are doubles, so integers are exact only up to
2^53 - 1 (`Number.MAX_SAFE_INTEGER`). Modular products of two numbers near
1e9 overflow that, so cards that multiply under a modulus use `BigInt` or keep
values small, and say which.

**Math for data** (the plan's other math track) follows a refresher order for
someone five years out of university: mean, median and mode; percentiles and
quartiles; spread (range, IQR, standard deviation); the normal distribution
and the 68-95-99.7 rule; basic probability (and, or, complements,
independence, conditional probability, Bayes); expected value; sampling and
the standard error; A/B test intuition (significance, p-values, power,
practical vs statistical significance, peeking); correlation vs causation;
simple linear regression (slope, intercept, R²). Those cards cite the
matching Wikipedia articles, which the link checker can reach; an open
textbook such as [OpenStax Introductory Statistics](https://openstax.org/details/books/introductory-statistics-2e)
covers the same ground in order, for anyone who wants more than a card.

## 4. A French frequency list, and how to reactivate a rusty B1

**Frequency list.** The standard learner's list is Lonsdale and Le Bras,
[_A Frequency Dictionary of French: Core Vocabulary for Learners_](https://mitpressbookstore.mit.edu/book/9780415775311)
(Routledge, 2009): the 5,000 most frequent words from a 23-million-word
corpus of spoken and written French. It is a paid book, so Pip does not copy
it; the vocab cards pick high-frequency everyday words that any such list
puts near the top (être, avoir, faire, aller, pouvoir, vouloir, falloir,
devoir, savoir, temps, chose, monde, jour, fois…) and the CEFR level of the
grammar comes from the Council of Europe's
[Common European Framework of Reference](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions).
Card sources point at free references: [Wiktionary](https://en.wiktionary.org/)
for word meanings and [Le Conjugueur (Le Figaro)](https://leconjugueur.lefigaro.fr/)
for conjugation tables.

**What fades and what comes back.**

- Bahrick's 50-year study of school Spanish found retention is predicted by
  how well it was learned in the first place, and that after a steep early
  loss what remains stabilises in a "permastore" for decades
  ([Bahrick 1984, PubMed](https://pubmed.ncbi.nlm.nih.gov/6242406/)).
  A B1 certificate is well past the point where much of the core survives.
- **Productive skills fade faster than receptive ones**, and recall fades
  faster than recognition; the most basic vocabulary is the most durable
  ([Mickan, McQueen and Lemhöfer 2019, _Frontiers in Human Neuroscience_](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2019.00397/full),
  a review). That corrects the plan's guess ("usually vocabulary and
  listening"): what the literature says goes first is _producing_ words and
  forms (speaking and writing recall), and less frequent vocabulary. Listening
  comprehension suffers in practice too, mostly because real speech is fast,
  which is a separate problem from forgetting.
- **Relearning is much faster than first learning** ("savings"), even for
  words that seem completely gone (same review, citing Hansen, Umeda and
  McKinney 2002 on relearning L2 vocabulary).
- Spacing matters more than volume: Bahrick and colleagues found recall was
  best for vocabulary reviewed at 30-day intervals, compared with shorter
  ones ([Bahrick 1987 PDF via Gwern](https://www.gwern.net/doc/psychology/spaced-repetition/1987-bahrick.pdf)).

**The reactivation track that follows from this:**

1. **Placement, folded into the first cards.** Pillar 1 rules out a test
   screen, so the first six French cards a user sees are a placement set
   spanning A2, B1 and B2. Pip counts them silently and starts the deck at
   the level where most were right. The level is shown in the Exam focus
   panel and rises as accuracy holds above 80%.
2. **Recognition first, then recall.** Vocab cards are multiple choice (easy,
   fast wins, they reactivate receptive knowledge), then typed conjugation
   cards ask for production, which is what faded most.
3. **Listening with speech synthesis.** Listening cards play a sentence and
   hide the text until answered. The browser's French voice is used; no
   audio files.
4. **Tiny dialogues**: one line of conversation, pick the natural reply.
5. Aim back at B1, then B2 (the subjunctive, more connectors, idioms).

## 5. Spaced repetition for mixed card types and short sessions

Sources: [Anki manual: what spaced repetition algorithm](https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm),
[FSRS (open-spaced-repetition on GitHub)](https://github.com/open-spaced-repetition/fsrs4anki/wiki),
[SuperMemo's description of SM-2](https://super-memory.com/english/ol/sm2.htm),
and [Leitner system (Wikipedia)](https://en.wikipedia.org/wiki/Leitner_system).

| Algorithm | State per card | Strengths | Problems for Pip |
| --- | --- | --- | --- |
| Leitner boxes | One box number | Easy to explain and to show ("box 3 of 6"); a miss sends the card back to box 1; works from the event log with no tuning | Fixed intervals ignore how hard a card is |
| SM-2 | Interval, repetitions, ease factor | Per-card intervals; 1987, used by early Anki | Needs a self-graded 0–5 quality; a card that was once hard keeps a low ease forever ("ease hell") |
| FSRS | Stability, difficulty, retrievability | Best predictions in the open benchmark; Anki's newer default option | Needs per-user parameter fitting to shine; harder to explain and test; tuned for daily review of large decks |

**Choice: Leitner boxes with expanding intervals**, computed from the event
log. Reasons: Pip has right/wrong answers, not self-grades (SM-2's 0–5 scale
would be a decision every card, against pillar 1); sessions are short and
mixed, so the scheduler's job is mostly "which due card next" rather than
precise intervals; boxes are deterministic and easy to test; and because
state is recomputed from events, swapping in FSRS later is a pure function
change with no data migration. Intervals live in `rules.json`
(`srs.intervalsDays`: 0, 1, 3, 7, 14, 30, 60). The 30 and 60-day boxes follow
the Bahrick spacing result above.

How it mixes with the rest:

- **Warm-up ramp first.** Difficulty is still chosen by the ramp. The
  scheduler only reorders cards _within_ the allowed difficulty window.
- **Priority dial second.** The skill is still chosen by the dial's weights.
- **Inside the skill**: due reviews first (most overdue first, missed cards
  most of all), then new cards, then cards not yet due. A small random share
  keeps it from being predictable.
- **Weak spots**: tags (AWS domains, SQL patterns) with under 70% accuracy
  over the last 20 answers get a weight boost, and missed cards come back in
  the next session (box 1 is due after 0 days).
- **Card sizes**: 10-second cards any time; 1-minute cards only right after a
  correct answer; 3-to-10-minute cards (live SQL, live JavaScript, research
  quests) are _offered_ after a win with a "not now" that is always one key
  away (pillar 3).

## 6. Runner design

**SQL.** sql.js 1.15.2 (MIT; SQLite compiled to WebAssembly, 685 kB `.wasm`
plus a 49 kB loader), pinned to a release more than two weeks old. It runs
in a dedicated Web Worker started from the new tab, so a runaway query (a
recursive CTE without a stop) can be killed with `terminate()` after a time
limit without freezing the page. The worker and the wasm file are only
fetched when the first live SQL card is offered (pillar 10). Each card names a
dataset; the worker builds a fresh in-memory database from the dataset's seed
script for every check, runs the user's query and the card's reference
solution, and compares the two results (column count, row count, values;
order only when the card says the order matters). Failures show the expected
and the actual rows.

**JavaScript.** A sandboxed extension page (`sandbox.html`, no extension
APIs, unique origin, `connect-src 'none'` so user code can't reach the
network) is embedded as a hidden iframe. For each run it starts a Worker from
a `blob:` URL, builds the user's function with `new Function` inside that
worker, runs the card's test cases, and posts back input, expected and
actual for each. A 2-second limit terminates the worker. The extension's own
pages keep the strict CSP and never evaluate code.

**Card review.** "Reviewed" in this stage means: every card passes the schema
(one answer, distinct choices, explanation under 40 words, a source), every
source URL (310 distinct links, AWS and otherwise) was fetched and returned
HTTP 200 on Nov 29, 2026 (`npm run check-links`), every live SQL card's reference solution runs
against its dataset and every live JavaScript card's reference solution
passes its own tests in the unit tests, and the agent re-read each card for
one idea per card and plausible distractors. Nobody else has reviewed them
yet; the user's own spot-check is the next step.
