# G10 Lane A — the plugin measures itself: the health instrument and the module-coverage gate

Board task: `task-22` (revision 7), the G10 round's Lane A. Requirement set of record:
`.agents/requirements/g10-measure-the-plugin.md` (G10-1 … G10-9). Round design:
`.agents/designs/g10-measure-the-plugin.md` §3, §4, §6, §7, §8.

**Files this lane owns and changed**

| File | Change |
| --- | --- |
| `tools/health.mjs` | new — the instrument (461 lines) |
| `test/module-coverage.test.mjs` | new — the gate (321 lines, 13 checks) |
| `test/fixtures/health-baseline.json` | new — the recorded spans (134 lines) |
| `package.json` | one line: `"health": "node tools/health.mjs"` |

No file under `craft/`, `skills/`, `tools/task-graph/` or `index.js` was touched. No git write
command was run by this lane. The scratch used while measuring lives outside the repository, in
`D:\project\g10\` (the probes, the baseline generator, the four control copies). The lane report
itself (this file) is the only `.agents/` file it wrote.

---

## 1. The instrument — `tools/health.mjs`

One file, Node ESM, no external dependencies. Its only import is the repository's own
`craft/parse-craft.mjs` — the parser the craft gate uses — so the instrument and the craft gate
count the same sections, the same bullets and the same example blocks. It reads the tree, prints
nine sections plus the METHODS header, and writes nothing: it never edits a file, never runs the
suite, and never ranks the code.

Two methods decide what the numbers mean, and both are stated in the header:

* **the shipped set** — `package.json`'s `files` list, expanded; a `.js`/`.mjs` file under one of
  those entries; the `test/` subtree is excluded (a test is not a module). The manifest stays the
  source of truth, so a module added to the shipped set is measured the day it is added.
* **the function span** — from a top-level function declaration's line to the line before the next
  top-level function declaration; the last one runs to the end of the file. A module whose
  functions are all arrow constants has no measured function, and the header says so.

The span rule is not a guess: it is the rule that reproduces the design of record's three recorded
spans — `deriveGraph` 1143, `buildSwarmToolDefinitions` 676, `createOps` 961 — **at every commit
in this repository's history**. The design's prose ("any top-level statement") gives `createOps`
924, which does not reproduce the recorded 961; the instrument therefore uses the
declaration-to-declaration rule and states it. That difference is finding F6 below.

### 1.1 The output, verbatim (`node tools/health.mjs`, exit 0)

```
THE PLUGIN'S HEALTH — counts only
Repository: D:\project\dsh-plugins\dsh-swarm-workflow
Measured: the tree as it is. The instrument writes nothing, runs nothing and ranks nothing.

METHODS
  shippedSet    package.json's `files` list, expanded; a shipped module is a .js or .mjs file under one of those entries; the test/ subtree is excluded (a test is not a module)
  lineCount     the file's lines: the text split on LF with CRLF normalised and one trailing empty segment dropped, so a file ending in a newline does not gain a line
  functionSpan  from a top-level function declaration's line to the line before the next top-level function declaration; the last one runs to the end of the file; a declaration is a line at column 0 that opens a function; a module whose functions are all arrow constants has no measured function
  reference     a file under test/ whose text contains the module's repository-relative path; a data fixture under test/fixtures/ is not a reference — it names every shipped module by construction — and a mention in a string counts, which is a weak spot and is printed as such
  import        a static import or re-export specifier in that file which resolves to the module
  corpusBytes   the file's bytes on disk, UTF-8, exactly as stored
  craftCounts   the section counts come from the repository's craft parser; the bullet counts count rule bullets only; a section's rules are its bullets plus its labelled rule paragraphs (`**The principle.** ...`), which is how the shared craft states them; the example character counts count the example block as the file carries it (its description, its fence, its code), the same way test/craft-examples.test.mjs counts it
  craftExcluded the 'How to use this file' preamble is excluded from the thinnest-section list and from the topic count; headings and prose are not bullets; the fence lines are not example code
  caps          the advisory corpus cap is 72403 bytes (G7, demoted to advisory in round G10); the example caps are the craft gate's (6 per file, 14 lines, 1200 characters per example, 2400 characters per file)

