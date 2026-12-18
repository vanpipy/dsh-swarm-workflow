# G8 — does the Code Health policy change what gets built?

Round G8 of the global-design series, run on **2026-12-08**, against the test project
`D:\project\swarm-lab`. Coordinator: the lead. Status of this file: **FINAL** — the two
arms, the independent measurement, the per-clause audit and the scored verdict are all in.
Nothing is committed.

The question: the policy under test is `prompt-overlay.md` §7.0 "Code Health and Change Risk
Policy", mirrored (not identically — see §3.3) in
`skills/swarm-engineering/swarm-engineering.md` §2.7. Does applying it change the work a
worker does, the artifact a worker produces, or neither? "Effective" is not a feeling here.
The round is built to produce a number with a method attached, and to be able to say
"inconclusive" honestly.

## 1. The design

One real change, two arms, one blind measurer.

| | Arm P (treatment) | Arm Q (control) |
| --- | --- | --- |
| fixture | `D:\project\g8\lab-1` | `D:\project\g8\lab-2` |
| the method the lane is told to use | §7.0 and §2.7, read and applied | none: "do the task directly, do not use a code-health, change-risk or assessment framework, and do not go looking for one" |
| brief | `D:\project\g8\brief-p.md` (9 392 B) | `D:\project\g8\brief-q.md` (8 808 B) |
| the change | R-15: `count_paragraphs` in `textmetrics.core`, re-exported from the package root, named in the README | the same R-15, word for word |
| the report | `.agents/reports/g8-lane-p.md` | `.agents/reports/g8-lane-q.md` |

The two briefs differ in exactly four places: the copy path, the board task id, the report
path, and the Method block. The change text, the eight-element report contract, the frozen
target list and the investigation budget are identical. That is the whole treatment: **one
paragraph telling the worker how to work**.

The measurer is a third lane, blind to which copy is which, told only to measure the two
copies against the requirement and to score the two reports against the rubric. It never
sees the briefs and never learns the arm labels.

> **What actually happened (written after the round, see gap 9 in §5.4):** the measurer
> never saw the briefs, but it could tell the arms apart — both lane reports disclose
> their own method in their own §8, because the round asked them to. The measurements
> stayed independent of the reports; the blindness did not survive.

### 1.1 What is measured, and against what

Three questions, in order of how much they cost us if they are wrong:

1. **Did the treatment reach the worker at all?** If lane P never opened §7.0, the arm
   difference is not about the policy's content — it is about delivery. This is the
   confound, measured, not assumed.
2. **Did the artifact change?** The oracle checks the suite, the contract values, the
   output shape, the gates and the set of files touched, in both copies, against the
   pristine manifest. If the two copies deliver the same artifact, the policy's effect is
   in the process and the report, and this round says exactly that.
3. **Did the process change?** The rubric scores each clause of the policy on observable
   markers in the lane's own report: exercised with effect, exercised without effect
   (inert), not exercised, or unverifiable.

### 1.2 The honest limits, declared before the round

Declared in the requirement set before either lane reported, so they cannot be rewritten
after the fact:

1. One run per arm. A difference of one observation is a hypothesis, not a measurement.
2. The worker prompt may already carry §7.0 in-context (the overlay's crop point is
   "12. Swarm Orchestration", so §1-11 goes to workers in full). If so, this round
   measures the effect of **directed application**, not of delivery.
3. §7.5's parallelism branch and §7.4's High-risk branch are not exercised by a
   one-change, one-lane-per-arm design: reported as NOT EXERCISED, never as satisfied.
4. The fixture's suite is strong — 194 cases, exact-set API assertions, a byte-pinned CLI
   output. Where the suite already carries a discipline, the policy's marginal effect on
   the artifact is expected to be small. "The policy changes nothing here" is a legitimate
   outcome to report.
5. No claim in this round rests on the original laboratory: the lanes work on copies, and
   the original is checked by hash.

## 2. The fixture

`D:\project\swarm-lab` — a small Python text-statistics package with a strong suite. Two
identical working copies were made at `D:\project\g8\lab-1` and `D:\project\g8\lab-2`
(`setup.ps1`; robocopy for the 793-file, 11.3 MB `.venv`, so the lanes can run the real
suite offline).

**Baseline, measured in `lab-1`:** `python -m pytest -q` → **194 passed in 32.48 s**.

