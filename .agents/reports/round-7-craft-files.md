# Round 7 — P-07: the nine craft files (as installed)

**Subject under test:** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (read-only)
**Reference (comparison only):** `D:\project\dsh-plugins\dsh-swarm-workflow` (read-only)
**Canonical (read-only):** `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`
**Scratch (the only place anything was mutated):** `%TEMP%\dsh-campaign-r7-craft\`

**Conclusion in one line:** all nine craft files the engine registers are present in the installed copy and
carry every clause the engine and the guard rely on; the five language files hold the same section count
(20 each, numbered `0`–`19`); every check I wrote was proved to fail against an injected defect — with one
exception that is a real finding: **the drift guard cannot see the loss of the "a brief names the piece"
clause in `languages/rust.md`, because its own port rule L-01 deletes the clause before comparing.**

---

## 1. Verdict

| # | Acceptance criterion (P-07, requirement file lines 218-232) | Verdict | The one command that proves it |
| --- | --- | --- | --- |
| AC-1 | All nine craft files the engine registers are present in the installed copy | **MET** | `node %TEMP%\dsh-campaign-r7-craft\assert-craft.mjs "C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow"` → `ALL ASSERTIONS PASSED  (72 passed, 0 failed)`, `ASSERT_EXIT=0`; the nine expected paths are read out of the bundle's own `index.js:77-87` `CRAFT_FILES` map by the script, not hand-written |
| AC-2 | Each file carries the clauses the engine and the guard rely on (frontmatter `name`/`description`/`whenToUse`, a body with `##` sections, and for the five language files the "A brief names the piece:" clause and the `../shared.md` cross-reference) | **MET** | same run (per-file PASS lines, e.g. `skills/swarm-engineering/languages/rust.md frontmatter name == swarm-craft-rust`) + failure proof: `fault.ps1 -Fault rust-clause` → `FAIL  skills/swarm-engineering/languages/rust.md carries the "A brief names the piece:" clause naming the Rust craft ... -> CLAUSE MISSING`, `ASSERT_EXIT=1` |
| AC-3 | The five language files hold the same section count as each other | **MET** | same run → `PASS  the five language files hold the same section count as each other (requirement: parity) -> counts = python:20, java:20, go:20, typescript:20, rust:20`; failure proof: `fault.ps1 -Fault go-section` → `FAIL  ... counts = python:20, java:20, go:19, typescript:20, rust:20`, `ASSERT_EXIT=1` |
| AC-4 | Fault class (a) — a language file missing the "a brief names the piece" clause — is caught **by the per-file clause assertion** | **MET** (all five files) | `fault.ps1 -Fault python-clause` / `-Fault java-clause` / `-Fault go-clause` / `-Fault ts-clause` / `-Fault rust-clause` → each prints `CLAUSE MISSING`, `ASSERT_EXIT=1` |
| AC-5 | The same fault class is caught **by the guard's craft comparison** | **MET for python, java, go, typescript — NOT MET for rust.md** | `fault.ps1 -Fault python-clause` → `FAIL  swarm-craft-python  (python.md vs SKILL.md)  body differs after the D-C3 rewrite table`, `GUARD_EXIT=1`; `fault.ps1 -Fault rust-clause` → `PASS  swarm-craft-rust  (rust.md vs SKILL.md)`, `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted`, `RESULT: CLEAN`, `GUARD_EXIT=0` |
| AC-6 | Fault class (b) — a language file with a different section count — is caught | **MET** | `fault.ps1 -Fault go-section` → assertion `ASSERT_EXIT=1` (two FAIL lines) and guard `FAIL  swarm-craft-go  (go.md vs SKILL.md)  body differs after the D-C3 rewrite table`, `GUARD_EXIT=1` |
| AC-7 | The shipped copy is green on all nine files | **MET** | final green run (§2.1): assertion `ALL ASSERTIONS PASSED  (72 passed, 0 failed)` exit 0; guard `--canonical` → nine `PASS  swarm-craft-*` lines, `RESULT: CLEAN - every comparison was made and every one of them agreed`, exit 0 |
| AC-8 | The guard run the brief names (`node tools/check-policy.mjs --self` from the installed copy) | **MET, with the caveat in F3** | `node tools\check-policy.mjs --self` → `SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one`, `passed: 27   failed: 0   not comparable: 0   skipped: 2`, `RESULT: CLEAN`, exit 0 — the craft files are **not compared at all** in this mode; the craft comparison needs `--canonical` |