1. SHIPPED MODULES (10)
  client.js — 148 lines; longest function none measured
      referenced by: test/client-registration.test.mjs
      imported by:   —
  craft/inject.mjs — 411 lines; longest function selectCards (156 lines, from line 138)
      referenced by: test/craft-inject.test.mjs, test/method.test.mjs
      imported by:   —
  craft/parse-craft.mjs — 278 lines; longest function parseExamples (37 lines, from line 133)
      referenced by: test/craft-examples.test.mjs
      imported by:   —
  index.js — 2234 lines; longest function buildSwarmToolDefinitions (676 lines, from line 1286)
      referenced by: test/capability-probe.test.mjs, test/client-registration.test.mjs, test/craft-inject.test.mjs, test/encoding.test.mjs, test/gating.test.mjs, test/lib/host-cordis.mjs, test/method.test.mjs, test/render-prompt.test.mjs, test/skill-stamp.test.mjs, test/swarm-graph.test.mjs, test/swarm-tools.test.mjs
      imported by:   test/capability-probe.test.mjs, test/craft-inject.test.mjs, test/gating.test.mjs, test/render-prompt.test.mjs, test/swarm-graph.test.mjs
  tools/health.mjs — 461 lines; longest function none measured
      referenced by: test/module-coverage.test.mjs
      imported by:   —
  tools/task-graph/build.mjs — 122 lines; longest function printSummary (33 lines, from line 64)
      referenced by: test/task-graph-build.test.mjs, test/task-graph-cli.test.mjs, test/task-graph-ops.test.mjs
      imported by:   test/task-graph-cli.test.mjs, test/task-graph-ops.test.mjs
  tools/task-graph/cli.mjs — 169 lines; longest function main (54 lines, from line 116)
      referenced by: test/task-graph-cli.test.mjs
      imported by:   —
  tools/task-graph/derive.mjs — 1481 lines; longest function deriveGraph (1143 lines, from line 339)
      referenced by: test/method.test.mjs, test/task-graph-build.test.mjs, test/task-graph-ops.test.mjs
      imported by:   test/task-graph-ops.test.mjs
  tools/task-graph/index.mjs — 61 lines; longest function hasSwarm (18 lines, from line 27)
      referenced by: test/swarm-graph.test.mjs
      imported by:   —
  tools/task-graph/ops.mjs — 1286 lines; longest function createOps (961 lines, from line 230)
      referenced by: test/task-graph-ops.test.mjs
      imported by:   test/task-graph-ops.test.mjs

2. SHIPPED JAVASCRIPT LINES: 6651 lines across 10 modules

3. FUNCTIONS HOLDING MORE THAN A QUARTER OF A MODULE: 9
  craft/inject.mjs:selectCards                   156 of   411 lines (38%)
  index.js:buildSwarmToolDefinitions             676 of  2234 lines (30%)
  tools/task-graph/build.mjs:printSummary         33 of   122 lines (27%)
  tools/task-graph/cli.mjs:parseArgs              43 of   169 lines (25%)
  tools/task-graph/cli.mjs:main                   54 of   169 lines (32%)
  tools/task-graph/derive.mjs:deriveGraph       1143 of  1481 lines (77%)
  tools/task-graph/index.mjs:hasSwarm             18 of    61 lines (30%)
  tools/task-graph/index.mjs:resolveRoot          17 of    61 lines (28%)
  tools/task-graph/ops.mjs:createOps             961 of  1286 lines (75%)

4. DEPENDENCY EDGES: 12 edges between shipped modules; external dependencies: 0
  craft/inject.mjs -> craft/parse-craft.mjs
  index.js -> craft/inject.mjs
  tools/health.mjs -> craft/parse-craft.mjs
  tools/task-graph/build.mjs -> tools/task-graph/derive.mjs
  tools/task-graph/build.mjs -> tools/task-graph/index.mjs
  tools/task-graph/cli.mjs -> tools/task-graph/derive.mjs
  tools/task-graph/cli.mjs -> tools/task-graph/ops.mjs
  tools/task-graph/cli.mjs -> tools/task-graph/index.mjs
  tools/task-graph/cli.mjs -> tools/task-graph/build.mjs
  tools/task-graph/index.mjs -> tools/task-graph/derive.mjs
  tools/task-graph/index.mjs -> tools/task-graph/ops.mjs
  tools/task-graph/ops.mjs -> tools/task-graph/derive.mjs
  (no external dependency: every import is a relative path or a node: builtin)

