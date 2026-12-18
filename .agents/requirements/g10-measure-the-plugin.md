# G10 — The plugin measures itself, and the standing contract

The requirement set of record for round G10 (ledger row `global-design r15`). The
round design is `.agents/designs/g10-measure-the-plugin.md`; the source of the takes
is the SWE-CI comparison the user asked for (m10484), and the design of record's
round G4 (`plugin-global-design.md:462-472`) is what G10 implements and extends.

**Amended 2026-12-09 (round G12, ledger row `global-design r17`): the instrument's clauses are withdrawn.** The
user directed that `tools/health.mjs` be removed and it is removed. The clauses that named that file — G10-1, G10-2
and the parts of G10-5 and G10-6 that measured through it — are kept here as the record of what was withdrawn, and
are not re-opened. What stands is the gate's: `test/module-coverage.test.mjs` still holds three clauses — every
shipped module is named by a test, no module exceeds its recorded line span, no module's longest function exceeds its
recorded span — it measures the tree itself, it imports nothing under `tools/`, and the baseline fixture stays, minus
its `instrument` field, naming the gate's own header as the method.

## G10-1 The plugin can print its own counts

`tools/health.mjs` runs on the repository, writes nothing, and prints nine sections:
the shipped modules with their line counts and longest function spans; the shipped
JavaScript lines; the functions holding more than a quarter of a module; the
dependency edges; the shipped modules with no test reference; the craft corpus
(bytes, examples, the cap, the delta); the craft rules per section; the craft topics
without an addressable rule; and one "not measured" line.

**check:** `node tools/health.mjs` prints all nine sections and the "not measured"
line, and `git status --porcelain` is unchanged by the run.

**source:** `.agents/designs/g10-measure-the-plugin.md` §3; the design of record
`:367-369`.

## G10-2 Every number the instrument prints states its method

A number without its method is a claim. The instrument states how the shipped set is
derived, how a function span is measured, how a reference and an import are told
apart, how the corpus bytes are counted, and which fields are excluded. It
reproduces the design of record's recorded baseline for `derive.mjs` — `deriveGraph`
at 1143 lines (`:532`) — or states that it cannot and why.

**check:** the tool's output names each method, and the longest function it reports
for `derive.mjs` is 1143.

**source:** `.agents/designs/g10-measure-the-plugin.md` §3; the design of record
`:529-545`.

## G10-3 Counts, never scores

The instrument grades nothing: no score, no rating, no letter, no percentage that
grades. The change-risk assessment stays qualitative (Low / Medium / High with its
reasons), and the metric that cannot be measured is named rather than estimated.

**check:** the instrument's output contains no score, grade or rating; the "not
measured" line names complexity, coverage percentage, performance, bundle size,
behavioural health, the correctness of the examples in languages Node cannot run, and
the runtime behaviour of the graph's five answers.

**source:** `prompt-overlay.md:330-334` and `:343-344` (§7.3, §7.4); the design of
record `:367-369`.

## G10-4 The coverage gate can fail, and its failures are proved

`test/module-coverage.test.mjs` fails when a shipped module has no test reference,
when a module exceeds its recorded line span, and when a module's longest function
exceeds its recorded span. The recorded spans live in
`test/fixtures/health-baseline.json`, and a number that moves makes the gate red
until the round that moved it records the new number, the old number and the reason.

**check:** the gate is green now, and is proved red three times on a copy outside the
repository — a test reference removed, a line span exceeded, a longest-function span
exceeded — with each red proof recorded.

**source:** `.agents/designs/g10-measure-the-plugin.md` §4; the design of record
`:362` and `:534`.

## G10-5 The five answers are a standing contract, not a per-round promise

`test/task-graph-ops.test.mjs` builds the graph from a frozen corpus fixture, runs
the five answers, and compares their JSON byte-for-byte with
`test/fixtures/task-graph-answers.golden.json`, after exactly two named
normalisations (the volatile timestamps and the absolute workspace root). A missing
golden is red. The suite never writes the golden.

**check:** the suite is green, and is proved red when the golden changes by one byte
on a copy outside the repository.

**source:** `.agents/designs/g10-measure-the-plugin.md` §5; the design of record
`:351-353`, `:481`, `:483`; `tools/task-graph/ops.mjs:28` and `:1271`.

## G10-6 The corpus cap is advisory; the per-example caps are not

The corpus cap of 72 403 bytes is reported by the instrument — total, cap, delta,
status — and a round that exceeds it records the breach and its reason. It is not an
acceptance clause. The per-example caps the craft gate enforces (six per file, fourteen
code lines each, 1 200 characters each, 2 400 per file in total, one per rule family —
`test/craft-examples.test.mjs:96-101`) stay enforced.

**check:** the instrument prints the corpus total, the cap and the delta; the craft
gate still fails when a per-example cap is broken; the design of record's §3.6 and
this requirement file both say the corpus cap is advisory.

**source:** `.agents/designs/g10-measure-the-plugin.md` §6; the design of record
`:396-399`; `.agents/requirements/g7-worked-examples.md` G7-5.

## G10-7 Every round report says what was verified by execution