Nothing in this round is UNVERIFIED. Every check listed above has a failure proof in §3 except the two
shipped-copy green runs, which are the baseline against which the failure proofs are read (§2.1).

---

## 2. Commands

All commands are Windows PowerShell 5.1 (the `pwsh` tool). `node` is not on PATH; the interpreter is
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`.
`git` is `C:\Program Files\Git\cmd\git.exe`. No `npm`, no network, no git write.

### 2.1 Baseline — the shipped installed copy is green

```
> $node = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
> $inst = 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
> & $node 'C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r7-craft\assert-craft.mjs' $inst
# bundle root: C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow
# CRAFT_FILES entries read from index.js: 9
PASS  skills/swarm-engineering/shared.md is present (the engine registers it from index.js CRAFT_FILES)
PASS  skills/swarm-engineering/shared.md has YAML frontmatter (engine parseSkillFile reads it)
PASS  skills/swarm-engineering/shared.md frontmatter name == swarm-craft-shared (...) -> name=swarm-craft-shared
PASS  skills/swarm-engineering/shared.md frontmatter description is non-empty (...) -> 153 chars
PASS  skills/swarm-engineering/shared.md frontmatter whenToUse is non-empty (...) -> 74 chars
PASS  skills/swarm-engineering/shared.md body carries at least one '## ' section (...) -> 5 '##' headings
... (the same six lines for developer.md / tester.md / reviewer.md, seven lines for each language file) ...
PASS  skills/swarm-engineering/languages/python.md carries the "A brief names the piece:" clause naming the Python craft (guard L-01/L-02/L-03 port; requirement fault class a)
PASS  skills/swarm-engineering/languages/python.md carries the ../shared.md cross-reference (guard p01 path rule)
PASS  the five language files hold the same section count as each other (requirement: parity) -> counts = python:20, java:20, go:20, typescript:20, rust:20
PASS  skills/swarm-engineering/languages/python.md sections are numbered 0..19 with no gap and no duplicate -> numbered: 0,1,...,19
... (same for java.md, go.md, typescript.md, rust.md) ...
PASS  every {{swarm:<key>}} token in runtime-note.md resolves through CRAFT_FILES (engine resolveNote) -> tokens=shared,developer,tester,reviewer,python,java,go,typescript,rust unresolved=none
PASS  every CRAFT_FILES key appears as a {{swarm:<key>}} token in runtime-note.md -> missing=none

ALL ASSERTIONS PASSED  (72 passed, 0 failed)  root=C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow
ASSERT_EXIT=0
```

```
> Push-Location $inst; & $node 'tools\check-policy.mjs' --self
POLICY DRIFT CHECK: mode Self | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical (none needed in this mode) | record ...\docs\host-adaptation.json
  SKIP  the canonical half of the check  Self mode compares the record against the bundle's own text; no canonical repository is used
  SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
SELF_EXIT=0
```

```
> Push-Location $inst; & $node 'tools\check-policy.mjs' --canonical 'D:\project\lazible-jcode'
POLICY DRIFT CHECK: mode Check | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record ...\docs\host-adaptation.json
  PASS  swarm-craft-shared  (shared.md vs SKILL.md)
  PASS  swarm-craft-developer  (developer.md vs SKILL.md)
  PASS  swarm-craft-tester  (tester.md vs SKILL.md)
  PASS  swarm-craft-reviewer  (reviewer.md vs SKILL.md)
  PASS  swarm-craft-python  (python.md vs SKILL.md)
  PASS  swarm-craft-java  (java.md vs SKILL.md)
  PASS  swarm-craft-go  (go.md vs SKILL.md)
  PASS  swarm-craft-typescript  (typescript.md vs SKILL.md)
  PASS  swarm-craft-rust  (rust.md vs SKILL.md)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
