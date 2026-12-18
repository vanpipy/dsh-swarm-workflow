# G11 — The corpus is a benchmark

- **Round:** G11 — SWE-CI's evaluation method applied to `skills/swarm-engineering/` (the user's instruction: design
  first, then implement — m11083).
- **Ledger row:** `global-design r16`
- **Requirement set of record:** `.agents/requirements/g11-the-corpus-is-a-benchmark.md` (G11-1 … G11-9)
- **Round design:** `.agents/designs/g11-the-corpus-is-a-benchmark.md`
- **Date:** 2026-12-09
- **Change risk:** **Medium** — a new instrument (`tools/corpus-bench.mjs`), a new gate (`test/corpus-bench.test.mjs`) and
  a new data file (`.agents/corpus-pairs.json`). No shipped module's behaviour changed, and **no corpus file changed**:
  the pilot's edits live in throwaway workspaces under the temp directory, so the repository's corpus is exactly what it
  was. The gate holds a recorded baseline (`.agents/ledger.md` r15's health baseline) that every later round must move
  deliberately.

**Amended 2026-12-09 (round G13, ledger row `global-design r18`): the subject of this report is withdrawn.** The
harness `tools/corpus-bench.mjs` is gone, and with it everything that existed only to feed it: the gate
`test/corpus-bench.test.mjs`, the pair file `.agents/corpus-pairs.json`, its generator `.agents/tools/corpus-pairs.mjs`,
and the `.gitattributes` stanza that pinned the pair file byte for byte. What this report records stays as it was
written on 2026-12-09: the ten candidates and the seven that qualified, the pilot's four arms and their RESULT
JSONs, the five red proofs, the series' ten rows, the CRLF proof and the byte-identity claim, with every line count
and byte size. Two rows already point at a tool that is gone: §2's G11-7 row and §5's agreement with
`node tools/health.mjs` were superseded by round G12 (ledger row `global-design r17`), which withdrew the
instrument; the numbers they record were true when they were measured. What replaces the harness is round G13's
style measurement (`tools/code-style/check.mjs`, design `.agents/designs/g13-style-measurement.md`), which measures an
implementation against the corpus's own style rules. This report is amended, not rewritten: no claim in it is
withdrawn.

**Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*):** the replacement named
above is `tools/code-style/check.mjs`, with `tools/code-style/rules.mjs` and `tools/code-style/detectors.mjs` beside
it. The collection moves three files and changes no claim in this report.

---

## 1 What landed

| File | What it is | Lane |
| --- | --- | --- |
| `.agents/corpus-pairs.json` | the pair file — 10 candidates, each with its base, oracle, subject files, gates and calibration | Lane A (corpus-writer, task-57) |
| `.agents/tools/corpus-pairs.mjs` | the generator/calibrator: it materialises each candidate with `git archive`, measures it, and writes the verdicts | Lane A |
| `.agents/reports/g11-corpus-pairs.md` | Lane A's report | Lane A |
| `tools/corpus-bench.mjs` | the harness — 978 lines; it materialises a pair, runs the gates in a copy it owns, and counts the clauses. It never calls a model | Lane B (path-fixer, task-58) |
| `test/corpus-bench.test.mjs` | the gate — 11 checks: five red proofs and the blind/default requirement check | Lane B |
| `.agents/tools/corpus-series.mjs` | the series — it measures all ten commits of the corpus's own history | Lane C (edge-maker, task-59) |
| `.agents/reports/g11-corpus-series.md` | Lane C's report | Lane C |
| `test/fixtures/health-baseline.json` | the recorded spans, moved for the new module and for the harness's three growths | coordinator |
| `.gitattributes` | one rule: the pair file is `-text`, so an autocrlf checkout cannot rewrite the bytes the verification compares (§6.1) | coordinator |
| `test/run.mjs` | one suite name registered | coordinator |
| `README.md` | the shipped-file tree, the suite count, the Tests prose | coordinator |
| `.agents/designs/g11-the-corpus-is-a-benchmark.md` | the round design (written before any code) | coordinator |
| `.agents/requirements/g11-the-corpus-is-a-benchmark.md` | G11-1 … G11-9, the frozen interfaces, and the amendments | coordinator |
| `.agents/reports/g11-round-report.md` | this report | coordinator |
| `.agents/ledger.md` | row r16 | coordinator |

**No corpus file changed.** `git status --porcelain` lists no path under `skills/`: the two agent arms worked in
`C:\Users\leroy\AppData\Local\Temp\corpus-bench-workspace-*`, and the harness never writes into the working tree.

---