A round report ends with one line — `VERIFIED BY EXECUTION: N of M claims` — and the
reason for the rest when the number is not all of them. The ledger row carries the
same count.

**check:** this round's report and its ledger row carry the line and the count.

**source:** `.agents/designs/g10-measure-the-plugin.md` §7.

## G10-8 The round changes only what it says it changes

The round adds `tools/health.mjs`, `test/module-coverage.test.mjs`,
`test/fixtures/health-baseline.json`, `test/task-graph-ops.test.mjs` and
`test/fixtures/task-graph-answers.golden.json`; it changes `test/run.mjs` (two suite
names), `package.json` (one script), `README.md` (the suite list, the shipped-file
tree and a Health section — the README states the suite count, and `method.test.mjs`
pins it), `.gitattributes` (one rule: the golden is `-text`, so an autocrlf checkout
does not rewrite the bytes the contract compares) and the records. It touches no file
under `craft/`, `skills/` or `tools/task-graph/`, and no `index.js`.

**check:** `git status --porcelain` lists exactly the files above; `node test/run.mjs`
is green with two more suites than before.

**source:** `.agents/designs/g10-measure-the-plugin.md` §2 and §8.

## G10-9 The records tell the truth about what was not taken

The decision record names the user's instruction, the five takes, the three that land
now and the two that do not, the four things that were refused, and the fact that the
instrument landed before G2 and G3 — with the consequence that the recorded numbers
will move when those rounds land, and that a re-baseline without a record is a
defect.

**check:** `.agents/decisions/2026-12-09-the-plugin-measures-itself.md` exists and
carries all of it; the ledger row r15 names the lanes, the files, the verdicts and
the evidence.

**source:** `.agents/designs/g10-measure-the-plugin.md` §1 and §11; the user's
instructions — m10484 (which of the comparison's parts to take) and m10574 ("design first,
then implement to enhance the dsh swarm workflow").

## Amendments this round makes to the design of record

1. **§3.6's corpus cap is demoted to advisory.** The clause "the corpus grows by at most
   twenty per cent" (72 403 bytes for the five craft files) is no longer an acceptance
   clause of any round; the instrument prints the total, the cap, the delta and the
   status, and a round that exceeds it records the breach and its reason. **The
   per-example caps are not touched** — six per file, twelve code lines each, 1 200
   characters each, 1 800 per file in total, one per rule family — because they bound one
   example and the craft gate holds them (G10-6). The requirement of record's T8 is not
   contradicted: it states that examples are bounded, gated and asked for, and it never
   states the twenty-per-cent corpus cap.
2. **§4's G4 entry records that G4 landed as round G10**, ahead of G2 and G3, on the
   user's instruction; the recorded baselines are today's tree and they MOVE when those
   rounds land — a red gate, then a recorded amendment, and a re-baseline without a
   record is a defect.
3. **§4.1's order paragraph records the override.** The design's "G4 follows G2 and G3"
   stands as the design's reasoning; the override is the user's instruction, and it is
   dated so a later reader knows which is which.
4. **§3.6's per-example caps are corrected to the enforced numbers** (2026-12-09, found
   by Lane A): fourteen code lines per example, not twelve, and 2 400 characters per
   file, not 1 800 — the caps the `craft-examples` gate has enforced since 2026-12-08
   (`test/craft-examples.test.mjs:96-101`, whose header records both moves). The
   requirement of record's T8 is untouched: it states that examples are bounded, gated
   and asked for, and never states a number.
5. **§5's comparison table is re-baselined with a record** (2026-12-09): the 2026-12-08
   column's shipped-lines, over-a-quarter and craft-topic figures do not reproduce at any
   commit under the method the instrument names, so the column is kept as history and the
   measured values (6651 shipped lines, 9 functions over a quarter, 0 of 24 topics
   without a rule, 0 shipped modules named by no test, a 70 701-byte corpus) are recorded
   beside it. A re-baseline without a record is a defect; this one has one.
6. **G10-8's file list names `README.md`** (2026-12-09, found by Lane A): the README
   states the suite list and the shipped-file tree, and `method.test.mjs` pins them, so
   two new suites and one new shipped module make the README a file this round changes.
   The list was amended before the round closed, not after the fact.
7. **G10-8's file list names `.gitattributes`** (2026-12-09, found by the coordinator
   while committing): the golden is compared byte for byte, and this host's
   `core.autocrlf=true` would rewrite it on a fresh checkout — the contract would fail
   on every clone but this working copy. One `-text` rule, the rule the bundle already
   uses for the files it ships byte for byte, and the round's proof is a fresh clone
   running the suite.

The requirement of record (`.agents/requirements/global-design.md`) is **implemented, not
amended**: T1 (:16) and T7 (:112) are what this round builds, and T4 (:69) is what the
gate checks.

## The requirement this round cannot prove

That the plugin is **healthy**. The instrument counts; it does not judge, and this
round does not claim that the counts are good. The comparison with the design of
record's §5 table is re-measured and recorded in the ledger row — improvements,
regressions and unknowns reported separately — and nothing in this round may be
written as "the plugin improved" unless a number moved and the movement is recorded.