CHECK_EXIT=0
```

### 2.2 The harness (scratch only)

* `assert-craft.mjs` — the lane's own check. It **derives** the nine expected files from the bundle's own
  `index.js` `CRAFT_FILES` map (brace-matched literal parse, `index.js:77-87`), so it cannot drift from the
  engine's own list. Per file it asserts: present · frontmatter present · frontmatter `name` ==
  `swarm-craft-<base>` · description non-empty · `whenToUse` non-empty · body has ≥1 `##` heading; for the
  five language files additionally the clause
  `A\s+brief\s+names\s+the\s+piece:\s*"read\s+§6\s+of\s+the\s+<Lang>\s+craft` and the `` `../shared.md` ``
  cross-reference; then the five language files' `##` counts are equal and numbered `0..19` with no gap and no
  duplicate; then every `{{swarm:<key>}}` token in `runtime-note.md` resolves through `CRAFT_FILES` and every
  `CRAFT_FILES` key appears as a token. Exit 0 all-pass / 1 any-fail / 2 `CRAFT_FILES` unreadable.
* `fault.ps1 -Fault <name>` — restores the target from the installed copy, injects one defect into the
  `%TEMP%` copy, runs the assertion script, runs
  `node tools\check-policy.mjs --canonical 'D:\project\lazible-jcode'` from the `%TEMP%` copy, prints
  `ASSERT_EXIT` and `GUARD_EXIT`, then reverts.
* `%TEMP%\dsh-campaign-r7-craft\installed\` — a copy of the installed tree (165 files), the only tree that
  was ever mutated.

### 2.3 Immutability of the three trees (AC-3 of the campaign)

```
> # per-file SHA-256 listing of the installed tree, before and after every injection
> Compare-Object (Get-Content installed-tree-hash-before.txt) (Tree-List $inst)
INSTALLED files now: 165; listing SHA256: 05FD5523C943097439A68F176604C9A748DCD59263FE85483FAA04C2623CF76E
DIFF vs BEFORE (installed tree): 0 differing lines
DIFF vs BEFORE (%TEMP% copy): 0 differing lines

> & git -C 'D:\project\lazible-jcode' rev-parse HEAD
f301fe05eecf69b41913efe00b6f3a33b1c2af1b
canonical porcelain lines: 0