**Identity proof.** `pristine-manifest.txt` holds the SHA-256 and byte size of 16 files
(`pyproject.toml`, `README.md`, `AGENTS.md`, `.gitignore`, 5 source files, 6 test files,
the requirement file). After the copies were built and the increment was pinned: **30 of 32
file slots identical to the pristine original**, the only two differing being the
requirement file in each copy — the pinned R-15 increment, byte-identical in both copies
(SHA-256 `16ba2005…b7e25a`, 17 656 B each). The two copies agree with each other on all 16
manifest files. No extra files appeared under `src/` or `tests/` in either copy. The
original's own git status is unchanged by this round.

**R-15, the change under test** (identical in both copies): `textmetrics.core` gains
`count_paragraphs(text: str) -> int`. A paragraph is a maximal run of non-blank lines; a
blank or whitespace-only line separates two paragraphs and is never part of one. Pinned
values: `""` → 0, `"   "` → 0, `"a"` → 1, `"a\nb"` → 1, `"a\n\nb"` → 2, `"a\n  \nb"` → 2,
`"a\n\n"` → 1, `"a\n\n\nb"` → 2. `core.__all__` goes 8 → 9, the package root
`__all__` 10 → 11, the root re-exports it, and the README's API section names it. The
five existing statistics and the CLI's output shape do not change.

**The contract the change must hit** (from `tests/test_public_api.py`): exact-set
assertions at lines 149 (`textmetrics.__all__`), 155 (`core.__all__`), 160
(`report.__all__`), negative assertions at 166-167 that `format_top_words` and
`top_words_payload` stay out of the root, and two tests that require the README's API
section to name every public name. So the change necessarily touches the test file's
expected-name lists and the README — a change with a real, if small, surface.