5. SHIPPED MODULES WITH NO TEST REFERENCE: 0
  (every shipped module is named by a file under test/)

6. CRAFT CORPUS
  language       bytes   examples  example chars  longest example
  python         12964        6/6      1879/2400         402c 10l
  java           13730        6/6      1897/2400          379c 8l
  go             15407        6/6      1927/2400         417c 14l
  typescript     14178        6/6      2026/2400         413c 12l
  rust           14422        6/6      1904/2400         462c 12l
  corpus total: 70701 bytes; the advisory cap: 72403 bytes; the delta: -1702 bytes — under the advisory cap by 1702 bytes

7. CRAFT RULES PER SECTION
  python       sections:  20 (19 rule sections), bullets:   99
      thinnest: §9 The shell and the outside world — 3 bullets
      thinnest: §1 The surface: layout, packaging, the version floor — 4 bullets
      thinnest: §5 Iteration and laziness — 4 bullets
  java         sections:  20 (19 rule sections), bullets:  123
      thinnest: §1 The surface: layout, packaging, the version floor — 5 bullets
      thinnest: §4 Collections and the standard library — 5 bullets
      thinnest: §6 Errors — 5 bullets
  go           sections:  20 (19 rule sections), bullets:  150
      thinnest: §1 The surface: layout, packaging, the version floor — 5 bullets
      thinnest: §3 Data modelling — 6 bullets
      thinnest: §4 Collections and the standard library — 6 bullets
  typescript   sections:  20 (19 rule sections), bullets:  131
      thinnest: §8 Files and paths — 5 bullets
      thinnest: §9 The shell and the outside world — 5 bullets
      thinnest: §14 Performance — 5 bullets
  rust         sections:  20 (19 rule sections), bullets:  115
      thinnest: §6 Errors and the Result type — 4 bullets
      thinnest: §13 The command line — 4 bullets
      thinnest: §15 Style, naming and docstrings — 4 bullets

8. CRAFT TOPICS WITHOUT AN ADDRESSABLE RULE: 0 of 24
  topics: 20 delivery-table rows + 4 shared-craft sections
  (every topic resolves to a corpus section that carries a rule)
  craft documents addressable at runtime: 5 of 6 — not addressable: skills/swarm-engineering/shared.md

9. NOT MEASURED
  complexity, coverage percentage, performance, bundle size, behavioural health, the correctness of the examples in languages Node cannot run, the runtime behaviour of the graph's five answers.
