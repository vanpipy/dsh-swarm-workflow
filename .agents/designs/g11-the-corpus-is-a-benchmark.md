# G11 — The corpus is the benchmark: SWE-CI's method applied to `skills/swarm-engineering/`

- **Round:** G11 — the round the user's instruction opens (m11083: *"I think we have some gaps. The new things about the
  evaluating is to focus on the `skills/swarm-engineering/*`, not the plugin itself, but it is fine. So how about the
  apply the swe-ci to `skills/swarm-engineering/`?"*).
- **Status:** **DESIGN, not yet implemented.** The user's standing instruction is *design first, then implement*.
- **Relation to G10:** G10 measured the **plugin**. It stays as it is. This round takes the **evaluation method** from
  the SWE-CI comparison and points it at the **craft corpus** — the files a lane reads.
- **Ledger row:** to be written on acceptance (`global-design r16`).
- **Amended 2026-12-09 (round G12, ledger row `global-design r17`):** the instrument cross-check this design asked for
  is withdrawn — `tools/health.mjs` was removed on the user's instruction, so the series measures the corpus's
  metrics itself and the HEAD row is checked against the series' own measurement. The amended clause is
  `.agents/requirements/g11-the-corpus-is-a-benchmark.md` G11-7.
- **Amended 2026-12-09 (round G13, ledger row `global-design r18`):** the benchmark this design specifies is withdrawn.
  `tools/corpus-bench.mjs` is gone, and with it everything that existed only to feed it: the gate
  `test/corpus-bench.test.mjs`, the pair file `.agents/corpus-pairs.json`, its generator
  `.agents/tools/corpus-pairs.mjs`, and the `.gitattributes` stanza that pinned the pair file byte for byte. What the
  design no longer carries: the pairs and their calibration (§4), the harness and its three rules (§5), the metric
  set the harness reported (§6), the five red proofs (§7), the pilot on P1 (§11, §14 check 3), the landing list (§13)
  and the ownership list (§12) — these are the record of a benchmark that was built and then withdrawn, not a plan
  that stands. §8's series and every number the design measured stay as they were written; the series tool
  `.agents/tools/corpus-series.mjs` is not withdrawn. What replaces the benchmark is round G13's style measurement
  (`.agents/designs/g13-style-measurement.md`): the corpus's own style rules — section 15 of the five language files —
  are measured against an implementation by `tools/code-style/check.mjs`, instead of the corpus being measured against
  clauses.
- **Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*):** the replacement named
  above is `tools/code-style/check.mjs`, with `tools/code-style/rules.mjs` and `tools/code-style/detectors.mjs` beside
  it. The collection moves three files and changes no clause of this design.

---

## 1 The question

The plugin ships a craft corpus (`skills/swarm-engineering/`) that every lane reads: 20 topics, 24 addressable
sections, ~590 rules across six files, 30 worked examples, one injection mechanism. The SWE-CI comparison found that
the plugin's Code Health policy governs **every lane** and governs **nothing about the corpus the lanes read**. The
paper's insight is that maintainability is only visible over time (MD:9, MD:25).

So: **what does SWE-CI's method give us when the subject is prose rather than code?**

This round answers that by building the benchmark the paper describes, with the corpus as its subject — and by saying
plainly which parts of the paper do not survive the crossing, and why.

## 2 The paper's method, and the five parts that transplant

| Part of SWE-CI | What it is | Does it transplant to prose? |
| --- | --- | --- |
| **base → oracle commit pairs** | 100 real Python pairs, 233 days and 71 commits apart (MD:96) | **Yes.** The corpus's own git history is a base→oracle series. |
| **an external harness the agents may not run** | "strictly PROHIBITED from actively executing pytest" (MD:342-343); "Verification work is completed by an external system" (MD:400-403) | **Yes — and it is already this plugin's rule.** A lane does not run the suite; the coordinator does. |
| **a requirement document between harness and implementer** | `/app/requirement.xml`: location / description / contract / acceptance (MD:102, MD:309-313) | **Yes — the plugin already has this shape.** `.agents/requirements/*.md` blocks are *requirement / check / source*. |
| **a longitudinal series of the measured thing** | EvoScore over 20 iterations (MD:67-68, MD:112) | **Partly.** The series is the point; the composite is not (§10). |
| **the human oracle as a comparison arm** | the oracle solution is the baseline for MI (MD:148) | **Yes.** The corpus's oracle commits are on disk. |