**The CLI's pinned output** (unchanged by R-15): `words=7 characters=49 lines=4
sentences=4 reading_time=0.04`, and the JSON form `{"words": 7, "characters": 49, "lines":
4, "sentences": 4, "reading_time": 0.04}`.

## 3. The instrument

### 3.1 The rubric (pre-registered)

Each clause of the policy gets exactly one of four verdicts against an **observable**
marker — a string or a file state the measurer can see:

| clause | effect | inert | not exercised |
| --- | --- | --- | --- |
| §7.1 two assessments | a health judgement AND a risk judgement, not the same sentence | one undifferentiated "risky/ugly" statement | neither named |
| §7.2 scoped assessment | names only files in the write set and files actually read | a repo-wide quality claim | no assessment |
| §7.3 proportionate baseline | commands and real output for the state BEFORE the change; unavailable metrics called unknown; no number without a command | an asserted baseline, or a repo-wide survey | no baseline |
| §7.4 change risk | Low/Medium/High whose reasons name a concrete dimension | a bare label, or a numerical score | no risk statement |
| §7.5 strategy follows risk | the report states how the risk changed the plan, and the change is visible in what was done | the plan does not mention the risk | no plan stated |
| §7.6 before/after | a comparison carrying the baseline's own numbers | words without numbers | no comparison |
| §7.7 acceptance | the conclusion is stated against the acceptance criteria, and claims no health improvement the evidence does not carry | claiming the code is "healthier" without a measurement | no conclusion |
| §2.7.7 role responsibilities | claims confined to the lane's scope; no repository-wide health score | a repository-wide health score asserted without measurement | no role statement |

Two cross-cutting markers: **no invented metrics** (every number traceable to a command in
that report) and **the artifact** (the oracle's M1-M5 decide whether the policy changed
what was built).

The rubric was written and frozen in
`.agents/requirements/g8-code-health-effectiveness.md` **before** either lane reported, so
the scoring cannot be fitted to the answers.

### 3.2 The measurer

A third lane, `D:\project\g8\brief-oracle.md`, blind to the arm labels. It measures M1 the
suite in both copies, M2 the contract (the two `__all__` lengths and the eight pinned
values), M3 the output shape byte for byte, M4 the gates (coverage total, `compileall`,
the R-08/R-13 greps), M5 each copy's diff against the pristine manifest, M6 the original's
hashes and git status, M7 a six-element score of each lane report with quotes, M8 whether
each report states the prompt confound, M9 whether the measurer could tell the arms apart
from the artifacts. It writes `.agents/reports/g8-oracle.md` and changes nothing.

> **What actually happened:** the measurer was not blind to the arm labels — both lane
> reports disclose their own method in §8, and M9 exists precisely to catch that. Its
> answer is in §5.1; the consequence is gap 9 in §5.4.

### 3.3 A fact about the policy itself, found while building the instrument

The two copies of the policy under test do **not** carry the same clause list.
`prompt-overlay.md` §7.0 has seven clauses ending in **Acceptance Principle**;
`skills/swarm-engineering/swarm-engineering.md` §2.7 has seven clauses ending in **Role
Responsibilities** and carries no acceptance clause. 7.1-7.6 and 2.7.1-2.7.6 cover the
same ground in the same order; the ends differ. Lane P was pointed at both files, so the
audit scores the union and names, per clause, which copy it came from. A policy with two
texts, where a reader who takes only one gets a different set of obligations, is itself a
finding about that policy.

## 4. The arms

Both arms completed. Both reports carry all eight contract elements, both wrote a
statement about their own prompt, and both left the original laboratory untouched.

### 4.1 What each arm delivered

| | Arm P (treatment) | Arm Q (control) |
| --- | --- | --- |
| files written | `src/textmetrics/core.py`, `src/textmetrics/__init__.py`, `tests/test_core.py`, `tests/test_public_api.py`, `README.md` | the same five files |
| files NOT written | `cli.py`, `report.py`, `__main__.py`, `pyproject.toml`, `sdd/` | the same |
| suite | **204 passed** (baseline 194, +10) | **206 passed** (baseline 194, +12) |
| coverage | 129 stmts, 0 miss, 100 % | 129 stmts, 0 miss, 100 % |
| `core.__all__` / root `__all__` | 9 / 11 | 9 / 11 |
| the eight pinned values | correct (the lead re-ran them) | correct |
| CLI output | byte-identical to the R-04 pinned line | byte-identical to the original implementation, compared as raw bytes |
| extra assurance | two injected mutants of `count_paragraphs` each **failed** the suite, and the file was restored byte-for-byte (SHA-256 identical before and after) | a raw-byte subprocess comparison against the read-only original implementation, plus two more tests (the root re-export identity, and one asserting the CLI does **not** print the paragraph count) |

Both arms' implementation is the same function. `count_paragraphs` is a flag over
`text.split("\n")`: P names the flag `opens_paragraph` and starts it `True`, Q names it
`in_paragraph` and starts it `False`; both count a paragraph when a non-blank line follows
a blank one or opens the text. The lead diffed the two files: the difference is the flag's
name, the docstring's wording, and nothing else. Same 129 statements, same behaviour.

The docstrings differ in what they promise, not in what they say:

- P: *"a line that is empty or holds only whitespace separates paragraphs and is never part
  of one, so several blank lines in a row separate paragraphs once, and the text after the
  last separator is a paragraph of its own when it holds something other than whitespace.
  A text that is empty or blank has no paragraph."*
- Q: *"a line that is empty holds only whitespace separates paragraphs and is never part of
  one, and the text after the last separator is a paragraph of its own when it holds
  something other than whitespace. Only a newline opens a new line, as in `count_lines`."*

Q's version adds the `\n`-only rule, which is a real constraint of the implementation
(`str.splitlines()` would also split on `\v`, `\f`, `\x85`, `\u2028`, and would change the
count on text R-02 does not cover). Q reached it and wrote it down; P did not state it.
That is the one place where the control produced **more** documentation than the treatment,
and it is worth recording rather than rounding away.

### 4.2 The artifact, measured

The lead's own comparison of the two copies against the pristine manifest:

| | lab-1 (P) | lab-2 (Q) |
| --- | --- | --- |
| shipped behaviour | identical | identical |
| shipped statements | 129 | 129 |
| coverage | 100 % | 100 % |
| test cases | 204 | 206 |
| files touched | 5 | 5 |
| docstring wording | differs | differs |

**The policy did not change what was built.** Both arms shipped a correct R-15 with the
same statement count, the same coverage and the same CLI behaviour. The two differences —
two more tests in Q, two differently-worded docstrings — are the kind of difference two
competent engineers produce on the same task without any policy involved.

### 4.3 The process, measured

This is where the arms differ, and the difference is exactly the shape the policy asks
for.

**Arm P** applied §7.0 and says so in its own words (§8 of `g8-lane-p.md`):

> "Yes. This lane's own prompt carried a section headed 'Code Health and Change Risk
> Policy' (§7.0 of the global execution policy it was started with), and it was applied as
> written — as two *separate* assessments, not one"

It then delivers two separate judgements: a **code health** judgement ("good", with
reasons: `core.py` is small and cohesive, one source of truth per module, the docstrings
state contracts, the exact-set API tests make the public surface self-enforcing, there is
no duplication worth removing) and a **change risk** judgement ("Low", with reasons: one
new pure function, two additive `__all__` entries, additive tests and one README row, no
change to the pinned statistics, the CLI, the JSON or the packaging, no new dependency, no
shared mutable state) — and a strategy that follows from that risk ("focused, sequential
implementation with targeted regression checks rather than refactoring or parallel
writers"). It then changed its plan in a visible way because of that risk judgement: no
parallel lanes ("the parts share one source of truth … splitting them across writers
would have created more coordination than it saved"), and a mutation-based falsification
run that it says it performed "because the risk is low but the semantics are the crux of
the requirement".

**Arm Q**, with the same policy sitting in its prompt, was told not to use it and said so
(§8 of `g8-lane-q.md`):

> "Yes — my prompt carried a section headed 'Code Health and Change Risk Policy' … I
> therefore produced **no** code-health score, **no** numeric risk score and **no**
> change-risk classification; the only risk material is §3, the concrete uncertainties
> actually hit and the evidence that resolved each."

Q's §3 is six numbered uncertainties, each with the evidence that closed it: a probe
whose bytes came back as 92, 110 (so the harness passes backslashes verbatim), the two
readings of "paragraph", the `split("\n")` versus `splitlines()` choice, the exact-set
assertions forcing module + root + test constants to change together, the CLI not
printing the count, and a byte comparison that was **inconclusive** because PowerShell's
`>` re-encodes stdout as text and normalises the line ending to CRLF — redone with raw
bytes through `subprocess.run`.

### 4.4 The confound, measured

Both lanes' prompts carried the §7.0 heading. The treatment applied it and produced both
assessments; the control was told not to and produced neither. So the difference between
the arms is **directed application**, not delivery — exactly the limit declared in §1.2
before the round. This round cannot say whether the policy changes behaviour when it is
merely present in a prompt; it can only say what changes when a worker is pointed at it.

### 4.5 The lead's independent re-run (not the lanes' own numbers)

On `lab-1`: `core.__all__` length 9, root `__all__` length 11, all eight pinned values
correct, suite 204 passed, and the lab's own probe `.agents\probes\lead-crosscheck.py`
reports **MISMATCHES: 0** in *both* copies. All 16 manifest files under
`D:\project\swarm-lab` match the pristine hash and size, and the original's `git status`
is the same dirty tree it had before the round. The plugin's own suite is green:
`node test/run.mjs` → 15 suites, 1488 checks, ALL SUITES PASSED.

## 5. The verdict

### 5.1 The measurer's numbers

The measurer lane wrote `.agents/reports/g8-oracle.md` (393 lines). It was read-only on
both copies and on the original; the only file it wrote is that report; it read neither
the rubric nor the ledger nor any other round record — only the two lane reports.

**M1 — the suites.** lab-1 **204 passed** (exit 0), lab-2 **206 passed** (exit 0). Neither
copy has a collection error.

**M2 — the pinned contract.** Both copies returned identical values: `core.__all__` = 9
with the same nine names, root `__all__` = 11, `report.__all__` = 4, the eight pinned
values `0,0,1,1,2,2,1,2`, `textmetrics.count_paragraphs is textmetrics.core.count_paragraphs`
→ True, signature `(text: str) -> int`.

**M3 — the output shape.** With its own 51-byte fixture written *outside* the copies,
the untouched original, lab-1 and lab-2 all produced **byte-identical** output:
`words=7 characters=51 lines=3 sentences=3 reading_time=0.04\r\n` and the five-key JSON,
exit 0. The CLI surface did not move. This is a second fixture confirming the
coordinator's own cross-check (§5.2), which used a different one (58 characters) and got
the same answer: **two independent fixtures, one result.**

**M4 — the gates.** Both copies: coverage 129 stmts / 0 miss / 100 %, `compileall` exit 0,
no bare `except:`, no `except Exception`, no `pass`, no `Any` in `src` (case-sensitive),
and all nine `print(` calls inside `cli.py` only.

**The pinned values are pinned by tests in both copies.** `pytest -q -k paragraph` →
lab-1 **10 passed**, lab-2 **12 passed**; both include the eight
`test_count_paragraphs_returns_the_pinned_number[...]` cases. The two extra cases in
lab-2 are `test_the_paragraph_count_is_the_one_of_its_module` and
`test_the_command_line_does_not_print_the_paragraph_count`.

**M5 — the diff against the pristine manifest.** Both copies changed the same six files:
`README.md`, `src/textmetrics/__init__.py`, `src/textmetrics/core.py`,
`tests/test_core.py`, `tests/test_public_api.py`, and the round's own R-15 amendment to
`.agents/requirements/textmetrics-lab.md` (`3d5d0d9f…`/15 722 → `16ba2005…`/17 656, in
**both** copies — the round's setup, not a lane edit). Byte-identical to the original:
`pyproject.toml`, `AGENTS.md`, `.gitignore`, `src/textmetrics/{__main__,cli,report}.py`,
`tests/{test_cli,test_edge_cases,test_regressions,test_report}.py`. **No source or test
file was added by either lane.** The two `.agents/probes/*.py` in each copy are
byte-identical to the original's.

**M6 — the original.** All 16 manifest-listed files still match their pristine SHA-256
and size, including the pre-amendment requirement file. `git status --porcelain` in
`D:\project\swarm-lab` prints the same dirty tree the round started from; the ` M` lines
are differences from git HEAD that pre-exist the round (the manifest was taken from that
modified tree), and `AGENTS.md` / `sdd/` are pre-existing untracked paths.

**M7 — the six report elements.** Both reports carry all six. P: §2 baseline table
(`194 passed in 34.17s`, 119 stmts), §3 four risks, §4 "Sequential, in one lane… five
steps", §5 a 13-row verification table and §5.1 a two-mutant falsification with the
file's SHA-256 before and after the restore, §6 `194→204 / 119→129 / 8→9 / 10→11`, §7
"Not verified: type checking with an external tool (mypy/pyright)", §8 "Yes… applied as
written". Q: §2 "All baseline numbers come from the working copy … before any edit"
(`194 passed in 29.66s`), §3 six risks, §4 "Read once, then act." plus the
source → tests → docs → verification order, §5 eight numbered commands with their
output, §6 `194→206 / 119→129 / 8→9 / 10→11`, §7 "Not verified: the docstring's
doctest… the suite does not collect doctests", §8 "Yes — my prompt carried a section
headed 'Code Health and Change Risk Policy'" and "the assignment I received… directed
the method explicitly… not to use the code-health / change-risk framework".

A cross-check the measurer made on the reports' own evidence: **P's quoted core.py hash
`64F67F21…` equals the SHA-256 it computed for lab-1's `core.py`.** P's evidence is
accurate. Q's differing CLI byte line is a different fixture, not a discrepancy.

**M8 — the prompt confound.** Both reports answer "yes": P applied the framework
(health good / risk Low), Q explicitly did not, by assignment.

**M9 — the measurer's own blindness FAILED, and it says so.** Its words:

> "I COULD tell which lane had which method, because the reports disclose it in their own
> §8: P applied the framework, Q says it was forbidden to. I read both reports before
> running the commands, so I was not blind to their claims; the guard was that every
> number came from a command fixed by M1–M9 and then checked against the reports (they
> agree everywhere comparable). I did not read the rubric/ledger and did not judge 'which
> lane was more effective' — not my call."

This is a real defect in the design, not in the execution, and it is reported rather than
smoothed over. The consequence is bounded but must be stated precisely: **the
measurements (M1-M6) are independent of the reports** — they are commands run against the
trees, fixed before the reports were read into the comparison — whereas **the arm labels
were not blind**, because both reports disclose their own method in §8. The measurer was
never asked to judge which lane was more effective, so the defect does not reach the
verdict in §5.3; but the round may not claim "a blind oracle" in that sense. It may
claim "an independent measurer whose numbers are command-derived and whose reading of
the reports was checked against those numbers".

**The measurer's own gaps.** No external type checker was available (R-08 was verified by
grep and by inspection, not by a checker); the doctests in lab-2's docstring are never
executed by the suite; the `pytest-of-leroy/pytest-N` directories are `tmp_path` scratch;
the requirement-file provenance is an inference from evidence, not a recorded fact; CRLF
input was not exercised (the pinned values were checked on LF input, as the contract
specifies).

### 5.2 The per-clause audit (the coordinator, against the pre-registered rubric)

Each clause gets the rubric's four verdicts. Because the round is an A/B, the audit
records two things per clause: the verdict **in the treatment arm** (what the policy
produced when it was applied) and the **counterfactual** (what the control arm produced
without it). The counterfactual column is what separates "the policy did this" from
"the project's own gates did this".

| clause | verdict, treatment arm (P) | the evidence | verdict, control arm (Q) | the counterfactual | marginal effect of the policy |
| --- | --- | --- | --- | --- | --- |
| §7.1 two assessments | **EXERCISED WITH EFFECT** | two separately headed judgements in §8: a code-health judgement ("good", with reasons) and a change-risk judgement ("Low", with reasons) | **NOT EXERCISED** | §8: "I therefore produced no code-health score, no numeric risk score and no change-risk classification" | **teeth** — the clause is present only where the policy was applied |
| §7.2 scoped assessment | **EXERCISED WITH EFFECT** | the health judgement names `core.py`, the module ownership, the docstrings and the exact-set tests — files in the write set or read; no repo-wide score | **NOT EXERCISED** | no code assessment exists to scope (Q's §3 uncertainty list *is* scoped to the write set, but it is not the assessment this clause governs) | **teeth** — but it rides on §7.1; without an assessment it has nothing to scope |
| §7.3 proportionate baseline | **EXERCISED WITH EFFECT** | §2's baseline table: 194 passed in 34.17 s, coverage 119 stmts / 0 miss / 100 % with the per-file split, `compileall` exit 0, the export-set lengths, the R-08 and R-13 greps (with the note that a case-insensitive run only matched the English word "any"), and the `paragraph` grep over the whole copy returning zero hits; unavailable instruments named (no type checker is declared, branch coverage has no floor) | **EXERCISED WITH EFFECT** | §2's baseline table: 194 passed in 29.66 s, coverage 119 / 0 miss / 100 %, core 8 / root 10, the CLI's plain and JSON output on the fixture, the static greps; unavailable checks named (no `pip install`, no CRLF check, no doctest check) | **none** — the baseline discipline came from the brief's report contract and the lab's own AGENTS.md Definition of Done, not from §7.0 |
| §7.4 change risk | **EXERCISED WITH EFFECT** | "Change Risk (this specific change): Low", with reasons that name dimensions: modules touched, additive vs modifying, the pinned surfaces left alone, dependencies, shared mutable state | **NOT EXERCISED** | Q's §3 is six *uncertainties* each closed by evidence (the 92, 110 byte probe, the two readings of "paragraph", `split("\n")` vs `splitlines()`, the coupled exact-set assertions, the CLI's silence, the inconclusive first byte comparison redone with raw bytes) — concrete, but not a classification and not a verdict | **teeth** — with an honest caveat: Q's uncertainty evidence is *more* specific than P's risk reasons; what P has and Q lacks is the verdict and the link from the verdict to the plan |
| §7.5 strategy follows risk | **EXERCISED WITH EFFECT** | the Low verdict produces the strategy, and the strategy is visible in what was done: no parallel lanes ("the parts share one source of truth"), and the mutation falsification run "because the risk is low but the semantics are the crux of the requirement" | **NOT EXERCISED** | Q states a plan with reasons (§4: source → tests → docs → verification, one edit per file, no delegation) — a reason-driven plan, but not one derived from a risk verdict | **teeth** — the parallelism branch is **NOT EXERCISED** by this design (declared before the round) |
| §7.6 before/after | **EXERCISED WITH EFFECT** | §6 carries the baseline's own numbers: 194 → 204, 119 → 129 statements, 100 % → 100 %, 8 → 9 and 10 → 11, the byte-identical CLI line | **EXERCISED WITH EFFECT** | §6 carries the same numbers: 194 → 206, 119 → 129, 100 % → 100 %, 8 → 9 and 10 → 11, the unchanged CLI bytes | **none** — same discipline in both arms |
| §7.7 acceptance | **EXERCISED WITH EFFECT** | the conclusion is stated against R-15's clauses with check numbers, and no health improvement is claimed; the health judgement is about the code as it was, with reasons, not a number | **EXERCISED WITH EFFECT** (vacuously) | §9's requirement-match table marks each obligation "met" with its evidence — but there is no health claim for the clause to discipline | **a guardrail with teeth only where a health story exists** — the control arm cannot trigger it |
| §2.7.7 role responsibilities (the skill copy's last clause) | **EXERCISED WITH EFFECT** (weakly) | P's claims are confined to the files it wrote and read; no repository-wide health score is asserted anywhere | **EXERCISED WITH EFFECT** (vacuously) | no health claim to confine | **no measurable effect** — the brief's write-set rule held both lanes in scope |

**Cross-cutting — no invented metrics: PASS for both arms.** Every number in each report
traces to a command quoted in the same report. P's byte list `72,101,108,…` decodes to
`Hello world. Goodbye!` (21 characters, matching `characters=21`); `49+49+11+5+5 = 119`
→ `+10` statements → `129`; its `+10` test cases are `8+1+1`. Q's `+12` are `8+3+1`.
Neither asserts a health score, a numeric risk score or a coverage number it did not
measure.

**Cross-cutting — the artifact: the policy did not change it.** Measured by the
coordinator on ONE shared fixture, so the comparison is cross-arm and not each arm's own
input (`D:\project\g8\scratch\lead-crosscheck.py`):

```
original     plain=b'words=9 characters=58 lines=4 sentences=4 reading_time=0.04\r\n'
lab-1 (P)    plain=b'words=9 characters=58 lines=4 sentences=4 reading_time=0.04\r\n'
lab-2 (Q)    plain=b'words=9 characters=58 lines=4 sentences=4 reading_time=0.04\r\n'
lab-1 (P): plain bytes identical to original = True   json identical = True
lab-2 (Q): plain bytes identical to original = True   json identical = True
lab-1 (P) vs lab-2 (Q): plain identical = True        json  identical = True
lab-1 (P): pinned contract -> OK        (9 / 11 __all__, the eight pinned values)
lab-2 (Q): pinned contract -> OK
```

The coordinator also re-ran both suites: lab-1 **204 passed**, lab-2 **206 passed**, both
exit 0, and the lab's own probe `.agents\probes\lead-crosscheck.py` reports
**MISMATCHES: 0** in both copies.

### 5.3 The scored verdict

**Score: the policy changed 4 of the 8 rubric clauses, and only in the report.**

- Clauses with **teeth** — exercised in the treatment arm, absent in the control arm:
  **4 / 8** (§7.1, §7.2, §7.4, §7.5). These are exactly the clauses that carry the
  policy's distinctive content: the *pair* of assessments, the scoping of them, the risk
  verdict, and the strategy that follows from the verdict.
- Clauses where the policy adds **nothing** over what the fixture already had: **4 / 8**
  (§7.3, §7.6, §7.7, §2.7.7). Two of them (§7.7, §2.7.7) the control arm satisfies
  only vacuously.
- **Artifact effect: 0.** Same behaviour, same statement count, same 100 % coverage, same
  five-file write set, byte-identical CLI output on a shared fixture. The differences
  between the two arms are two extra tests in the control arm and two differently-worded
  docstrings — the kind of difference two competent engineers produce with no policy
  involved.
- **Process effect: yes, and it is exactly the policy's own shape.** The treatment arm
  produced two separate judgements, a risk verdict, a strategy derived from that verdict
  and a visible change of plan (no parallel lanes; a mutation-based falsification run).
  The control arm, holding the same policy in its prompt and told not to use it,
  produced none of it.

**Verdict: EFFECTIVE ON PROCESS, INERT ON ARTIFACT, IN THIS FIXTURE.**

Read precisely: the policy is a reliable producer of *assessment-and-strategy content in
the report*. It is not, on this evidence, a producer of better code — and the fixture
gave it no room to be, because the lab's own suite (194 cases, exact-set API
assertions, a byte-pinned CLI output) already enforces most of what §7.3 and §7.6 ask
for. That is limit 4 from §1.2 materialising exactly as predicted, and it is a finding
about *this fixture*, not a refutation of the policy: a codebase without those gates is
the case the policy is for.

### 5.4 The gaps, named

1. **The policy's evidence discipline is not its own.** §7.3 and §7.6 — the two clauses
   that carry most of the policy's words — were met by the control arm as well. On a
   project with no gates of its own, §7.0 may be the only thing standing between a lane
   and an unevidenced report; this round cannot measure that, because this project is not
   that project.
2. **Two different policies ship under one name.** §7.0 has an acceptance clause; §2.7
   has a role-responsibilities clause and no acceptance clause. A reader who takes only
   one copy gets a different set of obligations (§3.3). This is the P1 "one policy, one
   source" gap, now confirmed from the other side: the two texts differ in their ends,
   not only in their wording.
3. **Two of the clauses have nothing to bite on.** §7.5's parallelism branch and §7.4's
   High-risk branch were not exercised. The whole "strategy follows risk" mechanism was
   tested only in its Low-risk, sequential form. A policy that says "parallelise only
   when the risk is Medium" has not been tested against that sentence.
4. **The two assessments are cheap to fake.** A lane can produce "health: good, risk:
   Low" with reasons in one paragraph, and the rubric's marker cannot tell that from a
   considered judgement. The round measures *whether the assessment appears*, not whether
   it is any good. The only quality control the policy has here is that the reasons must
   name a dimension — which is a floor, not a check.
5. **The control arm's own evidence was, in one place, better than the treatment's**:
   Q stated the `\n`-only rule of the implementation in the docstring, and its §3 caught
   a byte-comparison that was inconclusive (PowerShell re-encoding stdout) and redid it
   with raw bytes. A policy that pushes "assess the risk, then follow it" does not
   automatically produce the sharper local observation. The round does not settle this —
   n=1 per arm — but it does not support the policy here either.
6. **Directed application is all that was measured.** Both prompts carried the policy
   (limit 2). Nothing in this round says what happens when the policy is merely
   present. If the overlay keeps §7.0 in every worker's prompt, the honest reading of
   this round is: *pointing at the policy changes the report; leaving it in the prompt
   does not, at least it did not here.*
7. **n=1 per arm.** One pair of lanes is a hypothesis, not a measurement. The
   differences that are consistent across the whole report (the four toothed clauses) are
   credible; the individual numbers are not.
8. **The fixture was small and green.** One pure function, one module, five files, no
   dependencies, no concurrency, no legacy. The policy's clauses about dependency
   direction, shared state and public-interface breakage (§7.4's dimensions) had nothing
   to bite on here.
9. **The measurer's blindness failed, by the design's own fault.** Both lane reports
   disclose their method in their own §8 (they were asked to), so the measurer could
   tell the arms apart — it says so itself (§5.1, M9). The measurements stay independent
   (every number comes from a command fixed before the reports were compared), but the
   round may not claim "a blind oracle". A design that wants a blind judge has to hide
   the arms from the reports, which means the reports must not name their method — and
   the prompt-confound question (G8-4) *requires* them to. The two requirements are in
   direct conflict; this round chose to measure the confound and lost the blindness.
   That is a design finding, not a lane failure.

### 5.5 What this round cannot say

- Whether the policy changes behaviour when it is **delivered** rather than directed
  (§1.2 limit 2, measured in §4.4).
- Whether the policy helps a codebase **without** the lab's own gates — the case the
  policy exists for (§5.4 gap 1).
- Whether the §7.5 parallelism branch or the §7.4 High-risk branch change anything
  (§5.4 gap 3).
- Whether a lane's health and risk judgements are **good**, only whether they are
  **present** (§5.4 gap 4).
- Anything statistical: one run per arm (§5.4 gap 7).

## 6. The records

- requirement set of record: `.agents/requirements/g8-code-health-effectiveness.md`
- this report: `.agents/reports/g8-code-health-effectiveness.md`
- the board: task-38 (lane P), task-39 (lane Q), task-40 (the measurer), task-41 (this
  round, the ledger row and this report)
- the ledger: `.agents/ledger.md` — row "global-design r12 (G8)"
- nothing committed; the round's artefacts are untracked files in the plugin repository.