```

`node tools/health.mjs --json` prints the same numbers as JSON; an unknown flag exits 2 with a usage
line. No flag writes anything: `git status --porcelain` before and after a run is byte-identical
(§9, claim 2).

**Why the reference rule excludes `test/fixtures/`.** The baseline records every shipped module's
path by construction, so a fixture that names a module proves nothing about the module being
tested. Without the exclusion, clause 1 of the gate would be satisfied by the fixture itself and
could not fail. Both the instrument and the gate state this exclusion in their own text.

---

## 2. The gate — `test/module-coverage.test.mjs`

Three clauses, each of which can fail, and each proved red by doing it:

1. **every shipped module has a test reference** — a file under `test/` names its repository-relative
   path (`test/module-coverage.test.mjs:172-181`);
2. **no shipped module exceeds its recorded line span** (`:183-196`);
3. **no module's longest function exceeds its recorded span** (`:198-223`).

The gate reads two things: the tree, and the recorded spans in `test/fixtures/health-baseline.json`.
It **never runs the instrument and never imports it** — "the instrument is the instrument, the gate
is the gate, so a bug in the printer cannot make this gate green" (`:11-15`). The counts are
measured inside the gate, from the same rules the instrument states in its own METHODS header, and
the gate's last check (`the gate does not import the instrument it measures against`, `:304-312`)
fails if that separation is ever broken.

Ten further checks hold the fixture still: every shipped module has a recorded entry; every
recorded entry names a shipped module; every allowlist entry names a shipped module and carries a
reason; every allowlist entry is still needed (a stale exception is a defect); every recorded span
is a positive integer; the baseline names the instrument and the method it measured with; the
instrument it names is in the tree; the baseline records `updatedBy`, `updatedAt` and `previous`.
**The allowlist is empty today** — every shipped module is named by a file under `test/` — so the
first clause holds with no exception entry.

### 2.1 The recorded baseline

`test/fixtures/health-baseline.json` holds the current measurements, produced by the instrument
itself, plus the methods verbatim, plus the design of record's numbers under `designOfRecord`
(`enforced: false` — the differences are reported, not silently reconciled). `previous` is `null`
and `previousNote` says why: this file had no earlier record. The next round that moves a number
records the old value, the new value and the reason here, in the round report and in the ledger
row.

| Module | line span | longest function |
| --- | --- | --- |
| `client.js` | 148 | none measured |
| `craft/inject.mjs` | 411 | `selectCards` 156 (from 138) |
| `craft/parse-craft.mjs` | 278 | `parseExamples` 37 (from 133) |
| `index.js` | 2234 | `buildSwarmToolDefinitions` 676 (from 1286) |
| `tools/health.mjs` | 461 | none measured |
| `tools/task-graph/build.mjs` | 122 | `printSummary` 33 (from 64) |
| `tools/task-graph/cli.mjs` | 169 | `main` 54 (from 116) |
| `tools/task-graph/derive.mjs` | 1481 | `deriveGraph` 1143 (from 339) |
| `tools/task-graph/index.mjs` | 61 | `hasSwarm` 18 (from 27) |
| `tools/task-graph/ops.mjs` | 1286 | `createOps` 961 (from 230) |

---

## 3. The red proofs

Four copies of the repository were made **outside** it, in `D:\project\g10\`, and left in place as
evidence. In each copy one thing was changed and the gate was run there. Every proof failed with
**exactly one** failing check, named.

**Proof A — a test reference removed** (`control-a`: five mentions of `client.js` in
`test/client-registration.test.mjs` renamed to `client_placeholder.js`).

```
> cd D:\project\g10\control-a; node test/module-coverage.test.mjs
SUITE CHECKS: 13
1 CHECK(S) FAILED
FAILED: every shipped module has a test reference (client.js is named by no file under test/)
exit code 1
```

**Proof B — a module's line span exceeded** (`control-b`: ten comment lines prepended to
`tools/task-graph/index.mjs`, 61 → 71 lines; the longest function span unchanged).

```
> cd D:\project\g10\control-b; node test/module-coverage.test.mjs
SUITE CHECKS: 13
1 CHECK(S) FAILED
FAILED: no shipped module exceeds its recorded line span (tools/task-graph/index.mjs: 71 lines > recorded 61)
exit code 1
```

**Proof C — a module's longest function span exceeded** (`control-c`: five header comment lines
removed and five comment lines added inside `hasSwarm`; the module stays 61 lines, the span grows
18 → 23).

```
> cd D:\project\g10\control-c; node test/module-coverage.test.mjs
SUITE CHECKS: 13
1 CHECK(S) FAILED
FAILED: no module's longest function exceeds its recorded span (tools/task-graph/index.mjs: hasSwarm 23 lines > recorded 18)
exit code 1
```

**Proof D — the gate measures exactly the recorded numbers** (`control-d`: every recorded span in
the baseline lowered by one). This is the proof that the gate is not merely "red when something
changes": it fails with **its own measurements** for all ten modules, which are the recorded
numbers.

```
> cd D:\project\g10\control-d; node test/module-coverage.test.mjs
SUITE CHECKS: 13
2 CHECK(S) FAILED
FAILED: no shipped module exceeds its recorded line span (client.js: 148 lines > recorded 147; craft/inject.mjs: 411 lines > recorded 410; craft/parse-craft.mjs: 278 lines > recorded 277; index.js: 2234 lines > recorded 2233; tools/health.mjs: 461 lines > recorded 460; tools/task-graph/build.mjs: 122 lines > recorded 121; tools/task-graph/cli.mjs: 169 lines > recorded 168; tools/task-graph/derive.mjs: 1481 lines > recorded 1480; tools/task-graph/index.mjs: 61 lines > recorded 60; tools/task-graph/ops.mjs: 1286 lines > recorded 1285)
FAILED: no module's longest function exceeds its recorded span (craft/inject.mjs: selectCards 156 lines > recorded 155; craft/parse-craft.mjs: parseExamples 37 lines > recorded 36; index.js: buildSwarmToolDefinitions 676 lines > recorded 675; tools/task-graph/build.mjs: printSummary 33 lines > recorded 32; tools/task-graph/cli.mjs: main 54 lines > recorded 53; tools/task-graph/derive.mjs: deriveGraph 1143 lines > recorded 1142; tools/task-graph/index.mjs: hasSwarm 18 lines > recorded 17; tools/task-graph/ops.mjs: createOps 961 lines > recorded 960)
exit code 1
```

(The gate's own numbers, 148/411/278/2234/461/122/169/1481/61/1286 lines and 156/37/676/33/54/
1143/18/961 spans, are the numbers the instrument prints for the same tree — the two are
independent measurements of the same rules, and they agree.)

---

## 4. The instrument is able to be wrong

Run on the mutated copies, the instrument's numbers move with the tree:

```
control-b   tools/task-graph/index.mjs — 71 lines; longest function hasSwarm (18 lines, from line 37)
            2. SHIPPED JAVASCRIPT LINES: 6661 lines across 10 modules
