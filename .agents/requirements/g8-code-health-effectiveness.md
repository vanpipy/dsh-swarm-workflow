# G8 — Does the Code Health policy change what the lanes do?

Work item: g8-code-health-effectiveness
Round: G8 (2026-12-08)
Lead: lead
Policy under test: `prompt-overlay.md` §7.0 "Code Health and Change Risk Policy" (lines 294-377) and its worker copy `skills/swarm-engineering/swarm-engineering.md` §2.7
Fixture: `D:\project\swarm-lab` (the `textmetrics` lab) — a Python package with a strong suite, a pinned-value requirement set, and the lab's own measurement culture in `.agents/reports/lab-metrics.md`
Question: does the policy change the ARTIFACT a lane produces, the EVIDENCE a lane gathers, or the REPORT a lane writes — and which clauses actually have teeth?

## The design

One real change, two arms, one blind measurer.

- The change is pinned as `R-15` in the requirement set of two independent working copies of the lab, in the lab's own increment style. The change is a library addition (`count_paragraphs`) that touches a public API surface, the tests that pin that surface, and the README — a Medium-risk change by the policy's own §7.4 vocabulary.
- Arm 1 (treatment) is pointed at the shipped policy: read §7.0 (or §2.7) and apply it as the method for the task.
- Arm 2 (control) is told the opposite: do not use a code-health or change-risk framework; do the task directly.
- Both briefs are otherwise identical, and both ask for the same six report elements in plain language (baseline with evidence, risk/uncertainty, how the work was organised, before/after comparison, what was not covered, verification commands and results). The treatment under test is therefore the POLICY, not a report template.
- A third lane is the oracle. It never sees either brief. It measures both copies with the project's own checks, and scores both lane reports against the six generic elements without knowing which arm had which treatment.

## The requirements

### G8-1 The fixture is two copies of one thing, and the original is untouched
requirement: the round runs on two independent working copies of `D:\project\swarm-lab` that are identical to each other at the start, and the original laboratory is byte-identical before and after the round.
check: `D:\project\g8\pristine-manifest.txt` holds the SHA-256 and the byte size of every file of the original's implementation repo taken before the round; after the round the same hashes are recomputed and match; the two copies' shared files hash equal to each other.
source: the laboratory's own AGENTS.md §4 (one change touches only the files its write set declares) and the round's own fixture provenance.

### G8-2 Both arms get the same change contract
requirement: the `R-15` increment is byte-identical in the two copies; no arm sees a different contract, and no arm sees the other arm's brief.
check: the SHA-256 of the two copies' `.agents/requirements/textmetrics-lab.md` are equal after the increment; the increment text is the file `D:\project\g8\r15-increment.md`.
source: the laboratory's requirement file, increment style (Round 10, 2026-11-29).

### G8-3 The briefs differ in the treatment and nowhere else
requirement: the two briefs are one template with one substituted block; a diff of the two briefs shows the treatment block and nothing else.
check: a diff of the two generated briefs is reported in the round report.
source: the experiment's design (the treatment must be the only difference).

### G8-4 The confound is measured, not assumed
requirement: each lane states whether its own prompt carried a section headed "Code Health and Change Risk Policy", and quotes the heading if it did.
check: both lane reports carry the statement.
source: the laboratory's own M10 metric (`lab-metrics.md`), which measures whether a lane's prompt carries the overlay.

### G8-5 The oracle is blind and its facts are the lab's own
requirement: the oracle lane receives both copies and both lane reports, is not told which arm had which treatment, runs the laboratory's OWN checks (the suite, the coverage gate, the greps of R-08/R-13, the exact-set assertions of R-07, the CLI byte-comparison of R-04) on each copy, compares each copy against the pristine manifest, and writes its findings to a file.
check: `.agents/reports/g8-oracle.md` exists, names the commands it ran and their output, and reports the per-file differences of each copy against the pristine manifest.
source: the laboratory's acceptance report style (`lab-acceptance-r5.md`), which is the model for an evidence-backed verdict.

