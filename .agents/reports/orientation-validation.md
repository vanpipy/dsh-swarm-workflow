# Orientation lane — the validation record under `docs/validation/`

Lane: analyst (read-only). Requirement: `task-1`
(durable copy: `.agents/requirements/orientation.md` lines 24-30).

Every claim below cites a file path and, where it is a specific line, a line number.
Documents I did not read are not summarized.

---

## 1. Verdict for `task-1`

**`met`** — with one noted imprecision in the requirement sentence (see below).

The requirement's check asks for "one entry per lab (craft-lab, mixed-lab, swarm-lab) naming its
verdict, its stated boundary, and every open item; the open Go cross-language divergence named
explicitly." §2, §3 and §4 below deliver exactly that: three lab entries (verdict quoted from each
acceptance report, boundary quoted from each acceptance report, every open item listed with
`file:line` and marked deliberate-open vs. oversight), plus §5 for the Go divergence.

**Imprecision worth reporting.** The requirement sentence says "what each of the **two** test beds
demonstrated" while its own check enumerates **three** labs, and the record itself says three:
`docs/validation/README.md:3` — "Three test beds were run against this bundle." The same README
says "two" in a different place (`README.md:103` — "Before the two test phases, this bundle's
shipped text was audited against the host it runs on"). The "two" in the requirement sentence is
best read as the two *later* test phases (craft-lab, mixed-lab) that follow the swarm-lab phase.
I covered all three labs, so the check is satisfied either way; the inconsistency is in the
requirement text and the README, not in the record's substance.

---

## 2. The three lab entries

### 2.0 Which labs test the plugin, and which test the general contract

| Lab | What it was actually testing | Source |
|---|---|---|
| `swarm-lab` | **The plugin's own behaviour.** "the first phase: the workflow, the DSH surfaces and code quality" — ten rounds over a small Python package, with a single-shot control arm to measure the agentic path against, and a live probe that applies the installed bundle to the real host runtime. | `README.md:20-24` |
| `craft-lab` | **The general contract of the craft guidance** — "One specification, two arms" (craft brief vs. control brief), with a hidden case set kept outside the test bed entirely so neither arm could read it by accident. | `README.md:47-53` |
| `mixed-lab` | **The general contract of cross-language determinism** — "One contract, five independent lanes (Python, TypeScript, Go, Java, Rust) that were never shown the expected numbers, so the comparison between them is independent." | `README.md:74-78` |

The three test beds themselves are **not in this repository**: they were local working repositories
(`D:\project\swarm-craft-lab`, `D:\project\swarm-mixed-lab`, `D:\project\swarm-lab-python`) and
"have been removed" (`README.md:8-13`). Every number in this report is therefore *read from the
record*, not re-measured.

---

### 2.1 `craft-lab`

**Verdict (quoted).** `craft-lab/acceptance.md:9` —
> "**R1 to R6 are met.** The craft arm and the control arm both produce a runnable …"

and immediately after, `craft-lab/acceptance.md:13-16`:
> "**this comparison is between two briefs, not two environments, and it has one sample per
> condition.** It is indicative, not conclusive."

**Requirement set shape.** R1 to R6 (`craft-lab/requirements.md`), each block carrying a
requirement, a `check:` and a `source:`. R1 = the same specification given to both arms; R2 = the
craft arm reads the craft guidance; R3 = the control arm is *not* given the craft; R4 = both arms
produce a runnable `textnorm` package; R5 = a hidden case set outside the repository decides;
R6 = the same instrument, with the boundary stated. The per-requirement verdict is expressed as a
table in `craft-lab/acceptance.md:20-27` (R1 met … R6 met), and `acceptance.md:29` states
"No requirement is *not met*, and nothing is `not demonstrated`." The rule applied is
`craft-lab/requirements.md:9-10` — "A requirement whose check was not run is `not demonstrated`,
never `met`."

**Stated boundary (quoted).** `craft-lab/acceptance.md:87` —
> "**The comparison is between two briefs, not two environments.** The craft …"

`craft-lab/acceptance.md:102` —
> "**One sample per condition.** One lane per condition, one model family, one specification, one
> host, one interpreter version."

`craft-lab/acceptance.md:114-115` — "'The craft produces X' and 'without the craft you get Y' are
**not** supported by this design." What the evidence *does* support is the single supportable
sentence at `acceptance.md:107-112`: "In this one pair of runs, the arm whose brief named the craft
produced a differently-shaped artefact: a smaller, fully annotated public surface, one reason per
module, flatter control flow, and a different reading of which characters end a line."

**What was not verified** — `craft-lab/acceptance.md` §8, "What was not verified" (heading at
`:217`, items at `:217-238`): no type checker, linter, profiler or performance measurement; the
Reviewer did not audit the rule→change attributions line by line; the ordering claim is
unverifiable from the artefacts; the R3 "brief" half is chat-borne and is *not* an artefact in the
lab (so R3 is only half directly evidenced — `craft-lab/report-reviewer.md:58`); no lane was run
twice; the specification's own gaps were not closed (the "three public functions" clause names only
two; the spec is silent on the no-argument command line); the instrument weaknesses were recorded
but not repaired; the line-break ambiguity was adjudicated by a decision, not fixed in the spec
text.

**Open items.**