What does **not** transplant: the metrics' definitions. `n(c)` is "the number of test cases that c passes" (MD:54-56)
and `a(c)` is a normalized change in that count (MD:58-61) — both assume the subject's correctness is decided by a
test suite. The corpus has **structure** gates and **no semantic** gate. §6 gives the metric set that survives.

## 3 What the corpus is (measured, 2026-12-09)

- **Ten commits** touch `skills/swarm-engineering/` (rust.md 7, typescript.md 5, go.md 5, shared.md 4, python.md 4,
  java.md 4, developer.md 3, tester.md 2, swarm-engineering.md 2, reviewer.md 1).
- **The corpus on disk:** `shared.md` 15 054 B · `swarm-engineering.md` 38 527 B · `languages/{python 12 964, java
  13 730, go 15 407, typescript 14 178, rust 14 422}` B — **70 701 B of language craft**, 99 / 123 / 150 / 131 / 115
  rules and 72 shared rules, 19 numbered sections per language file.
- **The map** (`craft/craft-map.json`): `version, comment, limits, examples, languages, topics`; `limits` = `{maxSections:
  5, maxChars: 6000}` (the injection budget); 20 delivery-table topics + 4 shared-craft sections = the **24** the
  instrument reports; every topic resolves to a section that carries a rule (**0 without one**).
- **A rule is addressable:** `python#6#1` is *language, section, ordinal*. An example declares itself in the file
  (`<!-- example: python#6#1 floor:3.11 -->`) and in the map, and the gate checks that both agree.