> & git -C 'D:\project\dsh-plugins\dsh-swarm-workflow' status --porcelain
?? .agents/
```

The reference tree shows only the pre-existing untracked `.agents/` directory (this report is written inside
it); no tracked file of the reference tree was touched.

### 2.4 Installed craft files vs the reference tree (line-ending normalised)

```
skills\swarm-engineering\shared.md                identical=True  installed=84C092ED9326  reference=84C092ED9326
skills\swarm-engineering\developer.md             identical=True  installed=B2021932CFEF  reference=B2021932CFEF
skills\swarm-engineering\tester.md                identical=True  installed=99794E6C3E7B  reference=99794E6C3E7B
skills\swarm-engineering\reviewer.md              identical=True  installed=F199133AFC4D  reference=F199133AFC4D
skills\swarm-engineering\languages\python.md      identical=True  installed=F608580F6DA2  reference=F608580F6DA2
skills\swarm-engineering\languages\java.md        identical=True  installed=766EAB190A58  reference=766EAB190A58
skills\swarm-engineering\languages\go.md          identical=True  installed=7A05F72CA4EE  reference=7A05F72CA4EE
skills\swarm-engineering\languages\typescript.md  identical=True  installed=72476F7B010B  reference=72476F7B010B
skills\swarm-engineering\languages\rust.md        identical=True  installed=8B041CF27230  reference=8B041CF27230
```

### 2.5 The canonical side the guard compares against

```
> & git -C 'D:\project\lazible-jcode' show 'f301fe05eecf69b41913efe00b6f3a33b1c2af1b:config/skills/swarm-craft-rust/SKILL.md'
--- 
name: swarm-craft-rust
description: The Rust pieces - the idioms, the version floors and the traps, one section per topic. Read in any lane that changes Rust code, before it changes it.
---
# The Rust pieces
## 0. How to use this Skill
The `swarm-engineering` skill owns the **process** — what a lane does, what it
reports — and the `swarm-craft-shared` Skill owns the **shared pieces** that hold in every
language. This Skill owns the **idioms**: the Rust rules that are not generic,
the version floors they carry, and the traps this language has shipped. Read
the piece that matches what you are changing, before you change it. Everything
here is checkable: a rule you cannot check is advice, not guidance.
```

The canonical `rust` skill has **no** "a brief names the piece" clause and **no** `read §6 of the Rust
craft` example; the canonical `python` / `java` / `go` skills do carry the clause, and the canonical
`typescript` skill carries the quoted example but not the `A brief names the piece:` lead-in.

---

## 3. Failure proofs

Every check was proved to fail by injecting the defect into the `%TEMP%` copy of the installed tree, then
reverted. "Assertion" = `assert-craft.mjs` (exit code). "Guard" =
`node tools\check-policy.mjs --canonical 'D:\project\lazible-jcode'` run from the `%TEMP%` copy.

| # | Injected defect | Where it was injected | Assertion | Guard | Shipped suite |
| --- | --- | --- | --- | --- | --- |
| FP-1 | the whole `A brief names the piece: "read §6 of the Python craft before you touch the error handling".` clause removed (9638 → 9545 B) | `%TEMP%\...\installed\skills\swarm-engineering\languages\python.md` | **FAIL** `CLAUSE MISSING`, exit **1** | **FAIL** `swarm-craft-python  (python.md vs SKILL.md)  body differs after the D-C3 rewrite table`, `1 drifted`, exit **1** | not run |
| FP-2 | same clause removed from `java.md` (10107 → 10016 B) | `...\languages\java.md` | **FAIL** `CLAUSE MISSING`, exit **1** | **FAIL** `swarm-craft-java ... body differs after the D-C3 rewrite table`, exit **1** | not run |
| FP-3 | same clause removed from `go.md` (11777 → 11688 B) | `...\languages\go.md` | **FAIL** `CLAUSE MISSING`, exit **1** | **FAIL** `swarm-craft-go ... body differs after the D-C3 rewrite table`, exit **1** | not run |
| FP-4 | same clause removed from `typescript.md` (10780 → 10683 B) | `...\languages\typescript.md` | **FAIL** `CLAUSE MISSING`, exit **1** | **FAIL** `swarm-craft-typescript ... body differs after the D-C3 rewrite table`, exit **1** | not run |
| FP-5 | only the lead-in `A brief names the piece:` removed, the quoted example kept (typescript.md 10780 → 10755 B) | `...\languages\typescript.md` | **FAIL** `CLAUSE MISSING`, exit **1** | **FAIL** `swarm-craft-typescript ... body differs after the D-C3 rewrite table`, exit **1** | not run |
| FP-6 | **same clause removed from `rust.md`** (11269 → 11178 B) | `...\languages\rust.md` | **FAIL** `CLAUSE MISSING`, exit **1** | **PASS `swarm-craft-rust`** — `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped`, `passed: 37   failed: 0`, `RESULT: CLEAN`, exit **0** | **FAIL** (see below) |
| FP-7 | section `## 19. The common traps` and everything after it deleted (`go.md` 11777 → 10768 B) | `...\languages\go.md` | **FAIL** ×2: `the five language files hold the same section count as each other (requirement: parity) -> counts = python:20, java:20, go:19, typescript:20, rust:20` and `skills/swarm-engineering/languages/go.md sections are numbered 0..19 with no gap and no duplicate -> numbered: 0,1,...,18`; `ASSERTION FAILURES: 2  (70 passed, 2 failed)`, exit **1** | **FAIL** `swarm-craft-go ... body differs after the D-C3 rewrite table`, `1 drifted`, exit **1** | not run |
| FP-8 | the whole file deleted | `%TEMP%\...\installed\skills\swarm-engineering\shared.md` | **FAIL** `skills/swarm-engineering/shared.md is present (the engine registers it from index.js CRAFT_FILES) -> FILE MISSING`; `ASSERTION FAILURES: 1  (66 passed, 1 failed)`, exit **1** | **FAIL** `swarm-craft-shared  missing in bundle: C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r7-craft\installed\skills\swarm-engineering\shared.md`, `1 drifted`, exit **1** | not run |
| FP-9 | **control probe** — one word changed in `rust.md` §0 (`the Rust rules that are not generic` → `are not mostly generic`, 11269 → 11276 B) | `...\languages\rust.md` | **PASS** (72/72, exit 0) — my check asserts the clause's *presence*, not the wording of §0 | **FAIL** `swarm-craft-rust ... body differs after the D-C3 rewrite table`, exit **1** | not run |
| FP-10 | **shipped-suite cross-check** — the rust clause removed, then the shipped `test\method.test.mjs` run on the `%TEMP%` copy | `...\languages\rust.md` | (the assertion script: FAIL, exit 1, as in FP-6) | (the guard: PASS, exit 0, as in FP-6) | **FAIL** `craft: every language file's section 0 names the piece, the example and the closing sentence -> rust.md section 0 does not carry the "A brief names the piece" clause`; `SUITE CHECKS: 175`; `1 CHECK(S) FAILED`; `METHOD_EXIT=1` |

