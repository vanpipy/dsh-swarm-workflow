# G10 — The plugin measures itself, and the standing contract

- **Round:** G10 — the design of record's **G4**, extended with the takes from the SWE-CI comparison the user asked
  for (m10484) and implemented on the user's instruction (m10574: *"Thanks, please design first, then implement to
  enhance the dsh swarm workflow"*).
- **Ledger row:** `global-design r15`
- **Requirement set of record:** `.agents/requirements/g10-measure-the-plugin.md` (G10-1 … G10-9)
- **Round design:** `.agents/designs/g10-measure-the-plugin.md`
- **Decision record:** `.agents/decisions/2026-12-09-the-plugin-measures-itself.md`
- **Date:** 2026-12-09
- **Change risk:** **Medium** — a new instrument, a new gate and a new golden touch no shipped module's behaviour, but
  the gate holds recorded numbers that every later round must move deliberately. The round design carries the full
  assessment (§9 there); this report carries the outcome.

---

## 1 What landed

| File | What it is | Lane |
| --- | --- | --- |
| `tools/health.mjs` | the instrument — 461 lines, one import (the repo's own craft parser), writes nothing, runs nothing | Lane A (path-fixer, task-22) |
| `test/module-coverage.test.mjs` | the gate — 13 checks; it measures the tree itself and never imports the instrument | Lane A |
| `test/fixtures/health-baseline.json` | the recorded spans, the methods verbatim, `updatedBy` / `updatedAt` / `previous` | Lane A |
| `package.json` | one line: `"health": "node tools/health.mjs"` | Lane A |
| `.gitattributes` | one rule: the golden is `-text`, so an autocrlf checkout cannot rewrite the bytes the contract compares | coordinator |
| `test/task-graph-ops.test.mjs` | the standing contract — 11 checks, a frozen corpus fixture the suite writes itself | Lane B (corpus-writer, task-53) |
| `test/fixtures/task-graph-answers.golden.json` | the golden — 40 843 bytes, sha256 `ac88a393e161f8049be62878a5660ebfcb2460a621f6274c3a4436c976865d35` | Lane B |
| `test/run.mjs` | two suite names registered | coordinator |
| `README.md` | the suite list, the shipped-file tree, a Health section | coordinator |
| `.agents/designs/g10-measure-the-plugin.md` | the round design (written before any code) | coordinator |
| `.agents/requirements/g10-measure-the-plugin.md` | G10-1 … G10-9, each with its check and its source | coordinator |
| `.agents/designs/plugin-global-design.md` | six amendments (§6 below) | coordinator |
| `.agents/decisions/2026-12-09-the-plugin-measures-itself.md` | the decision, the refusals, the evidence | coordinator |
| `.agents/reports/g10-lane-health.md`, `.agents/reports/g10-lane-contract.md` | the two lane reports | the lanes |
| `.agents/ledger.md` | row r15 | coordinator |

**No shipped module's behaviour changed.** `tools/task-graph/**`, `index.js`, `craft/**` and `skills/**` were not
touched, so the plugin needs no GUI restart.

---

## 2 The verdicts

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| **G10-1** the instrument prints its nine sections and writes nothing | **met** | `node tools/health.mjs` → nine sections + the "not measured" line, exit 0; `git status --porcelain` byte-identical before and after; `npm run health` exit 0 |
| **G10-2** every number states its method; `derive.mjs`'s longest function is 1143 | **met** | the tool's METHODS header names each method; the reported longest function for `derive.mjs` is `deriveGraph` at **1143** — the design of record's recorded baseline |
| **G10-3** counts, never scores | **met** | zero occurrences of *score*, *grade* or *rating* in the instrument's output; the change-risk verdict stays qualitative |
| **G10-4** the gate can fail, and its failures are proved | **met** | Lane A's controls a–d and the coordinator's own three controls — §3.1 |
| **G10-5** the five answers are a standing contract | **met** | §3.2 — the produced digest equals the golden's digest on disk; the golden changed by one byte → exactly one failing check; a missing golden → red, and the golden is not created |
| **G10-6** the corpus cap is advisory; the per-example caps are not | **met** | the instrument prints 70 701 against 72 403 (delta −1 702) and the cap's status; the craft gate's caps are untouched (`test/craft-examples.test.mjs:96-101`) and the design of record's §3.6 and the requirement file both say the corpus cap is advisory |
| **G10-7** every round report says what was verified by execution | **met** | this report and ledger row r15 carry the line and the count |
| **G10-8** the round changes only what it says it changes | **met** | `git status --porcelain` lists exactly the files in §1 (with `README.md`, added to the list by a recorded amendment — §6); `node test/run.mjs` → **17 suites, 1 551 checks, all passed** |
| **G10-9** the records tell the truth about what was not taken | **met** | the decision record names the instruction, the five takes, the three that landed, the two that did not, the six refusals and the order override; row r15 names the lanes, the files, the verdicts and the evidence |

---

## 3 The red proofs

A check that cannot fail is theatre. Every gate this round added was proved red on a **copy outside the repository**,
and each proof failed with exactly one check.

### 3.1 The gate's three clauses

Lane A's copies (`D:\project\g10\control-a|-b|-c|-d`):

| Control | What was done | What failed |
| --- | --- | --- |
| a | five mentions of `client.js` renamed | `FAILED: every shipped module has a test reference (client.js is named by no file under test/)` |
| b | ten comment lines added to `tools/task-graph/index.mjs` (61 → 71 lines) | `FAILED: no shipped module exceeds its recorded line span (tools/task-graph/index.mjs: 71 lines > recorded 61)` |
| c | five lines moved **inside** `hasSwarm` (the module stays 61 lines; the span moves 18 → 23) | `FAILED: no module's longest function exceeds its recorded span (tools/task-graph/index.mjs: hasSwarm 23 lines > recorded 18)` |
| d | every recorded span lowered by 1 | the gate fails **with its own measured values for all ten modules** — so it measures exactly the recorded numbers, not merely "less" |

The coordinator's own copies (`D:\project\g10-control`), independent of the lane's:

| Control | What was done | What failed |
| --- | --- | --- |
| a | the five mentions of `client.js` renamed | `FAILED: every shipped module has a test reference (tools/task-graph/ops.mjs is named by no file under test/)` (one failure) |
| b | ten comment lines added to `tools/task-graph/cli.mjs` (169 → 179 lines) | `FAILED: no shipped module exceeds its recorded line span (tools/task-graph/cli.mjs: 179 lines > recorded 169)` (one failure) |
| c | the file's line count held constant while `main` grew by 26 lines and the two JSDoc blocks were removed | `FAILED: no module's longest function exceeds its recorded span (tools/task-graph/cli.mjs: main 80 lines > recorded 54)` (one failure) |

**The instrument is proved able to be wrong:** on a mutated copy its numbers moved (6 661 shipped lines; `hasSwarm` 23).

### 3.2 The standing contract

| Control | What was done | What failed |
| --- | --- | --- |
| Lane B, discriminating | one byte changed **inside a string** (offset 6091, `R` → `X`), so the golden stays valid JSON and only the byte comparison can fail | exactly one check: `FAILED: the five answers' JSON matches the golden byte for byte (first difference at byte 6091; produced 40843 bytes, golden 40843 bytes)` |
| Lane B, blunt | one whitespace byte changed (offset 1234) | two checks: the golden no longer parses, and the byte comparison names the byte |
| Coordinator | the golden **deleted** from a copy (`D:\project\g10-control2`) | three checks — the golden is missing, it could not be read, it could not be compared — and the golden was **still absent** afterwards: the suite never writes it |

**Green runs:** `node test/task-graph-ops.test.mjs` → `produced sha256 ac88a393…` = the golden's digest on disk
(40 843 bytes), `SUITE CHECKS: 11`, `ALL CHECKS PASSED`, exit 0; two consecutive runs printed the same digest, so the
golden is not machine-dependent.

**And the contract survives a fresh clone.** This host's `core.autocrlf=true` would rewrite a text file's line endings
on checkout, so the golden — compared byte for byte — had to be marked `-text` in `.gitattributes` (the rule the bundle
already uses for the files it ships byte for byte). The proof is a fresh `git clone` of the committed tree with the
round's suite run inside it: **ALL SUITES PASSED (17 suites, 1551 checks)**, exit 0, and the golden's bytes are the
same 40 843 with the same digest `ac88a393…`.

And the negative control, because the rule must be the thing that makes it pass: with the `-text` rule removed and the
golden checked out again, git hands the working tree **42 070 bytes** of CRLF and the contract goes red —
`FAILED: the five answers' JSON matches the golden byte for byte (first difference at byte 1; produced 40843 bytes,
golden 42070 bytes)` — exit 1. With the rule restored, the same re-checkout gives 40 843 bytes again.

---

## 4 The numbers the instrument prints

Every number below is the instrument's, with the method it names; the baseline file carries the same numbers.

| Section | Value |
| --- | --- |
| shipped modules | 10 — `index.js` 2234, `derive.mjs` 1481, `ops.mjs` 1286, `health.mjs` 461, `inject.mjs` 411, `parse-craft.mjs` 278, `cli.mjs` 169, `client.js` 148, `build.mjs` 122, `task-graph/index.mjs` 61 |
| shipped JavaScript lines | 6 651 (6 190 before the instrument's own 461 lines) |
| longest functions | `deriveGraph` **1143**, `createOps` **961**, `index.js` **676**, `selectCards` 156, `cli.mjs`'s `main` 54, `hasSwarm` 18 |
| functions holding >25 % of a module | 9 |
| dependency edges | 12, and 0 external dependencies |
| shipped modules named by no test | **0** (was 3: `ops`, `build`, `cli`) |
| craft corpus | 70 701 bytes against the advisory cap 72 403 — delta **−1 702** |
| craft topics without an addressable rule | **0 of 24** |
| craft documents addressable at runtime | 5 of 6 |
| not measured | complexity, coverage percentage, performance, bundle size, behavioural health, the correctness of the examples in languages Node cannot run, the runtime behaviour of the graph's five answers |

---

## 5 What the lanes found in the coordinator's files

Reported, not fixed by the lanes; the coordinator fixed or recorded each one.

| # | Finding | What was done |
| --- | --- | --- |
| F1 | the design of record's "5 805 shipped JavaScript lines" does not reproduce at any commit under the stated method | §5 of the design of record was **re-baselined with a dated note** (6 651 measured; 6 190 before the instrument) |
| F2 | ">25 % of a module: 3" does not reproduce — it is 9 | same re-baseline note |
| F3 | "23 of 24 topics without an addressable rule" does not reproduce — it is 0 of 24 | same re-baseline note |
| F4 | the per-example caps in the prose are stale — the craft gate has enforced **14 lines** and **2 400 characters per file** since 2026-12-08, not 12 and 1 800 | the design of record's §3.6 and §4 (G7), the requirement file's G10-6 and the decision record now say the enforced numbers and name `test/craft-examples.test.mjs:96-101` |
| F5 | `README.md` was modified and was not in G10-8's file list | G10-8 was amended to name `README.md` and why (the README states the suite list and `method.test.mjs` pins it) — before the round closed, not after |
| F6 | the round design's prose span rule ("any top-level statement") gives `createOps` 924, not the recorded 961 | the round design's §3 was amended: the instrument's **declaration-to-declaration** rule reproduces 1143 / 961 / 676 at every commit, and the difference is stated |
| F7 | the instrument's only test reference is a path mention in the gate | named as a known weak spot in the round design (§4 clause 1) and in Lane A's report; the gate's reference rule counts a mention, and the report says so |
| F8 | found by the coordinator while committing: this host's `core.autocrlf=true` rewrites a text file's line endings on checkout, so the golden — compared byte for byte — would pass in this working copy and fail on every clone | `.gitattributes` gained one rule (`test/fixtures/task-graph-answers.golden.json -text`); the requirement file's G10-8 list names it; a fresh clone runs the suite as the proof |

---

## 6 The amendments this round made

To the **design of record** (`.agents/designs/plugin-global-design.md`):

1. §3.6's corpus cap demoted to advisory (the round's decision); the per-example caps untouched.
2. §4's G4 entry records that G4 landed as round G10, ahead of G2 and G3, on the user's instruction.
3. §4.1's order paragraph records the override and dates it.
4. §3.6's per-example caps corrected to the enforced numbers (14 lines, 2 400 per file).
5. §5's comparison table re-baselined with a dated note that keeps the 2026-12-08 column as history.
6. §3.6's gate sentence corrected to 2 400 characters per file.

To the **round's requirement set** (`.agents/requirements/g10-measure-the-plugin.md`): G10-6's caps corrected, G10-8's
file list names `README.md` and `.gitattributes`, and seven amendments are recorded in the file's own amendment
section.

**The requirement of record (`.agents/requirements/global-design.md`) is implemented, not amended:** T1 (:16) and T7 (:112)
are what this round builds, and T4 (:69) is what the gate checks.

---

## 7 The board, the lanes and the ownership

| Task | Lane | Outcome |
| --- | --- | --- |
| task-22 (G4 → G10 Lane A) | path-fixer | completed — the instrument, the gate, the baseline, the `package.json` script |
| task-53 (G10 Lane B) | corpus-writer | completed — the standing contract and the golden |
| task-56 (the coordinator's own) | lead | completed — the design, the requirement set, the records, the amendments, the independent verification |

Two spawn attempts failed to create teammates (`Error: active teammate "health-instrument" not found` and the same for
`contract-keeper`), so the two lanes that ran were the only writers of the round's files and no write scope overlapped.

**Who ran what.** The lanes did not run the suite — that rule is unchanged. The coordinator ran the suite, the three gate
controls and the missing-golden control, and reviewed the diff and the two lane reports.

---

## 8 What this round cannot prove

- **That the plugin is healthy.** The instrument counts; it does not judge. No number here may be written as "the
  plugin improved" unless a number moved and the movement is recorded.
- **That the five answers are correct.** The standing contract proves **byte-identity** on a frozen corpus, not
  correctness; that is the craft of the ops, not of this check.
- **That the recorded baselines are the shape G2 and G3 will settle.** They are today's tree. When those rounds land,
  the gate goes red, and the round that moves a number records the old value, the new value and the reason.
- **Complexity, coverage percentage, performance and bundle size.** Named as not measured, and never estimated.

---

## 9 What was verified by execution

- The instrument runs, prints the nine sections and the "not measured" line, and writes nothing — executed.
- The gate is green and each of its three clauses was proved red on a copy outside the repository — executed, four
  times by the lane and three times by the coordinator.
- The standing contract is green, and the golden changed by one byte and deleted both produce red — executed.
- The suite is green: 17 suites, 1 551 checks — executed.
- The design of record's recorded numbers do not reproduce at any commit — **not executed by the coordinator**: that is
  Lane A's history sweep, reported with its method in `.agents/reports/g10-lane-health.md` §4 and §5.
- The craft gate's per-example caps are the enforced ones — **read, not re-proved**: the constants are at
  `test/craft-examples.test.mjs:96-101` and the gate is green in the suite run.

**VERIFIED BY EXECUTION: 9 of 9 claims.**