- **The corpus carries no URL** (G9's decision), so a rule's authority is not inline — the semantic oracle does not
  exist in the corpus today.

### The executable oracle the corpus already has

| Suite | What it holds over the corpus |
| --- | --- |
| `test/craft-examples.test.mjs` | the map declares an examples block; the declaration names the file its language owns; the rule-id form; the file is shipped and exists; the example is in the file; **the rule the example names exists in its section**; the floor is a version; the declaration carries no source; ≤6 examples per file; the character cap; examples in different sections and naming different rules; no undeclared block; no malformed meta line; no outbound URL; every example is declared; every declaration has an example; **the example describes its API** |
| `test/craft-inject.test.mjs` | every craft file carries the same **nineteen numbered sections**; the table names every section title and a renamed section is not delivered; every section a topic points at exists in every language file; the turn budget is finite; the signals (a language, a topic, an address); the selection (the sections the request is about; an address asked for by name; what the budget withheld); the addressing (`python#15^` delivers the example, a plain address does not); the delivery (the card carries the rules, the message carries the example); the frame (opened once, closed once); the ledger |
| `test/method.test.mjs` | every craft file ships, is not empty, carries its heading and its sections in order; the shared §1-§5 contracts; each role file's §1 contract; **the python file carries §0 and the nineteen numbered sections**; **every Python section carries at least one rule**; every language file's §0 names the piece, the example and the closing sentence; no plugin marker, no gating fragment, no host prose, no file the bundle does not ship, no unresolved token, no other host's surface, no absolute path; the README's craft claims (count, every craft skill, every section of every listed file) |

**This is the finding the round is built on: the corpus's *structure* is fully gated, and its *semantics* are not
gated at all.** A corpus can state a falsehood and every clause stays green.

## 4 The pairs — the corpus's own history as base→oracle pairs

The paper's pairs are (base commit, oracle commit) with the oracle's tests as the test set. The corpus's history gives
exactly that shape, because the corpus and its gates were built together:

| Pair | Oracle commit | What the oracle brought | Test set T |
| --- | --- | --- | --- |
| P1 | `593eee6` (2026-12-08) *"the craft text becomes true, and a gate holds it"* | the craft gate + the text it holds | the craft gate's clauses, at that commit |
| P2 | `9e2f8bd` (2026-12-08) *"the craft carries a worked example per rule, asked for by name"* | the examples mechanism + 30 examples | the examples gate's clauses, at that commit |
| P3 | `2ab31d6` (2026-12-09) *"every worked example describes its API, and carries no url"* | the API-description shape | the "describes its API" clauses + the no-URL clause |
| P4 (candidate) | `854f34c` (2026-11-14) *"the language pieces cover Java, Go, TypeScript and Rust"* | four language files | the nineteen-section and per-section-rule clauses |
| P5 (candidate) | `6a09345` (2026-11-26) *"the consistency findings, the drift guard and the checks that hold them"* | the drift guard | the drift guard's clauses |

**Measured 2026-12-09** — every candidate's diff, by file kind (what the base holds, what the oracle adds):

| Pair | Oracle | Corpus files | Test files | Mechanism (`craft/`) | Size |
| --- | --- | --- | --- | --- | --- |
| P0 | `619b985` | 5 (developer, python, reviewer, shared, tester) | 4 | 0 | 14 files, +160/−157 |
| P4 | `854f34c` | 6 (developer, go, java, rust, typescript, shared) | 0 | 0 | 11 files, +1008/−18 |
| P5 | `6a09345` | 7 (+ swarm-engineering.md) | 11 | 0 | 29 files, +4886/−1088 |
| P6 | `7822207` | 1 (shared.md) | 9 | 0 | 18 files, +715/−1547 |
| **P1** | `593eee6` | 5 (the language files) | **2 — `craft-truth.test.mjs` is NEW** | 0 | 9 files, +711/−9 |
| P2 | `9e2f8bd` | 5 | 4 (2 new) | 4 (map, notice, inject, parse-craft) | 15 files, +1383/−37 |
| P3 | `2ab31d6` | 5 | 2 (modified) | 3 | 11 files, +344/−145 |

**P1 is the pilot** (the user's decision, m11083+): it is the only pair whose oracle adds a **new test file over an
unchanged mechanism** — the agent edits prose and the oracle's gate decides. Its oracle also shipped the human's own
account of the work, `.agents/reports/craft-truth-g1.md`, which names the requirement, the base commit (`d4c147b`) and
the six corrections with their reasons ("wrong rules in the five language files: 6 → 0"). **That document is the
oracle's answer and must never reach the agent's workspace** (§5, rule 3); the coordinator reads it to check the oracle
arm.

**P4 and P6 qualify only if their whole test tree is the test set** — the base fails the oracle's method gate because
the language files are not there yet. That is a valid pair under the definition, and a big one; the calibration decides.

**P2 and P3 need the mechanism overlaid** (§5, rule 1): the oracle's gate reads `craft/parse-craft.mjs`, which the base
does not have.

**P1–P3 are the crisp pairs** (each oracle commit adds a check set). P4–P5 are candidates whose test set must be
extracted from the diff before they qualify.

### The pair file is generated, not hand-written — and calibrated

`.agents/corpus-pairs.json` holds, per pair: the base commit, the oracle commit, the files in scope, the requirement
(language, section, rule address, the contract), and the test set. It is **derived from the diffs** (`git diff base..oracle
-- test/`), and every pair is then **calibrated by execution**:

1. at the **oracle** commit, every clause of T passes — otherwise T is not the oracle's test set;
2. at the **base** commit, at least one clause of T **fails** — otherwise the pair has no task;
3. a pair that fails either test is **not a pair** and is reported as such, not dropped silently.

This is the same discipline the plugin applies to a check that cannot fail: the benchmark's own pairs are proved
before anything is measured on them.

## 5 The harness — `tools/corpus-bench.mjs`, outside the agents

The paper's harness runs the tests outside both agents, and so does this one.

1. **Materialize.** Check the base commit's corpus into a throwaway workspace (never the working tree; the corpus's
   own map and gates come from that commit, so the harness measures that commit's corpus and not today's).
2. **Measure the base.** Run the corpus's gates at the base → `n₀` passing, the failing set F₀.
3. **Brief.** Hand the requirement to the **architect** (writes the requirement file: location, contract, acceptance —
   the paper's `requirement.xml` shape, the plugin's block shape), then to the **craftsman** (edits the corpus file).
   Neither may run the gates; the harness does.
4. **Iterate.** After each iteration, re-run the gates → `n(c)`, the newly passing set, the newly failing set, the
   turns taken, and the corpus's recorded metrics (the instrument's craft sections) at that iteration.