FP-9 is the control that pins the finding down: the guard's rust comparison is **not** vacuous — it detects a
changed word in `rust.md` §0. It is blind to exactly one thing, the clause, because the port rule L-01
deletes that clause from the bundle text before comparing (§4, F1).

FP-10 is the control that keeps F1 at *Material* and not *Blocking*: the defect the guard cannot see **is**
caught by the plugin's own shipped suite.

Verbatim excerpt, FP-6 (the finding):

```
=== FAULT: rust-clause  target: skills\swarm-engineering\languages\rust.md ===
INJECT: removed the 'A brief names the piece: ...' clause (regex matches: 1); bytes 11269 -> 11178
--- ASSERTION (expect failure) ---
FAIL  skills/swarm-engineering/languages/rust.md carries the "A brief names the piece:" clause naming the Rust 
craft (guard L-01/L-02/L-03 port; requirement fault class a) -> CLAUSE MISSING
ASSERTION FAILURES: 1  (71 passed, 1 failed)  root=C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r7-craft\installed
ASSERT_EXIT=1
--- GUARD (expect drift) ---
  PASS  swarm-craft-shared  (shared.md vs SKILL.md)
  ...
  PASS  swarm-craft-rust  (rust.md vs SKILL.md)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b ..., HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
GUARD_EXIT=0
REVERT: restored skills\swarm-engineering\languages\rust.md from the installed copy
```

---

## 4. Findings

### F1 — **Material** — the drift guard cannot detect the loss of the "a brief names the piece" clause in `languages/rust.md`

* **Where:** `tools/check-policy-sync.ps1:402` (rule **L-01**) and the body comparison at
  `tools/check-policy-sync.ps1:1075-1085`; the affected text is
  `skills/swarm-engineering/languages/rust.md:16-19`.
* **Command:**
  `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r7-craft\fault.ps1 -Fault rust-clause`
  (restores `rust.md` from the installed copy, removes the clause in the `%TEMP%` copy, runs the assertion
  script and the guard, then reverts).
