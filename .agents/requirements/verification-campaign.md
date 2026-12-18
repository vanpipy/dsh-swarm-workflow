# Requirement set — post-fix verification campaign for the dsh-swarm-workflow bundle

**Work item:** `verification-campaign`
**Subject:** `D:\project\dsh-plugins\dsh-swarm-workflow` (git HEAD `7653903`, working tree carries the fix round: 20 modified files, 5 new paths `tools/`, `test/lib/asar.mjs`, `docs/host-adaptation.{md,json}`, `.agents/`)
**Canonical policy text:** `D:\project\lazible-jcode` (the user's own text, commit `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`). **Read-only for this campaign.** A campaign lane must never write in it.
**Predecessor:** `swarm-plugin-consistency-fixes` (F-01..F-29, closed). Its acceptance criteria are the thing this campaign attacks from the other side: the fixes are only real if the checks that certify them can fail, and only useful if the bundle behaves the same on a machine that is not this one.
**Authorised by:** the user (`m02095`: "后续请充分自主决策，不用提问，完成后进行审计工作，开始五轮测试工作，评估后进行调整") — decide autonomously, audit, then five rounds of testing, then evaluate and adjust.

## Shared constraints

1. **Canonical is read-only.** No lane writes in `D:\project\lazible-jcode`. Tests that need a moved or altered canonical use a **copy** under a scratch directory.
2. **The live bundle tree is not mutated by a test lane.** Every fault injection, every corrupt record, every renamed heading happens in a **throwaway copy** of the bundle (or a scratch fixture) that the lane deletes afterwards. The live tree may only be touched by the adjustment round (V-06), and only after the Lead has evaluated the findings.
3. **No commit.** The working tree is the deliverable; the Lead owns the commit.
4. **No new dependency, no network.**
5. **A check that passes whatever happens is not verification.** Every round states, for each check it exercises, the defect the check exists to catch and the observed behaviour when that defect is present. A round that only reports green proves nothing on its own.
6. **`SKIPPED` is never `PASSED`.** A check that cannot run on this machine must say so and must not be counted as evidence for the requirement it guards.
7. **Node is not on PATH** — prepend `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin` to `$env:Path` before running `node`. The shell is Windows PowerShell 5.1; `pwsh` is not on PATH and `powershell.exe` is reachable only by its absolute path `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`.
8. **Every lane writes its evidence to `.agents/reports/<name>.md`** and to nothing else in the bundle.

---

## V-01 — the audit: an independent reading of the whole fix-round diff

**requirement:** the fix round's 20 modified files and 5 new paths must be reviewed as one change, against the requirement set `swarm-plugin-consistency-fixes` (F-01..F-29) and its acceptance criteria, by a reviewer that did not write the change. The review must look for defects a lane's own report would not surface: a claim in a document that the code does not honour, a check that asserts the opposite of what it names, a requirement whose evidence is weaker than its wording, an unrelated change smuggled into the diff, a silently swallowed error path, and an adaptation the record does not carry.
**check:** a written review in `.agents/reports/audit-fix-round.md` that states, for each of F-01..F-29, whether the change is `met` / `not met` / `not demonstrated` with a file:line or a command's output as the evidence, and lists its findings grouped **Blocking / Material / Non-blocking / Out of scope** with file:line for both sides of every contradiction. The review must also state the targets it did not cover.
**source:** `.agents/requirements/swarm-plugin-consistency-fixes.md` (F-01..F-29 and the seven acceptance criteria); `git -C D:\project\dsh-plugins\dsh-swarm-workflow diff` and the untracked paths.

## V-02 — round 1: determinism (the same run must give the same answer)

**requirement:** the test suite and the drift guard must be **deterministic**: repeated runs of `node test/run.mjs` and of the guard must produce the same verdict, the same set of failing checks and the same exit code. A suite whose result depends on run order, on leftover state in the OS temp directory, on the host's `app.asar` being cached from a previous run, or on a wall-clock assumption is a flaky oracle, and every verdict this campaign collects from it is worthless.
**check:** at least three consecutive full-suite runs and at least three consecutive guard runs, each with its exit code and its per-suite / per-file result line captured, with the runs interleaved (suite, guard, suite, guard, suite, guard) so a state leak between the two surfaces shows up. The report must state, per run, the exact exit code and the exact number of suites and checks reported, and must state whether any two runs differ. A difference in any reported count is a finding, not noise.
**source:** the fix round's own acceptance criterion 2 (`node test/run.mjs` green) and criterion 4 (the guard exits 0); `test/run.mjs`; `tools/check-policy-sync.ps1`.

## V-03 — round 2: environment independence (it must not be true only on this machine)

**requirement:** the bundle's checks must not depend on where they are run from, on inherited environment state, or on the presence of the canonical repository. Specifically: (a) running the suite from a different working directory must give the same verdict as running it from the bundle root; (b) the suite must behave the same with a minimal environment (no inherited `DSH_*` variables, a fresh `TEMP`/`TMP`) as with the ambient one; (c) with the canonical repository absent, the guard must report the canonical half as **skipped**, must still check the record against the bundle's own text, and must not report a comparison it did not make as passing; (d) with a canonical that is present but at a different path, the guard must still work; (e) the wrapper `tools/check-policy.mjs` must find a shell on a machine where only Windows PowerShell exists (no `pwsh` on PATH).
**check:** each of (a)..(e) is executed and its output quoted with its exit code. For (a) and (b) the suite's reported suite count and check count must equal the baseline's. For (c) the guard's summary must count the canonical comparison under `skipped`, and must not count it under `passed`. For (e) the wrapper must reach Windows PowerShell rather than exit 2.
**source:** the fix round's F-14 (the bundle-local self-check), F-15 (the guard lives inside the bundle), F-18 (the guard is reachable from a fresh clone), and acceptance criterion 4; `tools/check-policy.mjs`; `test/lib/host-cordis.mjs`.

## V-04 — round 3: fault injection (each check must be shown to fail)

**requirement:** every check that the fix round added or strengthened must be shown to fail against the defect it exists to catch. This round is the inverse of "the suite is green": for each check class, the defect is injected into a throwaway copy of the bundle and the suite (or the guard) is run against it, and the expected failure must occur. A check that cannot fail is theatre and must be reported as a finding, not counted as coverage.
**check:** one injection per check class, each with: the defect injected, the copy it was injected into, the command, the exit code, and the name of the check that failed. The classes to cover are at least — the composed-view section-set comparison (truncate the coordinator's policy share); the worker cut (move the cut heading); the registry-throws path (a registry that throws must be reported, not swallowed); the host-arm skip semantics (no host found must print *skipped*, never *passed*); the README truth checks (restore the byte-for-byte claim); the craft neutrality check (insert a Jcode surface token); the drift guard's stale-hash detection (edit an adapted section without refreshing the record); the drift guard's surfaces rule (fabricate a surface row); the drift guard's canonical-moved detection; the guard's craft comparison (edit a craft file without a repair rule); the encoding check (restore a mojibake byte sequence). Each injection must be reverted or the copy deleted.
**source:** the fix round's shared constraint 5 and acceptance criterion 3; F-07, F-12, F-13, F-14, F-16, F-17, F-26.

## V-05 — round 4: the drift guard's own failure taxonomy (it must fail loudly, in the right way)

**requirement:** the guard must have a real, exercised failure taxonomy. For each of the following states there must be a distinct, correct outcome — never a silent pass, never a wrong verdict, never a crash: (a) the canonical repository is missing; (b) the canonical is present but its HEAD is not the revision the record pins; (c) the canonical working tree is dirty relative to the pinned revision; (d) the record file is missing; (e) the record's hash for an adapted section is stale; (f) a policy section was renamed in the bundle without a `canonicalHeading` entry; (g) a policy section was added or removed; (h) a craft file was edited without a repair rule; (i) a record row's `surfaces` list contradicts the passage it describes.
**check:** each state is produced in a scratch copy (the canonical is copied, never modified in place) and the guard is run with `-Mode Check`; the report states the exit code and the exact line the guard printed for each state. A state that is reported as a pass, or that is reported as a drift of the wrong kind, or that produces no line at all, is a finding.
**source:** F-16 (the canonical's movement is its own failing state), F-17 (the surfaces column is validated), F-20 (the comparison is against a pinned revision), F-27 (the record matches the text it records); `tools/check-policy-sync.ps1`.

## V-06 — round 5: regression after the adjustments, and the closing audit

**requirement:** every finding the campaign produces must be evaluated (fixed, accepted with a reason, or rejected with a reason), the fixes must land, and the whole matrix must then be re-run against the adjusted tree: the full suite, the guard in Check and Self mode, the encoding scan, and the fault-injection proofs for the checks that were touched. A fix that turns a red check green by weakening the check is a regression, not a fix.
**check:** the round-5 report lists each finding with its disposition, and shows the re-run results (exit codes, counts) for every surface the campaign touched. The re-run must be green on the suite and the guard, and every fault-injection proof for a touched check must still fail as expected. The closing audit — a second independent reading of the adjusted diff — must state that no fix weakened a check, with the file:line evidence for each fix.
**source:** the campaign's own V-01..V-05 reports; the fix round's acceptance criteria 1..7.

## V-07 — the bundle's own hygiene must survive the campaign

**requirement:** the campaign must leave the repository in the state it found it, apart from the accepted adjustments: no mojibake introduced by the campaign's own scripts, no scratch directory left behind, the canonical repository's working tree still clean, the bundle's `git status` showing only the fix round's own changes plus the accepted adjustments and the campaign's reports.
**check:** a byte-level scan of the bundle's text files reports zero invalid UTF-8 sequences and zero U+FFFD outside the documented historical quotes in `docs/validation/`; every scratch directory the campaign created is gone; `git -C D:\project\lazible-jcode status --porcelain` is empty; `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` lists only the expected paths.
**source:** the fix round's F-26 and F-29; acceptance criterion 6.

---

## Acceptance criteria for the campaign

1. V-01 is delivered as a written audit in which each of F-01..F-29 is `met` / `not met` / `not demonstrated` with evidence.
2. V-02..V-05 are delivered as four executed rounds, each quoting its commands, exit codes and result counts — not recollections.
3. Every check class listed in V-04 has a fault-injection proof, and every state in V-05 has an observed guard outcome.
4. Every finding from V-01..V-05 is evaluated and its disposition recorded (fixed / accepted with reason / rejected with reason).
5. After the adjustments, the suite, the guard (Check and Self) and the encoding scan are green, and every fault-injection proof for a touched check still fails as expected.
6. The canonical repository is unmodified; no scratch directory survives; no commit is made.
7. The campaign's own artefacts are the evidence: `.agents/reports/audit-fix-round.md`, `.agents/reports/round-1-determinism.md`, `.agents/reports/round-2-environment.md`, `.agents/reports/round-3-fault-injection.md`, `.agents/reports/round-4-guard-failures.md`, `.agents/reports/round-5-regression.md`, `.agents/reports/campaign-summary.md`.