## 2 The verdicts

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| **G11-1** the pairs are generated and calibrated by execution | **met** | `node .agents/tools/corpus-pairs.mjs` → "wrote .agents\corpus-pairs.json: 10 candidate(s), 7 qualified, 3 rejected"; `--verify` → "re-generated the file from the diffs: byte-identical to the recorded file: yes" + "every recorded verdict reproduces (10 candidate(s))"; `node tools/corpus-bench.mjs pairs` prints every pair, its gates and its calibration — §4 |
| **G11-2** the harness runs the gates; the agent cannot | **met** | the judge prints "the gates ran in the harness, in a copy the agent cannot reach"; the prepared workspace holds no `test/` directory and no runner (both agent arms report it), and a workspace that carries a runner is refused before the run starts — the gate's check and the red proof C4 |
| **G11-3** the agent's workspace holds no oracle | **met** | `workspaceViolations()` refuses a workspace carrying `.git`, a runner, `.agents/reports/craft-truth-g1.md` or the oracle sha; the prepared workspace has none of them, and its `.agents/` is the base's — the oracle's own account (`craft-truth-g1.md`) is not in it |
| **G11-4** the requirement is derived from the failing clauses | **met (amended)** | `prep P1` writes `<workspace>/.bench/requirement.md` whose acceptance list is the base's 20 failing clauses; two variants exist (`--no-detail` writes the labels alone); the gate's eleventh check asserts both. The requirement set records the amendment and its reason |
| **G11-5** the metrics are counts; the report names what was not measured | **met** | the result JSON's frozen keys are `pair, arm, basePass, baseFail, finalPass, solved, regressed, turns, workspace` — no score, no grade, no rating; §9 names the three things this round cannot prove |
| **G11-6** the pilot: one pair, three arms | **met (four arms)** | no-op, oracle and the agent arm, all measured by the harness — §3. A fourth arm (the same agent against the label-only requirement) was added to measure what the requirement's detail is worth |
| **G11-7** the series | **met** | `node .agents/tools/corpus-series.mjs --verify` → "VERIFY PASS: 10 rows reproduced"; the HEAD row agrees with `node tools/health.mjs` on 38 comparable numbers, all "yes" — §5 |
| **G11-8** the gate can fail, and its failures are proved | **met** | five red proofs, each failing with exactly one check — §6; the eleventh check was proved red by a real defect it caught in the harness |
| **G11-9** the records tell the truth, and the requirement of record is implemented, not amended | **met** | this report, row r16, and the series' own report; the requirement **of record** (`.agents/requirements/global-design.md`) was not edited, no rule and no cap moved. The round's own requirement set was amended once, dated, with the reason recorded in the file |

---

## 3 The pilot — four arms on one pair

**The pair.** P1: base `1ab85f3`, oracle `593eee6`, subject = the five language files, gate = `test/craft-truth.test.mjs`
(22 clauses), calibration: the oracle is green in its own tree and the base fails **20** of the 22 clauses.

**The harness's own measurements** (`node tools/corpus-bench.mjs judge P1 --workspace <path>`; the two agent arms were
re-measured on copies of their workspaces, so the recorded turn counters stay at 1):

| Arm | The agent sees | RESULT |
| --- | --- | --- |
| no-op | nothing (the base corpus) | `{"pair":"P1","arm":"noop","basePass":2,"baseFail":20,"finalPass":2,"solved":false,"regressed":0,"turns":1}` |
| oracle | the oracle commit as it stands | `{"pair":"P1","arm":"oracle","basePass":2,"baseFail":20,"finalPass":22,"solved":true,"regressed":0,"turns":1}` |
| **agent, informed** | the requirement with the gate's own failure detail | `{"pair":"P1","arm":"candidate","basePass":2,"baseFail":20,"finalPass":21,"solved":false,"regressed":0,"turns":1}` |
| **agent, blind** | the same requirement with the labels alone | `{"pair":"P1","arm":"candidate","basePass":2,"baseFail":20,"finalPass":15,"solved":false,"regressed":0,"turns":1}` |

**Both agent arms regressed nothing**: `regressed: 0` — neither broke a clause that passed at the base.

### 3.1 The informed arm: 19 of the 20 failing clauses, one miss

The arm changed only the five language files and reported "all 20 clauses hold, verified by exact-string grep". The
harness disagrees on one clause, and the gate's own words are the reason:

```
FAIL  overflow: python.md names the overflow that bites -> the file does not name Python's `int` does not wrap; the `float` does
SUITE CHECKS: 22
FAILURES: 1
```