* **Observed output:**
  assertion → `CLAUSE MISSING`, `ASSERT_EXIT=1`;
  guard → `PASS  swarm-craft-rust  (rust.md vs SKILL.md)`, `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped`, `passed: 37   failed: 0`, `RESULT: CLEAN - every comparison was made and every one of them agreed`, `GUARD_EXIT=0`.
* **Mechanism (read from the shipped code):** L-01 is
  `rx='\s*A\s+brief\s+names\s+the\s+piece:\s*"read\s+§6\s+of\s+the\s+Rust\s+craft\s+before\s+you\s+touch\s+the\s+error\s+handling"\.'`, `to=''`
  — the port deletes the clause from the bundle's rust body before comparing it with the canonical
  (`Port-Body`, `tools/check-policy-sync.ps1:499-507`; the comparison at `:1075-1085` is an exact `-ceq` after
  whitespace normalisation, `Norm` at `:137`). The canonical's rust skill has no clause (§2.5), so **"clause
  present" and "clause absent" are the same value to the guard**: the deleted-clause body equals the
  canonical body exactly. The bundle's rust closing sentence already matches the canonical's
  (`Everything here is checkable: a rule you cannot check is advice, not guidance.`), so the clause is the
  only difference and L-01 erases it.
* **Impact:** the shipped plugin is not broken — `rust.md:16-19` does carry the clause — but the plugin's
  **drift guard cannot see this class of defect in this one file**. If the clause is later lost from
  `rust.md`, `node tools/check-policy.mjs --canonical <repo>` still reports `RESULT: CLEAN`. The plugin's own
  shipped suite does catch it (FP-10: `test\method.test.mjs:479-480`,
  `rust.md section 0 does not carry the "A brief names the piece" clause`, exit 1), which is why this is
  Material and not Blocking.
* **Possible dispositions (not applied — this lane reports, it never fixes):** give the canonical's rust
  skill the clause it lacks (the bundle's text is the stronger one), or narrow L-01 so it rewrites rather
  than deletes, or add an explicit "the rust file must carry the clause" check beside the comparison.

### F2 — **Non-blocking** — the canonical's rust craft skill is weaker than the bundle's

* **Where:** canonical `config/skills/swarm-craft-rust/SKILL.md` at the pinned commit
  `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`, lines 10-15 (read with
  `git -C D:\project\lazible-jcode show f301fe05…:config/skills/swarm-craft-rust/SKILL.md`); the bundle's
  counterpart is `skills/swarm-engineering/languages/rust.md:16-19`.
* **Observed:** the canonical rust skill carries no "a brief names the piece" clause and no `read §6 of the
  Rust craft` example, while the canonical `python`, `java` and `go` skills do carry the clause, and the
  canonical `typescript` skill carries the quoted example but not the lead-in. The installed bundle's rust
  file carries the full clause.
* **Impact:** the canonical is the weaker text here, so the bundle is ahead of its pin — that is not a
  defect of the installed plugin, but it is the root cause of F1 (the guard cannot demand what the pin does
  not contain).

### F3 — **Non-blocking** — `check-policy.mjs --self` never compares the craft files

* **Where:** `tools/check-policy-sync.ps1:995-998` (Self mode skips the craft comparison), surfaced by
  `tools/check-policy.mjs --self`.
* **Command:** `Push-Location 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'; & node 'tools\check-policy.mjs' --self`
* **Observed output:**
  `SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one`
  and `passed: 27   failed: 0   not comparable: 0   skipped: 2`, `RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design`, exit 0.
* **Impact:** the self-check reports "CLEAN" while making **zero** craft comparisons. The brief for this
  round names `--self` as the command to run against the installed copy; taken on its own it would be a check
  that cannot fail for any craft defect. The craft comparison only happens in `--canonical` mode, where it
  reports `9 craft files, 0 drifted`. The skip is disclosed in the output, so this is a reporting-scope
  observation, not a silent pass — but any campaign round that cites `--self` as evidence about the craft
  files is citing a check that did not run.

### F4 — **Non-blocking** — the guard reads the canonical at the pinned commit, not the working tree

* **Where:** `tools/check-policy-sync.ps1:194-198` (`Get-CanonicalBlob` → `git show <commit>:<path>`) and the
  comparison at `:1075-1085`.
* **Observed:** the guard's banner prints `canonical @ f301fe05… (the revision the record was written
  against), HEAD f301fe05… | working tree: clean`; the canonical's working tree is clean here, so the pinned
  blob and the on-disk file agree.
* **Impact:** none for this round — recorded because it decides *which* canonical text the craft comparison
  is made against, and because a dirty canonical would be invisible to this comparison (round 8's subject).

**Finding count by severity: 0 Blocking · 1 Material (F1) · 3 Non-blocking (F2, F3, F4) · 0 Out of scope.**

---

## 5. Not covered

1. **The prose of the nine craft files beyond their structure.** I checked presence, frontmatter keys and
   values, `##` heading counts, the section numbering, the "a brief names the piece" clause, the
   `../shared.md` cross-reference and the `{{swarm:…}}` token wiring. I did **not** check the correctness of
   the advice inside `shared.md` §3.1–§3.12, the role files' §2–§7, or the language files' §1–§19 bodies;
   the craft-layer audit of an earlier round covered prose consistency, not this round's subject.