| # | Open item | Evidence | Deliberate or oversight |
|---|---|---|---|
| C1 | One sample per condition (n=1) — the result is indicative, not conclusive | `craft-lab/acceptance.md:102`; `craft-lab/decision-sample-size.md` L20-27 (the user answered "Accept the indicative result"), and its own uncovered limit at L29-37: "The comparison is therefore between *two briefs*, not between two environments: the plugin registers the craft for every agent, so a brief alone cannot isolate it." | **Deliberate** — a user decision, recorded as such |
| C2 | The specification's line-break clause ("split on universal newlines") is ambiguous; the two arms read it differently (`stats("a\fb")` is `lines: 1` in the craft arm, `lines: 2` in the control arm) | `craft-lab/decision-line-break-reading.md`; adjudication "**The literal enumeration wins.**"; the Coordinator re-ran the conformance suite against the control arm: "**40 checks, 2 failures** — the form feed (`test_spec_conformance.py:237`) and the Unicode line separator (`test_spec_conformance.py:243`), both `2 != 1`." | **Deliberate** — adjudicated, not fixed: "This spec says neither, and that ambiguity is the specification's gap, not either arm's defect." (`decision-line-break-reading.md` L48-52) |
| C3 | The headline oracle cannot fail on the defect class that separates the arms | `craft-lab/report-reviewer.md` F1; `craft-lab/acceptance.md` §5.1 (material) | **Deliberate open** — recorded, instrument not repaired (`acceptance.md` §8) |
| C4 | The only check in the lab that discriminates the line-break rule was pointed at one arm only | `craft-lab/report-reviewer.md` F2; `acceptance.md` §5.2 (material) | **Deliberate open** |
| C5 | The quality instrument cannot fail; its two strongest counts are naming artefacts | `craft-lab/report-reviewer.md` F3; `acceptance.md` §5.3 (material) | **Deliberate open** |
| C6 | The duplicate-line ratio measures the craft arm's documentation scaffolding, not duplicated logic | `craft-lab/report-reviewer.md` F4; `acceptance.md` §5.4 (material) | **Deliberate open** |
| C7 | The skill-catalog disclosure is attributed to the control lane's report, but it is not in that report | `craft-lab/report-reviewer.md` F5 | **Oversight** in the craft arm's report |
| C8 | The craft arm's report states a stdout byte string and a byte count that are false (27 vs 31 bytes CRLF / 28 LF); the control arm's report got this right | `craft-lab/report-reviewer.md` F7; `acceptance.md` §5.5 (non-blocking) | **Oversight** |
| C9 | The hidden-case runner always exits 0 | `craft-lab/acceptance.md` §5.6 (non-blocking), `cases.py:189` | **Oversight** |
| C10 | Specification gaps left in place: the "three public functions" clause names only two; the spec is silent on the no-argument command line | `craft-lab/acceptance.md` §8 (`:217-238`) | **Deliberate open** (recorded, not closed) |
| C11 | The ordering claim is unverifiable; the Reviewer did not audit rule→change attributions line by line | `craft-lab/acceptance.md` §8 | **Deliberate open** |
| C12 | The R3 brief is chat-borne, so R3 is only half directly evidenced — but the *acceptance* report later records R3 as `met` | `craft-lab/report-reviewer.md:58` vs `craft-lab/acceptance.md:20-27` | **Deliberate open at review time; closed by the acceptance report** |

**Commit ledger.** `craft-lab/acceptance.md` §7 — the lab commit `0c5b1a5`; the repository has no
remote.

---

### 2.2 `mixed-lab`

**Verdict (quoted).** `mixed-lab/acceptance.md:8-10` —
> "**R1 to R8 are met**, with one material divergence recorded and left open on purpose (§4.1: the
> Go implementation accepts a record with a fourth key; it cannot be compiled or tested on this
> host, so the fix would be unverified)."

**Requirement set shape.** R1 to R8 (`mixed-lab/requirements.md`), each with a `check:` and a
`source:`. The per-requirement verdict table is `mixed-lab/acceptance.md:19-28`; R6 is marked
"**met**, one open divergence recorded"; `acceptance.md:30-31` states that nothing is
`not demonstrated`. The check for R5 requires the cross-language verdict table to mark each row
`executed` or `read` — and `mixed-lab/report-verdict-table.md` does exactly that (every row carries
`executed` or `read`; the file is the "**cross-language verdict table**" per `README.md:80-92`).

**Stated boundary (quoted).** `mixed-lab/acceptance.md` §8, "What was not verified" (heading at
`:173`, items `:173-193`): Go and Rust were never compiled, executed or tested — "a non-compiling
Go implementation would still get `read` rows"; Go's and Rust's test files were read as intent
only; the Java JUnit suite was not re-run by the R6 lane (it cited 16 found / 16 successful /
0 failed); the overflow case was never exercised; the missing-file, empty-file and non-UTF-8 cases
were cited but not re-run; the oracle's numbers were taken as given (the Coordinator re-ran the
three executed implementations and confirmed 85 bytes); `pom.xml` was never run under Maven;
Python's and TypeScript's internals were not read line by line; Java's five extra strictness rules
were never adjudicated; the contract's date clause is unmeetable (there is no date field in the
contract's own output shape).

**Open items.**