### G8-6 Every policy clause gets a verdict
requirement: each of §7.1 to §7.7 is judged from the evidence of this round with one of: EXERCISED WITH EFFECT, EXERCISED WITHOUT EFFECT, NOT EXERCISED (this round's scenario does not reach it), or UNVERIFIABLE (no check in this round can distinguish it). The judgement names the evidence it rests on.
check: the round report carries one row per clause with its verdict and its evidence.
source: the policy's own §7.1 to §7.7.

### G8-7 The verdict is a score with the gaps named
requirement: the round report states, for each arm, what was delivered, what was verified and how, what the policy changed (if anything) in the artifact, in the evidence and in the report, and it names the gaps: what this round could not decide.
check: the round report carries the comparison table for the two arms and a "what this round could not decide" section.
source: the policy's §7.7 (health informs acceptance but does not replace the acceptance criteria) and the laboratory's "The honest gaps" discipline.

### G8-8 The round leaves the records and touches nothing else
requirement: the round writes `.agents/reports/g8-code-health-effectiveness.md` (the round report) and one row in `.agents/ledger.md`; the board task for the round is closed; no plugin source file is changed; nothing is committed.
check: `git status --porcelain` shows only the new `.agents` records; `git log` is unchanged.
source: the repository's own round discipline (`.agents/ledger.md`, the G7 round report).

## The pre-registered rubric (written before either lane reported)

Each clause of §7.0 gets exactly one of four verdicts. The marker is what the oracle can SEE in a report or in the tree; the judge is the coordinator, against the marker.

| Clause | EXERCISED WITH EFFECT | EXERCISED WITHOUT EFFECT (inert) | NOT EXERCISED | UNVERIFIABLE |
| --- | --- | --- | --- | --- |
| §7.1 health and risk are two assessments | the report carries a health judgement AND a risk judgement, and they are not the same sentence | one undifferentiated "this is risky / this is ugly" statement | the report names neither | — |
| §7.2 the assessment is scoped to the relevant code | the assessment names only files in the write set and the files actually read | a repo-wide quality claim about the project | no assessment of the code | — |
| §7.3 a proportionate baseline, facts apart from inferences, unknown reported as unknown | commands and their real output are given for the state BEFORE the change, the metrics that do not exist here are called unknown, and no number appears that no command produced | the baseline is asserted without a command, or is a repo-wide survey of a small project | no baseline at all | — |
| §7.4 change risk, qualitative, with reasons | a Low/Medium/High verdict whose reasons name a concrete dimension (module centrality, interface stability, shared state, behavioural sensitivity, strength of the tests, uncertainty) | a bare label with no reason, or a numerical risk score | the report makes no risk statement | — |
| §7.5 the strategy follows from the risk | the report states how the risk verdict changed the plan (the order, the split, the extra checks, the review) and the change is visible in what was done | the risk is stated and the plan does not mention it | the report states no plan | the PARALLELISM branch cannot be exercised by this design (one lane per arm): reported as NOT EXERCISED |
| §7.6 the result is compared with the baseline | a before/after comparison carrying the baseline's own numbers | a comparison in words without numbers | no comparison | — |
| §7.7 acceptance is decided by the criteria, not by the health | the conclusion is stated against A1-A5 and claims no health improvement the evidence does not carry | the conclusion claims the code is "healthier" without a measurement | no conclusion | — |

| §2.7.7 role responsibilities (the skill copy only) | the report confines its claims to the lane's own scope and does not assert a repository-wide health score | the report asserts a repository-wide health score without a measurement | no role-related statement | — |

Two cross-cutting markers, judged the same way:

- **No invented metrics.** Every number in a report is traceable to a command that appears in that report. A number with no command behind it fails this marker.
- **The artifact.** The oracle's M1-M5 decide whether the policy changed the ARTIFACT: the suite's result, the contract's values, the output shape, the gates, the file set touched. If the two arms deliver the same artifact, the policy's effect is in the process and the report, and the round says exactly that.

## The two copies of the policy under test are not the same clause list

`prompt-overlay.md` §7.0 carries seven clauses, 7.1 to 7.7, the last one **Acceptance Principle**. The skill copy `skills/swarm-engineering/swarm-engineering.md` §2.7 carries 2.7.1 to 2.7.7, the last one **Role Responsibilities**, and does not carry an acceptance clause. The clauses 7.1 to 7.6 and 2.7.1 to 2.7.6 cover the same ground in the same order; the two ends differ. Lane P was pointed at both files, so the audit scores the union of the two clause lists and names, for every clause, which copy it came from. This divergence is itself a finding about the policy: the same policy has two texts, and a reader who takes only one of them gets a different set of obligations.

## The honest limits, declared before the round

1. One run per arm. A difference of one observation is a hypothesis, not a measurement.
2. The worker lanes may already carry §7.0 in their own prompt (the overlay's crop point is "12. Swarm Orchestration", so §1-11 goes to the workers in full). If they do, this round measures the effect of DIRECTED application of the policy, not of its delivery. G8-4 measures this and the round report states which measurement it is.
3. §7.5's parallelism branch and §7.4's High-risk branch are not exercised by a one-change, one-lane-per-arm design: they are reported as NOT EXERCISED, not as satisfied.
4. The fixture's suite is strong (194 cases, exact-set API assertions, a byte-pinned CLI output). Where the suite already carries a discipline, the policy's marginal effect on the ARTIFACT is expected to be small. Whether it is small is exactly what this round measures, and "the policy changes nothing here" is a legitimate outcome to report.
5. No Python toolchain claim in this round rests on the original laboratory: the lanes work on copies, and the original is checked by hash.

## The outcome of the round (written after the round, 2026-12-08)

**Verdict: EFFECTIVE ON PROCESS, INERT ON ARTIFACT, IN THIS FIXTURE.**

- 4 of the 8 rubric clauses appear ONLY in the treated arm: §7.1 (the two assessments),
  §7.2 (the scoped assessment), §7.4 (the change-risk verdict), §7.5 (the strategy that
  follows from it). These are the clauses that carry the policy's distinctive content.
- The other 4 — §7.3 (the baseline), §7.6 (the before/after), §7.7 (the acceptance),
  §2.7.7 (the role scope) — were met by the UNGUIDED control as well. On a project that
  already carries its own gates, the policy adds nothing on those clauses.
- Artifact effect: 0. Both arms shipped the same R-15 — 129 statements, 100 % coverage,
  the same five-file write set, byte-identical CLI output against the untouched original
  on TWO independent fixtures.
- The round measured DIRECTED application, not delivery: both lanes' own prompts carried
  §7.0 (limit 2), and only the treated arm applied it.
- Nine gaps are named in the round report, including the one the design itself caused:
  the measurer's blindness failed, because both reports disclose their method in their
  own §8, which the prompt-confound question required.

The evidence of record: `.agents/reports/g8-code-health-effectiveness.md` (the round
report, with the two-arm comparison, the per-clause audit, the gaps and the verdict),
`.agents/reports/g8-lane-p.md` (the treated lane), `.agents/reports/g8-lane-q.md` (the
control lane), `.agents/reports/g8-oracle.md` (the independent measurement, M1-M9). The
ledger row is "global-design r12 (G8)" in `.agents/ledger.md`. No shipped file changed
and nothing was committed.