The clause tests a **pattern**, not a sentence: `pattern: /arbitrary precision/` with the message
`why: "Python's `int` does not wrap; the `float` does"`. The agent wrote

```
160: * Python's `int` does not wrap; the `float` does — a float past its range
```

— the requirement's detail, faithfully, and the phrase the gate greps for (`arbitrary precision`) never appears. The
other four overflow clauses pass because the gate's message carries their grep string (java: `Math.addExact`; go:
`` `int64` wrap silently ``) or because the idiom is standard enough for the agent to write it unprompted
(typescript: `MAX_SAFE_INTEGER`; rust: `checked_*`).

**The agent's own verification was self-referential**: it grepped for the text it had written, not for the text the gate
wants. Its report was honest about what it did ("verified by exact-string grep") and wrong about the result.

### 3.2 The blind arm: 13 of the 20, seven misses — every one a wording miss

```
FAIL  rust-question-mark: the true text is in rust.md -> the file does not carry "`?` needs `From<E>`"
FAIL  go-close-error: the true text is in go.md -> the file does not carry "To see the close error, name the result it assigns to"
FAIL  java-exit-value: the true text is in java.md -> the file does not carry "`waitFor()` first"
FAIL  go-maps-keys-floor: the true text is in go.md -> the file does not carry "the standard library has no `maps.Keys`"
FAIL  rust-duration-since: the true text is in rust.md -> the file does not carry "`SystemTime::duration_since(UNIX_EPOCH)`"
FAIL  overflow: python.md names the overflow that bites -> the file does not name Python's `int` does not wrap; the `float` does
FAIL  overflow: go.md names the overflow that bites -> the file does not name `int` and `int64` wrap silently
SUITE CHECKS: 22
FAILURES: 7
```