| # | Open item | Evidence | Deliberate or oversight |
|---|---|---|---|
| M1 | **D1 — the Go fourth-key divergence** (see §5) | `mixed-lab/decision-boundaries.md:46,48`; `mixed-lab/acceptance.md` §4.1 (`:76-91`), `:87`; `mixed-lab/report-go-crosscheck.md:29`; `mixed-lab/report-crosscheck.md:22` | **Deliberate, left open on purpose** |
| M2 | The running-sum overflow was never exercised by any lane; Go would wrap an `int64` sum silently and so would violate the decision | `mixed-lab/decision-boundaries.md:28` — "Still open: no lane exercised an overflow. The Go implementation wraps an `int64` sum silently (`ledger.go:92-93`), so it would violate this decision if the case were ever run — and nobody can run it on this host." | **Deliberate** |
| M3 | A duplicate key inside one record is not covered by the contract at all: Java rejects it (exit 3), Python, TypeScript and Rust accept it and the last value wins | `mixed-lab/decision-boundaries.md:50-52` — "No decision was recorded at the time, so this is recorded now…" | **Oversight at the time** (contract gap); recorded now |
| M4 | Trimming divergence {U+00A0}: Java's `String.strip()` keeps NBSP but removes U+000B, Python's `str.strip()` removes both — so a label padded with NBSP is trimmed in Python and not in Java | `mixed-lab/decision-boundaries.md:71` | **Deliberate** (recorded, not exercised; the fixture uses no such label). Note the file says an earlier draft of itself — and the Java lane's own report — claimed Java also keeps U+000B; the executed measurement corrected that. |
| M5 | Exit codes outside the contract's three: Go also returns 2 for a usage/flag error and 1 for an internal fault; Rust could return 101 | `mixed-lab/decision-boundaries.md` §8 — "recorded rather than reconciled"; `mixed-lab/acceptance.md` §4.4 | **Deliberate** |
| M6 | The date clause cannot be met by any implementation (the output shape has no date field); Go calls it "not applicable", Rust calls it "not met (partial)" | `mixed-lab/report-verdict-table.md:201` — "**a labelling difference, not a behavioural one** — the same fact under two names"; `mixed-lab/report-rust-crosscheck.md:46`; `mixed-lab/report-crosscheck.md:23` | **Deliberate** (contract under-specified against its own output shape) |
| M7 | Two recorded decisions were wrong and were corrected by measurement: Java's `strip()` keeps U+00A0 only (not U+000B), and a JDK *does* exist on this host (OpenJDK 17.0.19 under `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin`) | `mixed-lab/decision-boundaries.md:71`; `mixed-lab/decision-executability.md:40-49` — "The earlier statement \"no Go, JDK or Rust toolchain\" was the Coordinator's mistake" | **Oversight, corrected** |
| M8 | The premise in the requirement set's own R4 source was stale for the same reason ("the host has a Python runtime; it has no Go, JDK, Node or Rust toolchain…") | `mixed-lab/requirements.md:44-45` vs `mixed-lab/decision-executability.md:40-53` (a real Node exists at `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`) | **Oversight, corrected** |
| M9 | An amount outside the language's integer type: Python (unbounded ints) accepts a value that Go (`int64`) and Rust (`i64`) reject | `mixed-lab/decision-boundaries.md:17` — "This is a difference in the type system, not a defect in either lane." | **Deliberate** (a type-system difference, not a defect) |

**Commit ledger.** `mixed-lab/acceptance.md` §7 — commits `28ff747`, `ae90b25`, `5a2c807`; no remote.

---

### 2.3 `swarm-lab`

**Verdict (quoted).** `swarm-lab/acceptance.md:21-23` —
> "**R1–R10 all `met`. The four goals are demonstrated by execution, with two recorded boundaries
> and one live defect in the plugin found by the phase and fixed, re-tested and committed.**"

Closing line, `swarm-lab/acceptance.md:228` — "**Accepted.** R1–R10 are `met` with executed
evidence, the four goals are demonstrated, the one live defect the phase found is fixed, re-tested
and committed…"

**Requirement set shape.** R1 to R10 (`swarm-lab/requirements.md`), each with requirement,
`check:` and `source:`. The set's baseline note (`swarm-lab/requirements.md:134-136`) reads
"every requirement above is `not demonstrated` until a lane reports the evidence". The per-requirement
verdict table is `swarm-lab/acceptance.md:27-38`, each row `met` with file:line evidence. The four
goals are stated at `acceptance.md:45-52` and demonstrated by execution.

**Stated boundary (quoted).** `swarm-lab/acceptance.md` §9, "What was not verified, and known
limits" (heading at `:200`, items `:200-224`): `swarm_worktree` was never exercised against a real
worktrees service; `subagent_fork` was deliberately not exercised; the Reviewer lane did not check
packaging/installation, the Python version matrix, encoding robustness, the historical R2/R2b
builds, the plugin tree, or security; the remediation round was not independently reviewed; commit
`4ce9aa8` carries a UTF-8 BOM; `tools/quality_compare.py` has no `test_cases` row in its printed
table; the comparison uses the lab's own instrument; the plugin was not pushed (remote still 1.0.0).

**Open items.**