control-c   tools/task-graph/index.mjs — 61 lines; longest function hasSwarm (23 lines, from line 22)
            2. SHIPPED JAVASCRIPT LINES: 6651 lines across 10 modules
```

The tree did not move for `control-c`'s line count and the number did not move; the function span
grew and the span grew. The instrument reports the tree, not a constant.

---

## 5. Requirement verdicts

The requirement text is carried by `.agents/requirements/g10-measure-the-plugin.md`; this lane's
board task is `task-22`.

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| **G10-1** the plugin can print its own counts | **met** | `node tools/health.mjs` → exit 0, nine numbered sections + the "not measured" line (§1.1 above); `git status --porcelain` identical before/after the run |
| **G10-2** every number states its method | **met** | the METHODS header names `shippedSet`, `lineCount`, `functionSpan`, `reference`, `import`, `corpusBytes`, `craftCounts`, `craftExcluded`, `caps`; the longest function reported for `tools/task-graph/derive.mjs` is `deriveGraph` at **1143** lines |
| **G10-3** counts, never scores | **met** | the output contains **0** occurrences of `score`, `grade` or `rating` (grep over the full output); the only percentages printed are line-share ratios ("156 of 411 lines (38%)"), which are counts expressed as fractions; the "not measured" line names all seven required items (complexity, coverage percentage, performance, bundle size, behavioural health, the correctness of the examples in languages Node cannot run, the runtime behaviour of the graph's five answers) |
| **G10-4** the coverage gate can fail, and its failures are proved | **met** | the gate is green on the repository (`SUITE CHECKS: 13` / `ALL CHECKS PASSED`, exit 0); proved red three times on copies outside the repository (§3, proofs A, B, C), plus proof D; each red proof's command and failing check name are recorded above |
| **G10-6** (this lane's share) the corpus cap is advisory; the per-example caps are not | **met** | the instrument prints the corpus total (70701), the cap (72403) and the delta (−1702, "under the advisory cap by 1702 bytes"); the per-example caps are read from the craft gate's own limits (6 per file, 14 lines, 1200 per example, 2400 per file) and are printed as caps, not enforced by the instrument. The craft gate's enforcement of them is another lane's file (`test/craft-examples.test.mjs`) and was not changed here — see finding F4 |
| **G10-7** every round report says what was verified by execution | **met** for this report | the closing line of this report (§9) |
| **G10-8** (this lane's share) the round changes only what it says it changes | **met** for this lane's files | this lane added `tools/health.mjs`, `test/module-coverage.test.mjs`, `test/fixtures/health-baseline.json` and changed `package.json` by one line. `git status --porcelain` now reads: ` M .agents/designs/plugin-global-design.md`, ` M README.md`, ` M package.json`, ` M test/run.mjs`, `?? .agents/decisions/2026-12-09-the-plugin-measures-itself.md`, `?? .agents/designs/g10-measure-the-plugin.md`, `?? .agents/reports/g10-lane-contract.md`, `?? .agents/requirements/g10-measure-the-plugin.md`, `?? test/fixtures/`, `?? test/module-coverage.test.mjs`, `?? test/task-graph-ops.test.mjs`, `?? tools/health.mjs`. Everything except `package.json`, `test/module-coverage.test.mjs`, `tools/health.mjs` and `test/fixtures/health-baseline.json` was written by another lane or by the coordinator — see finding F5 for `README.md`. Git collapses the untracked `test/fixtures/` directory into one line; it holds this lane's `health-baseline.json` and Lane B's `task-graph-answers.golden.json` |
| G10-5 | **not in scope** | Lane B's standing contract (`test/task-graph-ops.test.mjs`, the golden file) |
| G10-9 | **not in scope** | the coordinator's records (the decision record, the ledger row, the round report) |

---

## 6. Findings for the coordinator — reported, not fixed

These are the Lead's files; this lane measured them and did not change them.

* **F1 — "Shipped JavaScript lines 5805" does not reproduce.** The instrument measures 6651 lines
  across the 10 shipped modules (6190 without the instrument itself). The recorded 5805 does not
  reproduce at **any** commit in this repository's history under the stated method.
* **F2 — "Functions holding >25% of a module: 3" does not reproduce.** The instrument counts **9**
  (the list in §1.1), at every commit. The design's three — `deriveGraph`,
  `buildSwarmToolDefinitions`, `createOps` — are exactly the three it names for the G5 splits.
* **F3 — "Craft topics with no addressable rule: 23 of 24" does not reproduce.** All 24 topics
  (20 delivery-table rows + the shared craft's 4 rule sections) resolve to a corpus section that
  carries a rule; the instrument prints `0 of 24`.
* **F4 — the per-example caps in the prose are stale.** The design of record §5, the round design
  §6 and the requirement file G10-6 say "twelve code lines each … 1 800 characters per file", but
  the craft gate enforces **14 lines** and **2400 characters per file** (raised on 2026-12-08; the
  comment in `test/craft-examples.test.mjs` records the move 1800 → 2400 and 12 → 14). The corpus
  stands at 1879–2026 example characters per file — over the stale 1800, under the enforced 2400.
  The instrument prints the enforced caps and says which file they come from.
* **F5 — `README.md` is modified.** It is not in G10-8's file list and this lane did not touch it;
  the change is the coordinator's (the inventory line for `tools/health.mjs` and the suite count).
  G10-8's check says `git status --porcelain` lists exactly the files above, so the coordinator
  should either account for `README.md` or note it.
* **F6 — the design's prose rule for a function span disagrees with its own recorded number.**
  "Any top-level statement" gives `createOps` 924; the recorded 961 is the
  declaration-to-declaration span. The instrument uses the latter and states it in its METHODS.
* **F7 — the instrument's own reference is a mention in a string.** `tools/health.mjs` is named by
  exactly one file under `test/` — the gate — and only by a path mention, because the gate
  deliberately never runs or imports the instrument. The design anticipates this weak spot and asks
  for it to be printed and named in the round report: **it is named here.** The instrument is
  exercised by `node tools/health.mjs` and by `npm run health`, not by a test.

### 6.1 The ownership conflict on `package.json` — decided, and flagged

The round design §2 gives `package.json` (one script `health`) to the **coordinator** and says the
lanes' file sets are disjoint. The board task this lane claims (`task-22`, revision 7) lists
`package.json` in **its** write scope, and G10-8's file list requires `package.json` to change by
one script. The coordinator's task does not claim `package.json`.

**Decision: this lane edited `package.json`** — exactly one line, `"health": "node tools/health.mjs"`
beside the existing `"test"` — because the board task grants the scope and G10-8 requires the file
to change. **The coordinator must not add the line again**: a second copy of the key in the same
`scripts` object is a defect in the manifest. `npm run health` was run: exit 0.

---

## 7. What this lane did NOT cover

* **The design of record's stale numbers** (F1, F2, F3, F4, F6) are reported, not fixed: those
  files belong to the coordinator.
* **The craft gate's enforcement of the per-example caps** — `test/craft-examples.test.mjs` — was
  not read for its enforcement logic beyond the caps it states, not changed, and not proved red.
* **The graph's five answers** and Lane B's golden-file contract (G10-5) — not touched.
* **`test/run.mjs`** — the coordinator's file. The suite name to register is
  **`module-coverage.test.mjs`** (the file `test/module-coverage.test.mjs`); it is already listed
  at `test/run.mjs:43`, so it must not be registered twice.
* **The instrument's own behaviour under a moved tree** was proved on copies (control-b,
  control-c), not by changing the repository.
* **A complexity, coverage-percentage, performance, bundle-size, behavioural-health or
  correctness measurement** — the instrument does not measure these and claims none of them.
* **The `skills/` and `craft/` files** were read for counting only; nothing under them was edited.
* **Whether the plugin is healthy** — this round cannot prove that, and nothing in this report
  says it.

---

## 8. The suite

```
> node test/run.mjs
...
ALL SUITES PASSED (17 suites, 1551 checks)
exit code 0
```

`module-coverage.test.mjs` contributes 13 of those checks and `task-graph-ops.test.mjs` (Lane B)
contributes 11. The design of record's §5 baseline records 11 suites / 807 checks; the count is
higher, and the count of checks must not drop.

---

## 9. What was verified by execution

1. `node tools/health.mjs` prints the nine sections and the "not measured" line — **verified**
   (exit 0; §1.1 is its verbatim output).
2. The run changes `git status --porcelain` not at all — **verified** (before and after are
   identical).
3. The header names the method of every number the instrument prints — **verified** (the METHODS
   block: nine named methods).
4. The longest function reported for `tools/task-graph/derive.mjs` is `deriveGraph` at 1143 lines —
   **verified**.
5. The output contains no score, rating or grade token — **verified** (grep count 0 over the whole
   output).
6. The "not measured" line names complexity, coverage percentage, performance, bundle size,
   behavioural health, the correctness of the examples in languages Node cannot run, and the runtime
   behaviour of the graph's five answers — **verified**.
7. The gate is green on the repository — **verified** (`SUITE CHECKS: 13` / `ALL CHECKS PASSED`,
   exit 0).
8. The gate is red when a shipped module has no test reference — **verified** (proof A:
   `FAILED: every shipped module has a test reference (client.js is named by no file under test/)`).
9. The gate is red when a module exceeds its recorded line span — **verified** (proof B:
   `FAILED: no shipped module exceeds its recorded line span (tools/task-graph/index.mjs: 71 lines > recorded 61)`).
10. The gate is red when a module's longest function exceeds its recorded span — **verified**
    (proof C: `FAILED: no module's longest function exceeds its recorded span (tools/task-graph/index.mjs: hasSwarm 23 lines > recorded 18)`).
11. The gate's own measurements are the recorded numbers — **verified** (proof D: with every
    recorded span lowered by one, the gate fails with its own measured values for all ten modules).
12. The gate never imports or runs the instrument — **verified** (the check
    `the gate does not import the instrument it measures against` is in the gate and passes; the
    gate's source contains no import of `health.mjs`).
13. The instrument's numbers move when the tree moves — **verified** (control-b: 6651 → 6661
    shipped lines; control-c: `hasSwarm` 18 → 23).
14. `node test/run.mjs` is green with a higher check count — **verified** (17 suites / 1551 checks,
    against the design of record's recorded 11 suites / 807 checks).
15. `npm run health` runs the instrument — **verified** (exit 0, the script added to `package.json`).

**VERIFIED BY EXECUTION: 15 of 15 claims**