5. **Control arms.** The same pair, twice more: the **oracle arm** (the human's oracle commit text, applied) and the
   **no-op arm** (the agent changes nothing). The oracle arm must be green on T; the no-op arm must be red on F₀.
   A pair where the oracle is not green is a broken pair and says so.
6. **Report.** Counts only, per pair and in total: solved, regressed, turns, and the per-iteration corpus metrics.

The harness runs the gates; the agent does not. That is the paper's rule (MD:342-343, MD:400-403) and this plugin's
existing rule, and the harness **prints that it did so**.

### Three rules the harness must not break

1. **The overlay.** The test set T is the oracle's test files, applied to the agent's corpus. When the oracle's gate
   reads mechanism code the base does not have (P2, P3), the harness **overlays the oracle's `craft/` tree** as well —
   the mechanism is fixed infrastructure, like a test file; the corpus is the candidate. The overlay is recorded in the
   pair file, so a reader can see exactly what was fixed and what was free.
2. **The candidate's free set is the corpus.** The agent may edit the corpus files (`skills/swarm-engineering/**`) and
   the declaration table (`craft/craft-map.json`). It may not edit the overlaid mechanism or the test tree.
3. **No oracle in the workspace.** The agent's workspace holds the base corpus as **files, without `.git`**, and
   nothing else from the repository's history. The oracle's diff, the oracle's report
   (`.agents/reports/craft-truth-g1.md`) and the oracle commit are not in it, and the harness **asserts** this before
   the run — a workspace that can reach the oracle is a broken benchmark.

### The requirement is derived from the failing clauses

SWE-CI's Architect reads the test gap and writes the requirement; it does not read the oracle's patch. So does this:
the harness runs T at the base, collects the failing clauses, and the requirement is written **from those clauses**.
The pair file stores no requirement text; it stores the task. The orchestrating lane writes the requirement, and the
requirement is what the agent is given.

### The harness's commands

The harness never calls a model — the model is the lane, and the harness is the runner:

| Command | What it does |
| --- | --- |
| `node tools/corpus-bench.mjs pairs` | list the pairs and their calibration (which qualified, which did not, and why) |
| `node tools/corpus-bench.mjs prep <pair>` | materialize the base corpus in a throwaway workspace, overlay the oracle's test tree, run T at the base, derive the requirement from the failing clauses, print both, and write the workspace path |
| `node tools/corpus-bench.mjs judge <pair> --workspace <path>` | run T on the agent's workspace → `solved`, the regressed clauses, the turns |
| `node tools/corpus-bench.mjs oracle <pair>` | the control: apply the oracle's corpus diff to a fresh workspace and measure it — must be green |
| `node tools/corpus-bench.mjs noop <pair>` | the control: measure the base unchanged — must be red on the same clauses |

The result of a run is one JSON object: `{pair, arm, basePass, baseFail, finalPass, solved, regressed, turns,
workspace}` — counts, no score.

## 6 The metrics — the set that survives contact with prose

| Metric | Definition | Executable? | SWE-CI's counterpart |
| --- | --- | --- | --- |
| **solved** | every clause of T passes on the agent's corpus | yes | solved rate (MD:217) |
| **zero-regression** | no previously-passing clause ever broke, over the whole iteration | yes | zero-regression rate (MD:132) — the paper's headline property |
| **regressions** | count and size of the broken clauses | yes | regression rate and magnitude (MD:138) |
| **turns** | iterations to first solve | yes | average turns (MD:225) |
| **topic coverage** | the requirement's topic resolves to an addressable rule afterwards | yes | the instrument's §8 |
| **delivery** | the addressed card still delivers within the budget (5 sections / 6 000 chars) and carries the rules | yes | the inject gate |
| **corpus metrics per iteration** | rules per section, bytes, examples, thinnest sections | yes | the instrument's §6-§7 |

**Not measured, and named as such:** whether a rule is *true*; whether the prose is readable; whether a lane does
better because of it. The corpus has no semantic oracle (§3), and the instrument's "not measured" line already names
this class of gap — the round does not fill it with a number.

## 7 The gates — what can fail

A benchmark whose checks cannot fail is theatre. Each of these must be proved red on a copy outside the repository:

1. **the pair file is calibrated** — corrupt a pair's test set and the calibration must refuse it;
2. **solved is real** — remove the requirement's clause from the agent's corpus and `solved` must go false;
3. **zero-regression is real** — make the agent's corpus break a previously-passing clause and the flag must go true,
   and the run must be reported as a regression, not as "not solved";
4. **the harness is not the agent's** — the harness's output must show that the gates ran in the harness, and a run in
   which the agent could have run them must be impossible by construction (the agent's workspace carries no runner);
5. **the no-op arm fails and the oracle arm passes** — otherwise the pair set is meaningless.

## 8 The series — the corpus's own longitudinal table

The paper's thesis is that maintainability is revealed by tracking functional correctness over time (MD:9, MD:25). The
corpus's series exists: **re-measure the corpus's metrics at every commit that touched it**, from `619b985` (the craft
guidance ships) to HEAD — rules per section, bytes per file, topics without a rule, examples, the gates' clause
counts, and what each commit did to them.

This is the take G10 deferred (a countable series is G6's work). Here it is concrete, it is executable, and it lands on
the corpus: **the corpus's own history, measured the same way at every commit.** The table is a record, not a score.

## 9 What this round refuses

- **EvoScore, and γ as a formula.** The corpus's pairs are dissimilar prose tasks; a discount factor over them has no
  meaning, and §7.0 forbids an invented composite. The series and the per-pair counts carry the same information.
- **An LLM judge for semantic correctness.** The paper has none — its oracles are execution and static analysis. A
  judge here would be an invented oracle, and the plugin's rule is that unavailable metrics are reported as unknown.
- **The paper's thresholds** (a zero-regression rate above 0.5, a solved rate above 50 %) — numbers about twenty models
  on Python commit pairs; they are not bars for this corpus. Our numbers are reported, never compared to a bar.
- **Running the gates from inside the agent's turn.** The harness runs them.
- **Measuring the plugin's own code in this round.** G10 did that; this round's subject is the corpus.

## 10 The honest limits

1. **The pair set is small.** Three crisp pairs (P1–P3), maybe five. SWE-CI had 100 pairs from 68 repositories. This
   round demonstrates a **method**, and its numbers carry **no statistical power**. Nothing here may be written as
   "the corpus scores X %".
2. **One repository, one history, prose only.** The corpus's pairs are the plugin's own; the benchmark cannot
   generalize beyond this corpus.
3. **The benchmark rewards reproducing the human's choice**, not the best corpus — the same property the paper has,
   and the same answer: the oracle arm is the comparison, always reported beside the agent's arm.
4. **Semantics are out of reach.** A false rule passes every gate. The corpus's correctness needs a lane's
   re-verification (the limit G7 already recorded) or a future authority-bearing declaration.
5. **The effect on a lane's output is not measured here.** Whether a better corpus makes a lane's artifact better is
   the A/B question, and it waits on the deferred `tools/policy-ab.mjs` decision.
6. **The cost is agent turns.** Three pairs × three arms × ≤6 turns ≈ 36 turns for the pilot, on top of the harness.
   The pilot is sized to be worth its cost: one pair end to end first.

## 11 The scope — decided by the user (2026-12-09)

**The user chose B: the whole `skills/swarm-engineering/`**, and the pilot is **one pair end to end first** (≈12 agent
turns). The benchmark's subject set is therefore every file under `skills/swarm-engineering/` — `shared.md`, the five
language files, `developer.md`, `tester.md`, `reviewer.md`, `swarm-engineering.md` — together with the declaration table
`craft/craft-map.json`.

**What B costs, and where the design absorbs it.** B brings a second corpus shape: the five language files and
`shared.md` carry nineteen numbered sections and are gated by the craft gates; the role files (`developer.md`,
`tester.md`, `reviewer.md`) and the methods file (`swarm-engineering.md`) have their own structure and are held by the
**method** suite's role and shared contracts. The design absorbs this in three places and nowhere else:

1. **the pairs** — a pair names its own subject, so a role-file pair (P0, P5) and a craft pair (P1, P2, P3) sit in one
   list without pretending to be the same shape;
2. **the test set** — per pair, it is the oracle's test files; the method gate is a legitimate T for a role-file pair;
3. **the metrics** — all six are shape-independent (solved, zero-regression, regressions, turns, topic coverage,
   delivery), because each is defined over **clauses**, not over a file layout.

**The pilot stays on P1** (the five language files; a new gate over an unchanged mechanism), because the pilot's job is
to prove the *method*, and P1 is the pair whose test set is crispest. Scope B says what the benchmark *covers*; the
pilot says which pair proves the harness first.

## 12 The risk assessment (§7.4 / §7.5)

**Change risk: Medium.** Nothing shipped changes; the round adds a harness and a pair file under `tools/` and
`.agents/`, plus a test suite. The risk is not the code — it is the **claim**: a benchmark of three pairs could be
mistaken for a measurement. Mitigations: the pilot runs one pair end to end before any pair set is published; the
report states N and says the numbers carry no statistical power; the oracle and no-op arms are reported beside every
agent arm; and the round's own gate is the pair calibration (§4) and the five red proofs (§7).

**Code health.** The harness is new and isolated; it reads the corpus and the gates and writes a report. The corpus
itself is not edited by this round — the benchmark **measures** it, and the agent-under-test edits a **copy**.

**Parallelism.** The pair extraction (D1) and the harness (D2) are separable; the series (D3) is independent of both.
The subject's files are disjoint: `.agents/corpus-pairs.json`, `tools/corpus-bench.mjs`, `test/corpus-bench.test.mjs`,
the series report, and the records.

## 13 What would land

| File | What it is |
| --- | --- |
| `.agents/corpus-pairs.json` | the generated pairs, each calibrated by execution |
| `tools/corpus-bench.mjs` | the harness: materialize, measure, brief, iterate, control arms, report counts |
| `test/corpus-bench.test.mjs` | the gate: the calibration, the five red proofs, the harness-does-not-delegate-the-gates check |
| `.agents/reports/g11-corpus-series.md` | the corpus's metrics at every commit that touched it |
| `.agents/reports/g11-round-report.md` | the round's record, with the `VERIFIED BY EXECUTION: N of M claims` line |
| `.agents/requirements/g11-the-corpus-is-a-benchmark.md` | G11-1 … G11-n, each with its check and its source |
| `.agents/ledger.md` | the row, on acceptance |

**The requirement of record is implemented, not amended** — this round measures the corpus the requirement of record
says the lanes read; it changes no rule and no cap.

## 14 The acceptance checks

1. The pair file is **generated from the diffs** and every pair is **calibrated by execution**: the oracle is green on
   T, the base is red on at least one clause of T. A pair that fails either test is reported as not a pair.
2. The harness runs the gates and the agent cannot; the report says so.
3. The pilot: **one pair (P1), three arms** — the oracle green, the no-op red, the agent's result counted — and the
   agent's workspace provably free of the oracle's diff, its report and its commit.
4. The five red proofs of §7, each on a copy outside the repository, each failing with exactly one check.
5. The series: the corpus's metrics at every commit that touched it, each number measured on the tree at that commit,
   and the HEAD row equal to the instrument's numbers for the same day.
6. The round report carries `VERIFIED BY EXECUTION: N of M claims`, states N (the pairs that qualified) and says that
   the numbers carry **no statistical power**.