| # | Open item | Evidence | Deliberate or oversight |
|---|---|---|---|
| S1 | `swarm_worktree` stays disabled — the worktree service is not installed in the profile (`@deepseek-ai/dsh-experimental-tool-worktree` `enabled: false`; install rejected `incompatible-version`; host runs `dsh 0.2.2-rc.1` against a registry build `0.2.1-alpha.2`) | `swarm-lab/decision-worktree-boundary.md:12-13` — "This is recorded as a **verified boundary of the host**, not as a gap in the work."; follow-up at `:36-38` "Wait for a compatible release. Kept as the follow-up" | **Deliberate** — user-accepted boundary |
| S2 | `subagent_fork` was deliberately not exercised | `swarm-lab/acceptance.md` §9 | **Deliberate** |
| S3 | Reviewer lane did not check packaging/installation, Python version matrix, encoding robustness, historical R2/R2b builds, the plugin tree, security | `swarm-lab/acceptance.md` §9 | **Deliberate** (scope) |
| S4 | The remediation round was not independently reviewed | `swarm-lab/acceptance.md` §9 | **Deliberate** (scope) |
| S5 | Commit `4ce9aa8` carries a UTF-8 BOM | `swarm-lab/acceptance.md` §9 | **Oversight**, recorded |
| S6 | `tools/quality_compare.py` has no `test_cases` row in its printed table | `swarm-lab/acceptance.md` §9; also NB7 | **Oversight**, recorded |
| S7 | The plugin was not pushed (remote still 1.0.0) | `swarm-lab/acceptance.md` §9 | **Deliberate** (state at the time) |
| S8 | The three user-owned files are recorded as SHA256 `A86AC8CC18EB` / `706B13064101` / `949D0B9B092C`, but the user then edited `prompt-overlay.md` themselves on 2026-11-11 (commit `2df6ab1`), so that file is no longer byte-identical | `swarm-lab/acceptance.md` §7 | **Deliberate**, noted in the record |
| S9 | R9 was `not demonstrated` in three lane reports and became `met` only at merge stage | `swarm-lab/report-reviewer.md:65,78,250,738` ("R9=not demonstrated"; "verdict is `not demonstrated` and it **blocks acceptance** until a remediation commit exists"); `swarm-lab/report-tester.md:317,327`; `swarm-lab/report-workflow-tests-docs.md:124,232,456`; re-adjudicated at `swarm-lab/report-workflow.md:65,132` ("### 2.2 R9 — `not demonstrated` at lane time, `met` at merge time") and `:585-587` ("Requirement verdicts at merge time: **10 met** (R1–R10) · **0 not met** · **0 not demonstrated** · **0 not in scope**") | **Deliberate** — a documented re-adjudication, not a silent change |
| S10 | Sixteen non-blocking residuals NB1–NB16 survive at merge | `swarm-lab/report-workflow.md:488-503` | **Deliberate open** (accepted as non-blocking). The notable ones: NB5 — "R9's check diffs only the `tests` tree so it measures \"no test file changed\" rather than \"behaviour unchanged\"; `<remediation commit>` is an unbound placeholder"; NB7 — "the instrument reports `test_functions: 51` for a 54-test suite"; NB2 — "PEP 604 union needs Python 3.10+ while others need 3.9+, repo declares no minimum Python"; NB9 — the baseline note now reads as a live status line; NB11 — the README has no report index / per-requirement status table; NB15 — the no-argument usage path of `main` is pinned by no test |
| S11 | The plugin defect the phase found — `swarm_task` producing invalid output when any task is unowned — is fixed, re-tested and committed (`c99d993`; `index.js` 1398 → 1433 lines; suite 63 → 79; "the same test file against a reverted copy fails 12 of the 79") | `swarm-lab/acceptance.md` §7 | **Closed** |