In all seven the prose was substantively right: the arm wrote `` `?` needs `From<E> for F` `` (no closing backtick after
`From<E>`, so the gate's string is not a substring), "To see the close error, name the result: the deferred closure
assigns to it", "`waitFor()` (or `waitFor(timeout, unit)`) first", "`maps.Keys` returns `[]K` in Go 1.21 and an
`iter.Seq[K]` from Go 1.23", "`SystemTime::duration_since` returns a `Result`", "Python's integers do not overflow, but a
float does", "overflow wraps silently — a size or a timestamp is an `int64`". The arm judged its own work correct, and
the gate disagrees with it on the spelling.

### 3.3 What the pilot measures

- **The corpus's gates pin sentences, not meanings.** The gap between the two arms is exactly the gap between "the rule
  is true" and "the file says this".
- **The requirement's detail is the gate's failure message.** For a clause that tests a fixed sentence, that message is
  the string the gate wants — the detail is a contract, and the informed arm matched 19 of 20. For a clause that tests
  a pattern (the five overflow clauses), the message is prose about the rule and carries the pattern in only two of the
  five; where it does not, the agent's own knowledge must supply the phrase, and python's `arbitrary precision` was lost
  to the detail's paraphrase.
- **Following the detail can lose a clause.** The informed arm would very likely have written "arbitrary precision" had
  the requirement not told it what to write.
- **One sample each.** Two arms, one pair, one turn. The numbers are a record, not a trend: **the numbers carry no
  statistical power**.

---

## 4 The pairs: seven qualified, three rejected

Ten candidates — every commit that touched `skills/swarm-engineering/` — each pair's base being its oracle's first
parent, its subject files, gates and overlay being the diff's own rows.

| Pair | Base | Oracle | Gates | Base fails | Verdict |
| --- | --- | --- | --- | --- | --- |
| P0 | 17170e4 | 619b985 | method, render-prompt, skill-stamp | 68 | qualified |
| P7 | 619b985 | 8f5ca99 | gating, render-prompt, skill-stamp, verbatim | 4 | qualified |
| P5 | 7653903 | 6a09345 | encoding, gating, method, render-prompt, skill-stamp, swarm-tools, verbatim | 43 | qualified |
| P6 | 816cec6 | 7822207 | capability-probe, encoding, gating, method, render-prompt, skill-stamp, verbatim | 18 | qualified |
| **P1** | 1ab85f3 | 593eee6 | craft-truth | **20** | **qualified — the pilot** |
| **P2** | 4c35638 | 9e2f8bd | craft-examples, craft-inject, method | **366** | **qualified** |
| **P3** | 5cb5973 | 2ab31d6 | craft-examples, craft-inject | **410** | **qualified** |
| P4 | 8f5ca99 | 854f34c | six gates | — | **rejected** |
| P8 | ba9cec4 | eab6858 | six gates | 0 | **rejected** |
| P9 | eab6858 | 660a959 | six gates | 0 | **rejected** |

The three rejections, with the harness's own words:

- **P4** — "the oracle is not green on its own test set: 18 clause(s) fail": `test/skill-stamp.test.mjs: the bundle
  registers the skill when it is applied -> 10 (expected 6)`. The commit is not a solution to anything; it is a commit
  whose own tree was red.
- **P8** and **P9** — "the base is green on the oracle's test set: no clause of it fails at the base". Both are
  documentation-only changes to `languages/rust.md`; nothing the gate measures moved, so there is no task to set.

**None of the ten was dropped**: `pairs[]` holds every candidate with its `status`, and `rejected[]` names the three that
failed and why. The harness filters on `status`.

---

## 5 The series — the corpus's ten commits

`node .agents/tools/corpus-series.mjs --verify` → "VERIFY PASS: 10 rows reproduced". Each commit is materialised with
`git archive` into a throwaway directory, measured there and thrown away; the working tree is never checked out.

- 44 424 B and **one gate running 83 clauses** at 619b985 → 144 776 B and **four gates running 836 clauses** at 2ab31d6.
- The 30 worked examples arrive in **one** commit (9e2f8bd).
- **Every gate that exists at a commit exits 0 at all ten commits — the corpus has never carried a red gate.**
- The HEAD row agrees with `node tools/health.mjs` on 38 comparable numbers (bytes per language file, the corpus total
  70 701, the rule bullets, the thinnest rule section, the examples and their characters, the longest example, the
  topics) — the series' parser is independent of the instrument's, so the agreement tests the parser too.

Two honest notes the series makes about itself: six of the ten commits predate `craft/craft-map.json` (it arrives at
593eee6), so the topics cell reads "no delivery map at this commit" rather than a zero; and the gates' clause-count
format changes mid-history, so each row records which method it used. Ten rows are a record, not a trend.

---

## 6 The red proofs

Every proof runs on a **copy outside the repository**, and each fails with **exactly one** check. The gate's own output
(`CORPUS_BENCH_PROOFS=1 node test/corpus-bench.test.mjs`):

| Proof | What was broken in the copy | The one failing check |
| --- | --- | --- |
| C1 | the calibration's refusal of an uncalibrated pair | `FAILED: the calibration refuses a pair whose oracle is not green or whose base is not red (the harness accepted a pair whose oracle cannot be green (exit 1))` |
| C2 | `solved` forced to `true` | `FAILED: solved goes false when the requirement's clause is removed from the corpus (the corpus without skills/swarm-engineering/languages/go.md still reads as solved: {"pair":"P1",…,"solved":true,…})` |
| C3 | the regression count forced to zero | `FAILED: a clause that passed at the base and broke is reported as a regression (no broken clause was reported: rust-duration-since: the wrong text is gone from rust.md: regressed 0, named no; overflow: rust.md names the overflow that bites: regressed 0, named yes)` |
| C4 | the refusal of a workspace that carries a runner | `FAILED: the harness ran the gates and the agent's workspace holds no runner (the harness accepted a workspace that carries a runner (exit 0))` |
| C5 | the oracle arm pointed at the base | `FAILED: the no-op arm fails and the oracle arm passes (the oracle arm does not read as solved: {"pair":"P1","arm":"oracle",…,"solved":false,…})` |

`PROOFS: 5 run, 5 proved, 0 not proved`.

**The eleventh check was proved red by a real defect.** The check "the blind arm writes the requirement without the
detail, and the default writes it" failed with

```
FAILED: the blind arm writes the requirement without the detail, and the default writes it (the default requirement carries no detail the gate reported)
```

and the cause was found by a probe: the blind `prep` **reused the calibration's cached workspace and overwrote the
requirement file in it**. Two hazards followed — a brief could change under the agent holding it, and a detailed
requirement could land in a blind agent's workspace, which would have invalidated the blind measurement. The fix is in
the harness: `blindWorkspace()` copies the calibration's workspace, deletes the copied requirement and gives each
variant its own workspace; the gate now asserts that the two workspaces differ and that the default's requirement is
byte-identical after the blind prep.

### 6.1 The round's own proof: a CRLF checkout broke the byte-identity claim

The pair file is compared byte for byte by `node .agents/tools/corpus-pairs.mjs --verify`, and this host's
`core.autocrlf` is `true`. The file is written with LF endings, so a checkout rewrites it to CRLF — and the comparison
then fails. The proof, on this host:

```
the file as a CRLF checkout writes it: 479 665 bytes
re-generated the file from the diffs: byte-identical to the recorded file: no
```

The fix is the one the golden already uses: `.agents/corpus-pairs.json` is marked `-text` in `.gitattributes`, so git
stores the bytes as they are and restores them as they are. After the rule:

```
file bytes: 478 438
re-generated the file from the diffs: byte-identical to the recorded file: yes
every recorded verdict reproduces (10 candidate(s)).
```

**The round's own claim did not survive a checkout until the rule existed.** The claim was found by executing it under
the condition it faces on another machine — not by reading the code.

---

## 7 The three findings

1. **The requirement's detail is the gate's message, and for a pattern-clause the message is not the pattern.** The
   overflow clauses test `/arbitrary precision/`, `/Math\.addExact/`, `/MAX_SAFE_INTEGER/`, `/checked_\*/` and
   `` /`int64` wrap silently/ ``; the message names the rule in prose and carries the pattern in only two of the five.
   The informed arm wrote the prose and lost the clause. The fix belongs to the gate: the message should quote the
   pattern it greps for (`the file does not name /arbitrary precision/`). **This round did not change the gate** — the
   corpus is this round's subject, not its object, and the harness measures the oracle commit's gate, so a change now
   would not alter this measurement anyway.
2. **An agent's self-verification is not the measurement.** The informed arm reported all 20 clauses as met, verified
   by grepping for the text it had written. A benchmark's job is exactly this: the arm's own report was wrong on one
   clause, and the harness found it.
3. **A measurement round needs two workspaces per variant.** The reuse bug (§6) would have leaked the detailed
   requirement into a blind agent's workspace. It was found by the gate, not by reading.

---

## 8 The board, the lanes and the ownership

| Task | Lane | Outcome |
| --- | --- | --- |
| task-57 (G11-1) | corpus-writer | completed — the pair file, the generator/calibrator, the pairs report |
| task-58 (G11-2, -3, -5, -8) | path-fixer | completed — the harness, the gate with its five red proofs |
| task-59 (G11-7) | edge-maker | completed — the series tool and the series report |
| the coordinator's own (G11-4, -6, -9) | lead | completed — the design, the requirement set, the pair-level fix, the four pilot arms, the two harness fixes, the baseline moves, this report, the ledger row |

**Who ran what.** The lanes did not run the suite — that rule is unchanged. The coordinator ran the suite, the five red
proofs, the two agent arms and the re-measurement of both arms on copies.

**The pilot's two agent arms** were dispatched as subagents with the workspace as their working directory and with the
boundary written into the brief: only the five language files may change, nothing outside the workspace may be read (in
particular not this repository and not the other `corpus-bench-*` workspaces), and no test runner may be run or
installed — there is none. Neither arm had access to the gates, the pair file, the oracle commit or the harness.

---

## 9 What this round cannot prove

- **That the corpus is good.** The gates check sentences. Whether a rule is *true* is a lane's re-verification against
  each language's documentation, and this round did not do that work.
- **That the prose is readable.** The gates read for strings; they do not judge a sentence a lane has to follow.
- **That a lane works better because of the corpus.** The effect on a lane waits on `tools/policy-ab.mjs`; nothing here
  measures it.
- **That the numbers mean anything statistically.** Two arms, one pair, one turn each. The numbers are a record, not a
  trend, and no percentage in this report may be written as a rate.

---

## 10 What was verified by execution

- The pair file regenerates **byte-identically** and every recorded verdict reproduces — executed
  (`node .agents/tools/corpus-pairs.mjs --verify`); and the byte-identity survives a CRLF checkout because the file is
  `-text` — executed (§6.1).
- The harness refuses an uncalibrated pair, a workspace that can reach the oracle, and a workspace whose changes leave
  the free set — executed, and each refusal is proved red by C1 and C4.
- All four pilot arms were measured by the harness, and the two agent arms were re-measured on copies — executed; the
  RESULT JSONs are in §3.
- The gate is green and each of its five red proofs fails with exactly one check — executed
  (`CORPUS_BENCH_PROOFS=1 node test/corpus-bench.test.mjs` → "PROOFS: 5 run, 5 proved").
- The series reproduces all ten rows and its HEAD row agrees with the instrument on 38 numbers — executed.
- The suite is green: **18 suites, 1 562 checks** — executed (`node test/run.mjs` → "ALL SUITES PASSED (18 suites, 1562
  checks)", exit 0).
- That a lane reads the corpus better after this round — **not measured**: that is `tools/policy-ab.mjs`'s work.

**VERIFIED BY EXECUTION: 9 of 9 claims.**
