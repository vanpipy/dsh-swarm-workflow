# The verification story of `dsh-swarm-workflow`

*Lane: Tester-analyst (read-only). Report written 2026-12-06. Everything below is cited; every command output quoted is the real output of a command run in this lane.*

## Summary

The bundle is verified by **three independent mechanisms**, and the weakest link of the three is named in the source itself. (1) A **unit-suite runner** (`test/run.mjs`) starts **ten** `*.test.mjs` suites, each in **its own process**, and adds an **eleventh step**: the policy drift guard's `--self` mode. The runner counts each suite's own `SUITE CHECKS:` line, fails the run if any suite exits non-zero, and ends with a single line that names the number of suites and the number of checks (`ALL SUITES PASSED (11 suites, 749 checks)`) — or, when an arm could not run, with a line that says so instead of claiming a pass. (2) A **drift guard** (`tools/check-policy-sync.ps1`, wrapped by `tools/check-policy.mjs`) compares the three shipped policy files **section by section** against a canonical repository, using `docs/host-adaptation.json` as the record of every adaptation, and refuses to compare anything it cannot compare: its outcomes are PASS / FAIL / **GAP** / SKIP / **BLOCK**, and a BLOCK is counted as *not* passed. (3) A **validation record** (`docs/validation/`) that keeps the three labs' requirements, decisions, lane reports and acceptance reports — each of which ends with a section naming what was **not** verified on this host. The limits are explicit, not implied: none of the three acceptance reports lacks a limit section, and two of them state limits that invalidate the strong reading of their own verdict.