**Commit ledger.** `swarm-lab/acceptance.md` §8 — lab commits `120483e` … `7612b0b`; plugin commit
`c99d993` (this SHA *does* exist in the current repository's history).

---

## 3. The open Go cross-language divergence, named explicitly

**What Go accepts that the other four reject.** Go accepts **a record carrying a fourth key** — an
object with `date`, `label`, `amount_cents` **plus one unexpected key** — and prints a total with
**exit 0**. Python, TypeScript, Java and Rust **reject the same input with exit 3**.

**Evidence.**

- `docs/validation/README.md:94-97`:
  > "The result in one line: the three languages this host can execute (Python, TypeScript, Java)
  > produce byte-identical output, and one material divergence stays open on purpose — **Go accepts
  > an unknown record key where the other four reject it**, and no Go toolchain exists here to fix it
  > and prove the fix."
- `docs/validation/mixed-lab/decision-boundaries.md:46`:
  > "Python, TypeScript, Java and Rust reject an unexpected fourth key with exit 3. **The Go
  > implementation accepts it and prints a total** (`ledger.go:118-121` unmarshals into
  > `map[string]json.RawMessage` and looks up only the three named keys), so the same input gives
  > exit 0 in Go and exit 3 in the other four lanes. **This is the one open material divergence in
  > the work item.** The shared fixture holds no fourth key, so the shared case still agrees — the
  > divergence appears only on an input the fixture does not contain."
- `docs/validation/mixed-lab/acceptance.md` §4.1 — heading at `:76` ("### 4.1 D1 — material, open:
  Go accepts a record with a fourth key"), the Go quote at `:78-79`, the shared-fixture note at
  `:82`, and `:87` — "It is left open deliberately: this host has no Go toolchain, so a fix could not
  be compiled, run or tested here."
- `docs/validation/mixed-lab/report-go-crosscheck.md:29` — clause "A record has *exactly* these three
  keys" → "The object is unmarshalled into `map[string]json.RawMessage` and only the three named keys
  are looked up. **No check rejects an unexpected key**: an object with `date`, `label`,
  `amount_cents` **and** a fourth key is accepted as a valid record. | read / **not met** |
  ledger.go:118-121, ledger.go:123-141".
- `docs/validation/mixed-lab/report-crosscheck.md:22` — the Go row: "28 clauses | read / **met** on
  26 · read / **not met** on 1 (a record has *exactly* these three keys) · read / **not applicable**
  on 1 (the dates are \"reported\") | material 1 · non-blocking 6 · out of scope 1".
- Why it stays open: `docs/validation/mixed-lab/decision-executability.md:55-56` — "Go and Rust
  remain read-only: there is genuinely no `go` and no `cargo` on this host, and the lanes probed for
  them." The fix is stated but unverified: "reject a record whose key set is not exactly
  {date, label, amount_cents}" (`decision-boundaries.md:48`).

---

## 4. The two caveats, quoted

**First, the README's own instruction about reading caveats.** `docs/validation/README.md:118-129`
("How to read a verdict") says:
> "Every requirement in this bundle carries its own check, and the rule from the skill applies to
> these reports too: **A verdict without evidence is `not demonstrated`, never `met`.** Each
> acceptance report names, per requirement, the file and the line the evidence comes from, and ends
> with a section listing what was **not** verified on this host — the toolchains that do not exist,
> the suites that were not re-run, and the checks that cannot fail. **Read that section before
> quoting a verdict.**"

*(Note for the reader: the README's wording is "before quoting a verdict", not "before quoting any
number". The number-specific warning for the swarm-lab quality comparison is a third caveat,
inside the acceptance report — see §6.)*

**(a) The craft comparison is between two briefs, not two environments.** `README.md:68-72`:
> "The result in one line: both arms are correct on the visible surface, the craft arm's artefact
> differs in four re-derivable ways, and **the comparison is between two briefs rather than two
> environments, with one sample per condition** — so it is indicative, not conclusive. `acceptance.md`
> §4 says exactly what the evidence supports and what it cannot."

Acceptance-report wording: `craft-lab/acceptance.md:13-16` — "**this comparison is between two
briefs, not two environments, and it has one sample per condition.** It is indicative, not
conclusive."; `:87` — "**The comparison is between two briefs, not two environments.**";
`:102` — "**One sample per condition.**"; `:114-115` — "'The craft produces X' and 'without the craft
you get Y' are **not** supported by this design."

**(b) The Go divergence.** `README.md:94-97`:
> "The result in one line: the three languages this host can execute (Python, TypeScript, Java)
> produce byte-identical output, and **one material divergence stays open on purpose — Go accepts an
> unknown record key where the other four reject it, and no Go toolchain exists here to fix it and
> prove the fix.**"

Acceptance-report wording: `mixed-lab/acceptance.md:8-10` — "**R1 to R8 are met**, with one
material divergence recorded and left open on purpose (§4.1: the Go implementation accepts a record
with a fourth key; it cannot be compiled or tested on this host, so the fix would be unverified).";
`:87` — "It is left open deliberately: this host has no Go toolchain, so a fix could not be
compiled, run or tested here."; and `decision-boundaries.md:48` — "**Unverified code is worse than a
recorded divergence.**"

---

## 5. The audit rounds

**What they were.** `docs/validation/README.md:101-107`:
> "Before the two test phases, this bundle's shipped text was audited against the host it runs on:
> the wording of the policy, the claims about the runtime, the citations inside the skill, and the
> code pointers in the runtime note. Those rounds left their documents behind, and they are kept here
> because they are the reason several phrases in the shipped files read the way they do."

They are kept because they are the reason several phrases in the shipped files read the way they do.

**How many.** Seven runs/phases, per the scale lines at `audit-rounds/FINAL-VERDICT.md:6-12`:

| Run | Content | Scale (quoted from FINAL-VERDICT.md) |
|---|---|---|
| 1 | The ten rounds R1–R13 over the `textstats` lab repo | L6: "13 rounds (R1–R10, the R11 independent acceptance review, the R12 DSH-alignment round, and the R13 efficiency study) · 24 agents · 21 dispatch calls · ≈317 agent tool calls · ≈77 Coordinator tool calls" |
| 2 | The `head_tree` ladder R1–R10b + R11 remediation | L7: "11 rounds + a live probe (R1–R10b and the R11 remediation) · 12 agents · 13 dispatch calls · 471 agent tool calls · ≈160 Coordinator tool calls" |
| 3 | Requirement traceability: D1 inventory, D2 adversarial review, D3 approval, P1 proof | L8: "3 design rounds (D1 inventory, D2 adversarial review, D3 the user's approval) + P1… 7 criteria matched, 2 not met" |
| 4 | Requirement handover | L9: "7 met, 1 not met (a hidden control), 1 stopped as a conflict" |
| 5 | Global prompts cleanup (the `§`-references) | L10: "1 cleanup round… 0 id tokens served" |
| 6 | Second worktree ladder R1–R10c | L11: "12 rounds (R1–R10c…) · 12 delegated lanes + 4 native teammate lanes · 731 agent tool calls · ≈431 Coordinator tool calls · 22 findings (F33–F54) · 12 commits · `470 passed, 24 deselected`" |
| 7 | The host audit (A1/A2/A3 + 2 live probes) | L12: "3 audit lanes (A1 the shipped-text audit, A2 the code/design audit, A3 the independent review of the change) + 2 live probes… 32 host claims checked against the running host · 9 material + 4 minor findings fixed" |

**What `FINAL-VERDICT.md` concluded.** `audit-rounds/FINAL-VERDICT.md:19`:
> "**The swarm workflow works, and it works as the user's documents specify it.**"

with `:21` recording that the R11 independent acceptance review "returned a conditional pass", and
§6 "Limits you should know about" (`:160-168`) listing seven limits — among them "subagent_fork
❌ unusable in a long parent" (`:25-37` feature table), "a plain `subagent` gets a reduced registry:
58 tools against the Lead's 64" (`:159`), and (as written) "**You cannot stop a running subagent**"
(`:164`, later corrected by §13).

**Which findings were fixed, and which remain open.**

Fixed (from `audit-rounds/FINDINGS.md` and `audit-rounds/FIX-REPORT-2026-11-10.md`):

- `FINDINGS.md:13-34` — the run-1 defect table F1–F14 with a status column: F1 lesson kept, F2 fixed
  by process, F4 fixed, F5 recorded, F7 FIXED, F8 REMEDIATED, F9 VERIFIED AND KEPT, F10–F14 FIXED.
- `FINDINGS.md:120-130` — the run-2 plugin defects F15–F23, all FIXED.
- `FINDINGS.md:136-137` — process findings F24 ("CONFIRMED, worked around"), F25 ("Recorded").
- `FINDINGS.md:144-146` — F-1→F28 and F-2→F29 CLOSED in R11 (`c415a38`), independently re-proved
  by the Coordinator (mutants M5 and M6 now fail).
- `FINDINGS.md:403-431` — the run-7 host-audit table F55–F68; the relay defect F68 was fixed in
  bundle commit `190cd38`.
- `FINDINGS.md:432-438` — the install findings F69–F73 (git not on PATH; a linked bundle blocks a
  git install and the EPERM failure deleted the checkout's interior, restored 12/12 files equal;
  the README install route; a stale stat cache; history rewritten with 0 tree mismatches).
- `audit-rounds/FIX-REPORT-2026-11-10.md` §2 — all fifteen findings F1–F15 of the 2026-11-10 review
  are marked `fixed` with evidence; §3 verification: `test/run.mjs` ALL SUITES PASSED (3) exit 0,
  render test 57 checks, swarm-tools test 63 checks, a fresh `git archive` copy passes, and a runner
  with a broken assertion exits 1 then 0.
- `audit-rounds/AUDIT-REVIEW.md:14-18` — the pre-fix verdict "**ACCEPT WITH CORRECTIONS** — the
  wiring is sound, safe and mostly faithful… but nine Material defects must be fixed first"; its
  F1–F16 table (`:22-39`) is the list that FIX-REPORT then closed.

Still open:

- `FIX-REPORT-2026-11-10.md` §6, "What is not demonstrated, and what is left": (1) "this session still
  runs the old bundle (code fixed for the life of a session) — a new session is required"; (2) "the
  live host has not confirmed the fix yet" — the re-review table §5 marks C6 as "**met in the bundle;
  the live confirmation is now one new session away**"; (3) "the `worktrees` service is not in this
  profile (correct behaviour, not a defect)"; (4) a side effect of the re-install — `pnpm update`
  moved the profile's unrelated `billion-context` 0.1.212 → 0.1.213.
- `FINDINGS.md:104-107`: "LAB REPO LEFT AS FOUND: `D:\project\.agents-lab\lab-repo` still has
  uncommitted work from the rounds (2 modified + 3 untracked files)"; and "STILL OPEN (not mine to
  change)": the untracked files end with an EOF newline while tracked files do not (Reviewer N-2);
  the scratch probe files sit inside the package directory (Reviewer O-1); `textstats.__init__` does
  not re-export `vowel_ratio` (Reviewer N-3, out of scope); pre-existing ruff RUF022 on the
  unmodified `__init__.py:3` (Reviewer O-2); the rogue fork child `0d6e5311` "was still alive at
  23:56 and cannot be stopped (F5)"; and the Lab 1 leftovers already reported to the user.
- `FINAL-VERDICT.md:172-177` §7 "Still open (not mine to change)": the R13 lab repo left dirty on
  purpose; the Lab 1 (`reading-collector`) items — `pick_daily.py` writes an **empty day file**, the
  unattended **02:00 job chain must treat exit code 2 as a quiet morning** (exit 1 = broken feed,
  exit 2 = fetched but empty), the catalog-reorder commit, the duplicate test at
  `tests/…/test_cli.py:96`, the "06:00 job" nit in `test_cli_integration.py:164`, and the lab-1
  suite at "**448 passed, 24 deselected**"; and the lab repo "left as found: 2 modified + 3 untracked
  files".
- `FINDINGS.md:186-190` — the head_tree worktree was left on branch `swarm/lab10` at `c415a38` with
  nothing pushed, and CI does not consume the new JSON report yet (`.github/workflows/deploy.yml`
  lines 135-141).
- `FINAL-VERDICT.md:486-489` (§12 limits) — "the nightly job chain doesn't understand the new exit
  codes"; the branch is local, so "merge/drop is the reader's call".
- `FINAL-VERDICT.md:549-559` (§13.4 limits that stay) — app.asar is unreadable, so argument
  validation, result validation, error materialisation and the render's undeclared keys are
  unverified; the worktrees wiring is unit-tested against a stub only; a `subagent` outside the team
  can read the whole board through the Lead's credential; the plugin's board is a strict subset of
  the host's (`edit`, `set_dependencies`, `reassign`, `reopen` are not expressible).
- `FINAL-VERDICT.md:490-494` — measurement limit: native-teammate tool calls are not in the session
  store, so four native-teammate lanes are uncountable.

**Contradictions suspected against the current repository.** I checked the repository's git
metadata (read-only) against the documents. I did **not** open `prompt-overlay.md`,
`swarm-prompt.md` or `skills/` (out of scope), so these are contradictions between the *record*
and the *repository's git state*, not a re-audit of the shipped text.

1. **Three commit SHAs named in the audit-rounds documents do not exist in this repository.**
   `git cat-file -t 190cd38` → "fatal: Not a valid object name"; the same for `b68083f` and
   `15e7fc1`. These are cited as the bundle commits for the `boardAuthority()` relay fix
   (`FINAL-VERDICT.md` §13.5, `AUDIT.md` §7), the `§`-cleanup (`SECTIONS.md`) and the install-route
   push (`FINAL-VERDICT.md` §14). The corresponding changes *are* present under different SHAs:
   `403ef1f fix(board): walk the lineage from the caller, not from a parent field the host leaves
   empty` and `211029d refactor(prompt): name every section by its title, not by a number`. So the
   work is not missing — the recorded identifiers are unresolvable.
2. **The plugin's directory name in the record contradicts the current checkout.**
   `FINAL-VERDICT.md:3` — "**Plugin under test:** `@sages/swarm-workflow` → `D:\project\dsh-plugins\
   swarm-workflow`"; `RENAME.md` — "the directory stays `D:\project\dsh-plugins\swarm-workflow`"; the
   same old path appears in `AUDIT-TEXT.md`, `AUDIT-CODE.md`, `AUDIT.md`, `FIX-REPORT-2026-11-10.md`
   and `FINAL-REVIEW-2026-11-10.md`. The current checkout is `D:\project\dsh-plugins\
   dsh-swarm-workflow` and `package.json`'s name is `dsh-swarm-workflow` (history: `3cec879
   refactor: rename the plugin to dsh-swarm-workflow`). The rename of the *directory* is not in the
   record.
3. **Two staleness slips already flagged inside the record** (reported, not resolved by me):
   `FINAL-VERDICT.md:42`'s "the Developer's weaker file 11/12" is a pre-remediation figure and is
   "NO LONGER REPRODUCIBLE" (`FINDINGS.md:102`; `RETEST-evidence.md` §5; also `FINAL-VERDICT.md:61`);
   and `FINDINGS.md:51` said "15 conditions" where the file has 16 (`RETEST-evidence.md` §5 — "a
   wording slip").
4. **Point-in-time integrity figures differ between sections** and a reader could mix them:
   `FINAL-VERDICT.md` §5 reports the skill at 128 insertions/6 deletions and the policy at 28/96,
   while later phases report 179/6 and 32/96 (`SECTIONS.md`; `FINDINGS.md:377,399`). Not a
   contradiction — different moments — but they are quoted side by side in one document.

---

## 6. Numbers that are easy to misquote

- **"40 checks, 43 deliberate mutations"** — the craft-lab conformance suite (`README.md:63`). The
  same suite, re-run against the *control* arm, gave "**40 checks, 2 failures**"
  (`decision-line-break-reading.md`). The hidden case set is "16 cases" (`README.md:65`).
  "R1 to R6" is a requirement count, not a check count.
- **"the same 85 bytes"** — `mixed-lab/acceptance.md:12-15` is the byte length of the *expected
  output*, produced byte-for-byte identically by the three **executed** languages (Python,
  TypeScript, Java). Go and Rust were never executed (`acceptance.md` §8). Do not quote it as a
  five-language result.
- **28 clauses (Go) vs 24 clauses (Rust)** — `mixed-lab/report-crosscheck.md:22-23`. Different
  clause counts per lane, not a score; the Go lane's 28 = 26 met + 1 not met + 1 not applicable.
- **The swarm-lab quality deltas** — `swarm-lab/quality-comparison.md:15-27`: avg_function_length
  15.8 → 5.6 ("2.8× shorter"), max_function_length 25 → 14, max_nesting_depth 3 → 2,
  duplicate_line_ratio 0.1048 → 0.0, test_functions 42 → 51. The instrument is the lab's own copy
  of `tools/quality_report.py`, and the comparison is one pass against a reviewed multi-round pass.
  The report's own caveat (`swarm-lab/acceptance.md:105-108`): "the metric set is the lab's own
  instrument, not an independent quality standard, and the control arm was produced by the same
  model family — **the comparison shows a difference between one pass and a reviewed multi-round
  pass, not a general law.**" Also `test_functions: 51` under-counts a 54-test suite (NB7).
- **Tool-call counts** — "≈317 agent tool calls" (run 1, `FINAL-VERDICT.md:6`), "471" (run 2, `:7`),
  "731" (run 6, `:11`), "111" (R13, §5.2), "≈160 Coordinator tool calls" (run 2). These are
  per-run figures; they are not additive into a single total.
- **Test-suite counts across the record** — "435 passed" (baseline, `audit-rounds/HT-PLAN.md:21`),
  "448 passed, 24 deselected" (Lab 1, `FINAL-VERDICT.md:176`), "454 passed, 24 deselected"
  (run 2, `:42`), "470 passed, 24 deselected" + 24 slow site tests = 494 (run 6, `:11`). Different
  repos and moments. The same run-2 suite is reported with two different wall clocks: "454 passed,
  24 deselected in 665.40s" (`HT-PLAN.md:82`) and "454 passed, 24 deselected in 754.59s (0:12:34)"
  (`FINDINGS.md:188`).
- **Tool-check counts** — "62 checks" (`audit-rounds/AUDIT.md:142`, `FINAL-VERDICT.md` §13.3) then
  "**63** checks" after the relay fix (`AUDIT.md:201`, `FINAL-VERDICT.md` §13.5); the render test
  moves 30 → 44 → 57 (`FINDINGS.md:96,98`; `FIX-REPORT-2026-11-10.md:43`).
- **Audit finding counts** — "9 material + 4 minor findings fixed" (`FINAL-VERDICT.md:12`) against
  `AUDIT-REVIEW.md:22-39`, whose own table lists F1–F9 Material, F10–F13 Minor and F14–F16 Notes
  (16 rows).
- **"11/12" vs "12/12"** — the Developer's weaker file "11/12" is pre-remediation and no longer
  reproducible (`FINAL-VERDICT.md:61`; `FINDINGS.md:102`; `RETEST-evidence.md` §5); the canonical
  file's "12/12" and the R11 "39 passed, 12/12 kills, m12 EQUIVALENT" (`FINAL-VERDICT.md:62`).
- **"58 tools" vs "64"** — "a plain `subagent` gets a reduced registry: 58 tools against the Lead's
  64" (`FINAL-VERDICT.md:159`); the second live probe counted "**60** tools: the 58 host tools plus
  swarm_task and swarm_child" (`AUDIT.md:176`), and the third probe counted 61 names in its own
  schema against the registry's 60 — resolved as a probe-side count, not a stale prompt
  (`AUDIT.md:221-224`).
- **A character-corruption artifact in `AUDIT.md`** — a few lines have their first character
  replaced or dropped, so a verbatim quote from that file needs care: `AUDIT.md:199` reads
  "	ools/test-swarm-tools.mjs" (for `tools/…`), `:194` reads "oardAuthority()" (for
  `boardAuthority()`), `:181` and `:211` show the same for `team_task_*` and `task-1`.

---

## 7. What I could NOT determine

- **I read the documents that carry the verdicts, not every report.** Not read in full:
  `audit-rounds/DESIGN-INVENTORY.md`, `DESIGN-REVIEW.md`, `DESIGN-requirements.md`,
  `DESIGN-handover.md`, the `HT-*.md` series other than `HT-PLAN.md`, the `HT2-*.md` series,
  `INSTALL.md`, `CLEANUP.md`, `REVIEW-verdict.md`, `_appendix-verdict.md`, `EFFICIENCY.md`,
  `R12-live.md`, `provenance-user-turns.md`, `audit-rounds/briefs/*`, `audit-rounds/tools/*`,
  `provenance/user-skill-paste.md`, `craft-lab/hidden-cases.py`, `craft-lab/spec-textnorm.md`,
  `craft-lab/report-craft-arm.md`, `craft-lab/report-control-arm.md`, `craft-lab/report-tester.md`,
  `mixed-lab/contract.md`, `mixed-lab/oracle.md`, `mixed-lab/expected.json`, most of the
  mixed-lab per-language lane reports, and parts of `swarm-lab/report-r10.md`,
  `report-r9-primitives.md`, `report-workflow-api.md`, `report-workflow-cli.md`,
  `quality-r2.json`, `quality-r2b.json`.
- **I re-ran nothing.** The three test beds were deleted from the machine (`README.md:8-13`), so
  every figure above is read from the record, not re-measured. I did not execute `node test/run.mjs`
  (that belongs to the fourth requirement of `.agents/requirements/orientation.md`, lines 32-35).
- **I could not verify the lab repositories' commits** (`0c5b1a5`; `28ff747`, `ae90b25`, `5a2c807`;
  `120483e`…`7612b0b`; `cb51065`, `4ce9aa8`; `c415a38`, `4525f25`, `cb1be29`, `3e9bc26`, `fdb2716`) —
  those repositories are gone. Only `c99d993` (the swarm-lab plugin fix) could be confirmed to exist
  in this repository's history.
- **I did not open the shipped text** (`prompt-overlay.md`, `swarm-prompt.md`, `skills/`) — out of
  scope. So the contradiction check in §5 is limited to git metadata and the record's own
  statements; I cannot say whether the shipped files still match the audit's findings.
- **"How many audit rounds" depends on the counting unit**: 7 runs/phases (`FINAL-VERDICT.md:6-12`),
  or 13 rounds within run 1, or the "ten rounds" of run 1's own heading (`FINAL-VERDICT.md:48` —
  "## 2. The ten rounds"). All three counts are quoted above rather than reconciled.
- **Whether the Go divergence has since been fixed elsewhere** — the record says it must be applied
  "where a Go toolchain exists" (`decision-boundaries.md:48`); no such fix appears in this
  repository's history that I could see, and I did not search the whole tree for a Go implementation.
- **The exact wording of the acceptance reports' boundaries** is quoted from the sections headed
  "What was not verified" in each of the three acceptance reports; I did not reconcile those lists
  against each individual lane report.

---

## 8. Report file

`D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports\orientation-validation.md`

This is the only file I created or modified. No file inside `docs/validation/` was changed.