2. **Host-neutrality of the nine files** (no `Jcode` / `DeepSeek` / `DSH` / drive-path markers). Out of this
   round's target list and covered by an earlier audit lane; not re-derived here.
3. **The guard's other rule tables** (`p01`–`p11` path rules, `h01`–`h14` phrase rules, `R-A`–`R-J` shared
   repairs, `T-01` tester repair, the D-C2 description fold). The brief scoped this round to
   **L-01/L-02/L-03**; I read `p01` (`check-policy-sync.ps1:332`) only to confirm that the
   `` `../shared.md` `` cross-reference is a rule the guard relies on.
4. **The `description`/`whenToUse` D-C2 fold** was verified only for *presence* and non-emptiness per file,
   not by comparing the folded description against the canonical's (the guard's own `--canonical` run does
   that comparison and reported all nine pairs PASS).
5. **The other two trees' craft files**: the canonical's craft files were read only for the Rust case that
   F1/F2 turn on (plus the structural counts of the other eight); the reference tree's craft files were
   compared byte-wise against the installed ones after CRLF→LF normalisation (§2.4) — all nine identical —
   but the reference tree's *working-copy* state was not audited for craft drift, and the reference tree's
   craft files are not the subject under test.
6. **`test\run.mjs` as a whole** was not run in the `%TEMP%` copy: the shipped suite is round 10's subject.
   The one suite file that owns the clause assertion (`test\method.test.mjs`) **was** run against an injected
   defect (FP-10), which is enough to show that check discriminates.

**Target-set changes (declared, they count against the 40-call investigation budget):** (1) the canonical
craft skills `D:\project\lazible-jcode\config\skills\swarm-craft-*/SKILL.md` and the canonical git blob at
the pinned commit, the installed `docs/host-adaptation.json` canonical fields, and the `runtime-note.md`
craft tokens — needed to know what the guard compares against and what the engine resolves; (2) the installed
`test\method.test.mjs` — needed to establish whether any shipped check protects the clause class.

**Cross-talk (S11):** I wrote this report before reading any other lane's report, and I read none of them.

**Threshold that ended the investigation:** every acceptance criterion in the P-07 block carries a verdict
with a command and its output (AC-1 … AC-8, above), and every check has a failure proof in §3 — the
40-call investigation budget was not exhausted.

---

## 6. Requirement id and board task id

* **Requirement id:** `P-07` — durable copy:
  `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\plugin-parts-campaign.md`, lines 218-232
  (the block "P-07 — the craft files").
* **Board task id:** `task-41` (read-only for this lane; this session is not a team member and did not
  claim or complete the board task — the Lead owns that).