**The bundle's own README is part of the checked surface**: `test/method.test.mjs` carries `inventory:` checks that assert the README's claims (the suite count, the test-bed count, the drift guard's description, the craft count) rather than a copy of its wording, so a drift between the README and the code breaks the build.

---

## R7a — The suite topology

### The runner (`test/run.mjs`)

| What | Evidence |
|---|---|
| The suite list: **ten** files | `test/run.mjs:33-44` |
| Each suite runs in **its own process** | `test/run.mjs:56-58` — `spawnSync(process.execPath, [join(here, suite)], { stdio: ['inherit','pipe','inherit'] })` |
| Each suite reports its own count | `test/run.mjs:47` (`CHECKS_PREFIX = 'SUITE CHECKS:'`), `:49` (`ARM_PREFIX = 'SUITE ARM:'`), `:62-64` |
| An arm that was skipped is collected, not passed | `test/run.mjs:65-68` — an arm whose value contains `= SKIPPED` goes into `skippedArms` |
| A suite that exits non-zero fails the run | `test/run.mjs:75-78` — `failed += 1`, prints `SUITE FAILED: <suite> (exit N)` |
| The **eleventh** step is the policy self-check | `test/run.mjs:81-91` — `spawnSync(process.execPath, [join(here,'..','tools','check-policy.mjs'), '--self'], { stdio: 'inherit' })`; a non-zero exit fails the run |
| The count of "suites" | `test/run.mjs:97` — `const total = suites.length + 1` → **11** |
| The three possible final lines | `test/run.mjs:98-105` — `N of 11 SUITE(S) FAILED (… checks)` / `ARM SKIPPED, NOT VERIFIED - … - SUITES PASSED (11 suites, … checks)` / `ALL SUITES PASSED (11 suites, … checks)` |
| The exit code | `test/run.mjs:106` — `process.exit(failed === 0 ? 0 : 1)` |

### The suite table

`needs a real host?` — **no**: the suite uses only files in the bundle and the local model in `test/lib/cordis-model.mjs`. **host**: it also reads the host's packed asar (`D:\software\dsh\resources\app.asar`) when this machine has one. **local model**: it uses the portable stand-in only.

| Suite file | What it covers | Host dependency | The check that would fail if the behaviour broke |
|---|---|---|---|
| `test/render-prompt.test.mjs` | The two composed views (coordinator: note blocks + whole policy + whole brief; worker: worker blocks + policy up to §12 + skill §§8,12,13), the live-capability block, capability gating on a full and a minimal host, the craft token wiring, CRLF tolerance, idempotence | **local model** (`test/render-prompt.test.mjs:25`) | `worker: the policy in the view has every section the note gives a worker` fails if the worker view loses a section; `craft: the coordinator view carries no raw {{swarm:shared}} token` fails if a token reaches a prompt (observed green: `SUITE CHECKS: 161`) |
| `test/method.test.mjs` | The craft layer's structure (nine files, the three checks, the twelve shared pieces, the nineteen numbered sections per language file), host-neutrality of every craft file, the craft inventory, and the README's own claims | **no** | `craft: the neutrality check looks for every surface the policy suites look for` fails if a craft file names a Jcode surface; `inventory: the README states the number of suites the runner runs` fails if the README's number drifts (`SUITE CHECKS: 179`) |
| `test/swarm-tools.test.mjs` | The three primitives' shapes, registration only when the host has the service, the lossless-JSON rule (an `undefined` property is dropped by `JSON.stringify`, so the host rejects the whole result) | **no** (stub services) | The lossless-JSON check fails if `swarm_task` returns a result the host would reject (`SUITE CHECKS: 79`) |
| `test/gating.test.mjs` | The gating fragments and the host note's scope blocks, the cold-boot registration scenarios (A–N), the same scenarios against the **real** host runtime **and** against the local model | **host + local model** (`test/gating.test.mjs:17-18`) | `G a late tool registry still registers every primitive` fails if the bundle samples the registry once instead of reading it strictly (observed: `SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)`; `SUITE CHECKS: 121`) |
| `test/verbatim.test.mjs` | The verbatim guarantee: no plugin marker or gating fragment and no host prose in the three shipped files; `runtime-note.md` is the host note and the only marked file; the shipped anchors survive; the briefing keeps the eleven brief-contract labels in order | **no** | `the host note is the only shipped file that carries markers (found: runtime-note.md)` fails if a second shipped file carries a marker; the brief-contract check reads the bold labels, so a dropped field is a missing label (`SUITE CHECKS: 46`) |
| `test/skill-stamp.test.mjs` | The re-registration stamp: it must cover the runtime note, the skill file and the nine craft files; the bundle is exercised as a **copy** in a sandbox | **local model** (`test/skill-stamp.test.mjs:23`) | `a change to a craft file alone re-registers the skills` fails if the stamp watches only the note; the last checks fail if the sandbox edit reached the shipped file (`SUITE CHECKS: 108`) |
| `test/encoding.test.mjs` | The bundle's own text files: valid UTF-8, no U+FFFD, no BOM, no em-dash mojibake (U+9225) outside `docs/validation/` | **no** | `no scanned file carries the replacement character U+FFFD outside docs/validation/` fails on one damaged byte in any of the 150 scanned files (`SUITE CHECKS: 5`; `the scan reaches every text file of the bundle (150 files)`) |
| `test/capability-probe.test.mjs` | The live-capability block against a **fake** registry: every surface the note names is probed and reported present or absent; the bundle's own three primitives are never advertised as host surfaces | **no** | `the bundle's own tools are not host surfaces` fails if a bundle primitive appears in the host table; `the group table probes every surface the note names` fails if the note names a surface the block never probes (`SUITE CHECKS: 22`) |
| `test/client-registration.test.mjs` | The client half against a fake host (fake module loader, fake React, fake ctx): the board registers as a tool view keyed by the wire tool name `swarm_task`, the dock entry carries a label, the board card renders from owner props alone | **no** | `the board card renders from the owner props alone (no injected face needed)` fails if the card depends on an injected prop (`SUITE CHECKS: 10`) |
| `test/host-surface.test.mjs` | The note's tool inventory against the **host's own source** (the packed asar), read from the container rather than a hand-written list; every tool the note does not name must be in the exception list with a reason, and vice versa | **host** (`test/host-surface.test.mjs:19` — `readAsarHeader` from `lib/asar.mjs`) | `every model-facing tool the host ships is named in the note or listed with a reason` fails when the host ships a new tool; the suite header (:13-14) says the asar-dependent checks are SKIPPED and printed when it is missing (`SUITE ARM: host asar = ran (…)`; `SUITE CHECKS: 18`) |
| **step 11** — `tools/check-policy.mjs --self` | The drift guard's bundle half: the record against the bundle's own text | **no** (no canonical repository needed) | See R7b; a drift or an out-of-date hash fails the guard, which fails the runner (`SUITE CHECKS:` is not printed by this step — it prints its own counters) |

### The two host models

* `test/lib/cordis-model.mjs` — "A small model of the host's service semantics. This is NOT cordis." It models four rules: a service is readable by a fiber that declared it in `inject`; a service whose provider is not active reads as `undefined`; `ctx.inject([...], cb)` starts the callback when every named service resolves and starts it later if a service arrives later; `ctx.effect(fn)` runs now and returns a disposer (`:14-16`, `:19`). It is the portable net: "When the real runtime can be found (see host-cordis.mjs) the same scenarios run against it; this model is the portable net underneath." (`:16`)
* `test/lib/host-cordis.mjs` — finds the host's packed `resources/app.asar` (`$DSH_INSTALL_ROOT`, `$DSH_HOME\dsh`, `D:/software/dsh`, `C:/Program Files/DeepSeek Harness`, `C:/Program Files/dsh`; `:31-43`, `:49-56`), reads its header, extracts `cordis` and `cosmokit` into the **OS temporary directory**, and imports the runtime from there; the copy is removed when the process ends (`:10-11`, `:20-22`).

### Observed run (the project's own check)

`node test/run.mjs` — real output, exit code **0**:

```
  render-prompt.test.mjs   161 checks
  method.test.mjs          179 checks
  swarm-tools.test.mjs     79 checks
  gating.test.mjs          121 checks
  verbatim.test.mjs        46 checks
  skill-stamp.test.mjs     108 checks
  encoding.test.mjs        5 checks
  capability-probe.test.mjs 22 checks
  client-registration.test.mjs 10 checks
  host-surface.test.mjs    18 checks
  10 test suites, 749 checks executed (the policy self-check is step 11 of 11 and prints its own counters)

ALL SUITES PASSED (11 suites, 749 checks)
```

The wall-clock cost was well under two minutes; the run was not stopped. **On this machine both host arms ran** (`host runtime = ran (D:\software\dsh\resources\app.asar)`, `host asar = ran (…)`), so the `ARM SKIPPED, NOT VERIFIED` branch of `test/run.mjs:100-102` was **not** exercised here — it was read, not observed.

---

## R7b — The drift guard

### What it is

`tools/check-policy-sync.ps1` is the guard; `tools/check-policy.mjs` is a thin wrapper: "The guard itself is `tools/check-policy-sync.ps1` … The wrapper adds nothing to the comparison: it starts the guard, lets its output through, and passes its exit code on." (`tools/check-policy.mjs:9-14`).

### What it compares

* **The three shipped policy files**, section by section, against the canonical repository: `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md` (`tools/check-policy-sync.ps1:582-598`). "A section nobody adapted must be byte-identical to the canonical; an adapted section must be listed in the record with both hashes, a reason and the surfaces; a section the record lists must still carry the recorded hash; a heading the record cannot map (a rename with no `canonicalHeading`) is a structural difference and is refused." (`:13-19`)
* **The nine craft files**, through the documented port transform, reported separately from the policy files (`:588-598`, `:1069-1072`, `:1088-1174`; the transform tables are literals in the script at `:339-483`).
* Sections are cut by heading, fenced-code headings ignored (`:205-225`); a section's hash is the sha256 of its text with CRLF normalised and trailing whitespace trimmed (`:230-235`).

### How the record drives it

`docs/host-adaptation.json` (`:626-637`) holds, per adapted section, the bundle hash, the canonical hash, the reason and the host surfaces. It also pins `canonicalCommit`; the canonical side is read with `git show <commit>:<path>`, never from a working tree (`:26-38`), and the canonical's working tree is a **separate** state: a tracked movement away from the pin is its own failure, never a silent pass (`:698-715`, `:726-769`).

### The outcome kinds — why the guard cannot pass by doing less

`tools/check-policy-sync.ps1:40-48`: **PASS / FAIL / GAP** (a comparison could not be made and the fault is not the bundle's own file) / **SKIP** / **BLOCK** (needed but could not be made — "counted under `skipped`, never under `passed`, and makes the run not clean"). The final gate is `if ($script:fail -gt 0 -or $script:gap -gt 0 -or $script:blocked -gt 0) { "RESULT: NOT CLEAN …"; exit 1 }` (`:1200-1203`).

### The exit codes

| Code | Meaning | Source | Observed here |
|---|---|---|---|
| **0** | every comparison that was made agreed | `tools/check-policy-sync.ps1:1204-1209`; wrapper `tools/check-policy.mjs:22-25` | `node tools/check-policy.mjs --self` → **exit 0**, `RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design` |
| **1** | at least one drift, failure, gap, or a comparison that could not be made | `tools/check-policy-sync.ps1:1200-1203`; wrapper `:22-25` | canonical absent → **exit 1**, `RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)` |
| **2** | the guard could not run: the bundle tree is not there (`:107-111`); or the wrapper could not start any PowerShell (`tools/check-policy.mjs:80-94`); or an argument it does not know, including `--self` together with `--canonical` (`:43-47`, `:73-75`) | | unknown argument → **exit 2**, stderr: `the policy guard: unknown argument '--bogus'` + the usage block |

### What happens when the canonical repository is absent

**Exit 1, not 2** — and the run says why, in the words it uses for a comparison it could not make:

```
  BLOCK the canonical half of the check  the canonical repository is not there:
  D:\project\__no-such-canonical-repo__ (nothing was compared with the canonical)
  BLOCK swarm-craft-shared  no canonical revision to compare against …
  … (nine craft files)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 10 skipped (10 blocking)
RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)
```

(observed; `tools/check-policy-sync.ps1:693-696`, `:1069-1072`, `:1088-1174`)

### The modes

`Check` (default, full), `Self` (bundle half only, no canonical), `Refresh` (rewrite the record, keeping existing reasons), `Emit` (print the derived surfaces column) — `tools/check-policy-sync.ps1:50-62`; the wrapper exposes `--self` and `--canonical` (`tools/check-policy.mjs:3-7`, `:55-64`). `Refresh` and `Emit` were **not** exercised in this lane.

### The guard's own limits (what a green result does *not* say)

1. **`--self` compares 24 sections, not the files.** Observed: `SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped` and `passed: 27 failed: 0 not comparable: 0 skipped: 2`. The three policy files hold 50 + 1 + 80 = **131** sections (`PASS prompt-overlay.md (50 sections, 10 adapted, 0 in sync)`, `PASS swarm-prompt.md (1 sections, …)`, `PASS swarm-engineering skill (80 sections, …)`), so **107 of them are compared with nothing at all** in Self mode. A green self-check is **not** evidence that the bundle matches the canonical.
2. **Self mode skips the two comparisons that catch an unrecorded adaptation** — the canonical half (`:684-688`) and the nine craft files (`:1069-1072`). Both are SKIPped, and a SKIP is not a failure.
3. **`0 in sync` is a counting artifact in Self mode**: without a canonical, no section can be shown identical to one.
4. The **canonical's working tree** is only examined in Check mode; a canonical that moved is invisible to `--self`.
5. The **craft comparison normalises whitespace**: "craft bodies are compared with runs of whitespace collapsed … Every word is checked; a re-wrap on its own is not." (observed output) — a craft file could therefore differ from the canonical in its whitespace and still pass.

---

## R7c — The validation record and its limits

`docs/validation/README.md:3` — "Three test beds were run against this bundle." The beds themselves are **not** in this repository: "They were local working repositories, each with its own history, and they have been removed" (`:8-13`). What remains is the record: `:15-16` "What is here is the part worth keeping: what was asked, what was decided, what each lane actually did, and **what could not be shown**." And the reading rule (`:118-129`): "Each acceptance report names, per requirement, the file and the line the evidence comes from, and ends with a section listing what was **not** verified on this host — the toolchains that do not exist, the suites that were not re-run, and the checks that cannot fail. Read that section before quoting a verdict."

**All three labs carry an explicit limit section** — swarm-lab §9, craft-lab §8, mixed-lab §8. **There is no lab whose acceptance report lacks one**, so there is no finding of that class.

### swarm-lab — `docs/validation/swarm-lab/acceptance.md`

*What it tested:* ten rounds over a small Python package, with a one-pass control arm and a live probe that applies the installed bundle to the real host runtime (`docs/validation/README.md:20-38`).
*What it concluded:* "**R1–R10 all `met`. The four goals are demonstrated by execution, with two recorded boundaries and one live defect in the plugin found by the phase and fixed, re-tested and committed.**" (`acceptance.md:21-23`). The live probe is what caught the double registration; the reviewer's two material findings "were both checks that could not fail" (`docs/validation/README.md:40-43`). The defect: `swarm_task` returned `value is not lossless JSON` for an unowned task; fixed in `c99d993`; "Sixteen new checks (suite 63 → 79) — and they discriminate: the same test file against a reverted copy fails 12 of the 79." (`acceptance.md`, §7).
*Explicit limits (§9, verbatim): "**`swarm_worktree`** was never exercised against a real `worktrees` service: this host has none … The new 'no path' guard is covered by the stub test only." · "**`subagent_fork`** was deliberately not exercised; the reason is recorded in §4." · "**The Reviewer lane's own scope**: it did not check packaging or installation …, a Python version matrix, encoding robustness on a non-UTF-8 console, the historical R2/R2b builds, the plugin tree, or security." · "**The remediation round was not independently reviewed.**" · Commit `4ce9aa8`'s subject carries a UTF-8 BOM. · "`tools/quality_compare.py` has no `test_cases` row in its printed table". · "**The comparison in §5 uses the lab's own instrument.**" · "**The plugin was not pushed.**"

### craft-lab — `docs/validation/craft-lab/acceptance.md`

*What it tested:* one specification, two arms (craft arm vs control arm), one instrument, and a hidden case set kept outside the test bed so neither arm could read it (`docs/validation/README.md:47-66`).
*What it concluded:* "**R1 to R6 are met.**" with the boundary that matters more than the verdict: "**this comparison is between two briefs, not two environments, and it has one sample per condition.** It is indicative, not conclusive." (`acceptance.md:9-16`).
*Explicit limits (§8, verbatim): "The arms' internal quality beyond the one instrument: no type checker, no linter, no profiler, no performance measurement." · "The Reviewer lane … did not audit the accuracy of the craft arm's rule→change attributions … line by line." · "The ordering claim — that the craft arm loaded the craft files *before* writing code — is the lane's assertion and is not verifiable from the artefacts." · "The brief half of R3 is not a repository artefact; it rests on this session's dispatch and on `README.md`." · "No lane was run twice, so no within-condition variance is known." · "The specification's other gaps the Tester lane reported were not closed …" · "The instrument's own weaknesses in §5.3 mean the coverage numbers in §3 are indicative for these two arms … the instrument itself was not repaired in this round." · "The specification's 'lines' ambiguity was adjudicated by decision, not fixed in the specification text." — and §5.3 records three probes that show the instrument **cannot fail** ("an empty tree scores a clean report and exits 0; a public function no test calls is counted as tested; a `test_*` method on a non-TestCase inflates `test_cases`"), with §5.6: "The hidden case runner always exits 0 — non-blocking" ("`cases.py:189` returns 0 even at 0/16, so the exit status cannot be used as the verdict").

### mixed-lab — `docs/validation/mixed-lab/acceptance.md`

*What it tested:* one contract, five independent lanes (Python, TypeScript, Go, Java, Rust) that were never shown the expected numbers (`docs/validation/README.md:74-92`).
*What it concluded:* "**R1 to R8 are met**, with one material divergence recorded and left open on purpose … (the Go implementation accepts a record with a fourth key; it cannot be compiled or tested on this host, so the fix would be unverified)." (`acceptance.md:8-15`); the three executable languages produce the same 85 bytes byte-for-byte, "Go and Rust are judged by reading, and every verdict for them says so."
*Explicit limits (§8, verbatim): "Go and Rust were never compiled, executed or tested. A Go implementation that does not compile would still receive `read` rows in the table." · "The Go and Rust test files were read as intent only." · "The Java JUnit suite was not re-run by the R6 lane …" · "The overflow case was not exercised for any language." · "The missing-file, empty-file and non-UTF-8 cases were cited from the lane reports, not re-run by the R6 lane." · "The oracle's numbers were taken as given by the R6 lane …" · "`pom.xml` was never run under Maven — there is no Maven or Gradle on this host." · "The Python and TypeScript internals were not read line by line by the R6 lane." · "The Java implementation's five extra strictness rules are interpretations of a contract that does not fix them …" · "The date clause of the contract … cannot be met by any implementation, because the output shape has no date field. It is recorded as unmeetable rather than quietly dropped." — plus §4.1: the Go divergence "is left open deliberately: this host has no Go toolchain, so a fix could not be compiled, run or tested here, and unverified code is worse than a recorded divergence."

**Across the three labs, the pattern is the same: the requirements are marked `met`, and the limit that survives is always about *coverage of the evidence*, not about the requirement.** `docs/validation/README.md:125-129` states the rule the reports follow: "A verdict without evidence is `not demonstrated`, never `met`." (`mixed-lab/acceptance.md:30-31` repeats it: "A requirement whose check was not run is `not demonstrated`, never `met`.")

---

## R7d — README claims vs. the code

The bundle README's Tests section is `README.md:372-439`.

| README claim | The code | Verdict |
|---|---|---|
| `README.md:378-379` "The runner starts every suite in its own process and exits non-zero when one fails" | `test/run.mjs:56-58` (one `spawnSync` per suite), `:75-78`, `:106` (`exit failed === 0 ? 0 : 1`) | **Accurate** |
| `README.md:380` "its last line names how many suites ran and how many checks they made (`ALL SUITES PASSED (11 suites, N checks)`)" | `test/run.mjs:97-105`; observed literal: `ALL SUITES PASSED (11 suites, 749 checks)` | **Accurate** — exact shape |
| "11 suites" | `test/run.mjs:97` `total = suites.length + 1` = 10 test suites + the policy self-check; `README.md:398-400` says "The eleventh step is the policy self-check"; the runner's own size line reads "10 test suites, 749 checks executed (the policy self-check is step 11 of 11 and prints its own counters)" | **Accurate, with a precision note (below)** |
| The ten suite files named at `README.md:381-398` (render-prompt, swarm-tools, gating, verbatim, skill-stamp, method, encoding, capability-probe, client-registration, host-surface) | exactly the ten entries of `test/run.mjs:33-44`; all ten ran and printed their counts in this lane's run | **Accurate** |
| `README.md:407-410` "The gating suite runs the same scenarios twice: against the host's real runtime when this machine has one, and against a local model of the host's service semantics (`test/lib/cordis-model.mjs`) when it does not" | `test/gating.test.mjs:3-6, 17-18`; observed both arms: `host runtime = ran (D:\software\dsh\resources\app.asar)` and the `[local model]` arm's own PASS lines | **Accurate** |
| `README.md:420-439` the guard "compares the three shipped policy files **section by section** against the canonical, using the record in `docs/host-adaptation.json`" | `tools/check-policy-sync.ps1:13-19, 582-598, 626-637` | **Accurate** |
| `README.md:426-429` "An unrecorded difference, an out-of-date hash, an entry with no reason and a record that lists a section which no longer differs all fail; a heading that was renamed is recorded with its canonical wording in `canonicalHeading`" | `:784-965` (bundle half: missing entry / out-of-date bundle hash / no reason / surface problems; canonical half: structural difference, stale record entry, unrecorded adaptation, out-of-date canonical hash) | **Accurate** — each failure mode exists in the source |
| `README.md:436-439` "the command exits 0 when every comparison it made agreed, 1 when something drifted, failed, or a comparison could not be made at all, and 2 when the guard could not run — an argument it does not know, no PowerShell to run it with, or no bundle tree to compare" | `tools/check-policy.mjs:22-25, 43-47, 73-75, 80-94`; `tools/check-policy-sync.ps1:107-111, 1200-1209` | **Accurate — and proved by execution**: exit 0 (`--self`), exit 1 (canonical absent), exit 2 (unknown argument) |
| `README.md:412-418` "The method suite also checks the README against the bundle's own record" | observed in the run: `inventory: the README claims no unmodified shipping of the shipped text`, `inventory: the README names the adaptation record`, `inventory: the README describes the drift guard as a section-by-section comparison`, `inventory: the README names every test bed the validation record names`, `inventory: the README states the number of test beds the validation record names`, `inventory: the README states the number of suites the runner runs`, `inventory: the README calls the policy self-check the last step of the runner` | **Accurate** — and it is machine-enforced, not merely asserted |

**Findings**

* **D1 — NON-BLOCKING (precision).** `README.md:380` reproduces the final-line shape but not what the number counts. The runner's size line says "10 test suites, 749 checks executed (the policy self-check is step 11 of 11 and prints its own counters)"; the guard's own 27 comparisons are printed separately by the guard and are **not** inside the 749. A reader who takes "749 checks" as the total of all eleven steps is off by 27. The runner says it; the README does not. *Smallest fix:* add "the eleventh step prints its own counters" to `README.md:399-400`.
* **D2 — NON-BLOCKING (precision, and the one a reader is most likely to misread).** "11 suites" is 10 test suites **plus** the policy self-check. `README.md:398-400` does say "The eleventh step is the policy self-check", so the claim is accurate — but a reader who counts `test/*.test.mjs` finds 10 and will suspect the README is wrong. This cannot drift silently: `test/method.test.mjs`'s `inventory:` check "the README states the number of suites the runner runs" reads the runner and the README and compares them (observed green).
* **D3 — OBSERVATION, not a drift.** `docs/validation/README.md:11-13` names the three beds by their **former directory paths** (`D:\project\swarm-craft-lab`, `D:\project\swarm-mixed-lab`, `D:\project\swarm-lab-python`), while the sections of the same file are `craft-lab` (`:47`), `mixed-lab` (`:74`) and `swarm-lab` (`:20`) — and the bundle README calls them craft-lab / mixed-lab / swarm-lab. The method suite's check "the README names every test bed the validation record names" passed in this run, so as far as the machine check is concerned the two agree; **I did not read that check's implementation** (`test/method.test.mjs` was in scope for its headers only), so whether it matches by section name or by count is **not verified**.
* **No numeric drift found** in the cheap claims: the suite count, the eleven-step composition, the guard's three exit codes, the number of craft files ("nine"), the nineteen numbered sections per language file, and the number of test beds are all consistent with the code as observed.

---

## Not covered

* `docs/validation/**/audit-rounds/**` — the earlier audit archive. Excluded by the assignment; not opened. Every claim above that rests on it (the three labs' own provenance) is cited to the labs' acceptance reports instead.
* `index.js` and `client.js` — not read (other lanes own them). The client half is known only through `test/client-registration.test.mjs`'s observed output, not through its source.
* `test/method.test.mjs`'s check **implementations** — only its headers and its observed output. In particular, D3's open question (how the test-bed-name check matches) and the exact wording the inventory checks accept are unverified.
* The **guard's Check mode against a real canonical repository** was not run: the built-in default (`D:\project\lazible-jcode`) lies outside this lane's working directory, so I exercised only the failure path (canonical absent → exit 1). The successful full comparison — and therefore the claim "the bundle currently matches the canonical" — is **unverified**.
* The guard's **`Refresh`** and **`Emit`** modes were not exercised.
* The guard's **per-section comparison logic** (`:784-965`) and the **craft transformation tables** (`:339-483`) were read, not exercised: in the observed run the canonical half and the nine craft pairs were SKIPped or BLOCKed.
* The runner's **`ARM SKIPPED, NOT VERIFIED`** branch (`test/run.mjs:100-102`) was read but **not observed** — this machine has the host, so both arms ran.
* The **individual assertions** inside the ten suites were not audited for correctness; the lane read their headers and observed their output. A suite can be green and still assert the wrong thing — that is what the three labs' findings are about.
* The **three test beds themselves** were not visited; `docs/validation/README.md:8-13` says they have been removed, and I did not verify that claim on disk.
* The bundle README's other sections (`README.md:1-371`, `:440-461`) were not audited — only the Tests section (`README.md:372-439`) was compared with the code.
* The **historical check counts** quoted in the labs' acceptance reports (e.g. the conformance suite's "40 checks, 43 deliberate mutations") were not re-derived; they are reported here as the labs' own figures.

**Tool calls used:** 24 (13 investigation reads/searches + 4 commands + 2 target-set changes logged below). **Two target-set changes**, logged as required: (1) `README.md` (needed to cite the README side of R7d — it is not on the frozen target list); (2) `package.json` (needed to confirm the two npm scripts the README tells the reader to run — `package.json:19-20`: `"test": "node test/run.mjs"`, `"check:policy": "node tools/check-policy.mjs"`).

**Working tree:** unchanged apart from this report — `git status --porcelain` returns only `?? .agents/`. The suite's own sandbox copies and the host runtime's extraction go to the OS temporary directory (`test/lib/host-cordis.mjs:10-11`), and no stray sandbox or temp directory was left inside the bundle (checked with `git status --porcelain --ignored` filtered for `sandbox|tmp|\.tmp` — no match).

## Conclusion

The bundle's verification story is **strong on structure and honest about its edges**: the runner isolates suites in separate processes and refuses to print a pass line when an arm was skipped; the guard distinguishes PASS from FAIL from GAP from SKIP from BLOCK and counts a BLOCK as *not* passed; the README's own numeric claims are checked by the suite that reads the runner; and all three labs state their limits in their own words rather than leaving them to be inferred. The two gaps worth naming are that **the drift guard's green result in `--self` mode covers 24 of the three policy files' 131 sections and never touches the canonical**, and that **the labs' verdicts are verdicts about the evidence they collected, not about the behaviour of the bundle on a host with the toolchains this machine lacks** — the Go divergence in mixed-lab is the clearest example of a material defect left open on purpose rather than fixed and assumed good.
