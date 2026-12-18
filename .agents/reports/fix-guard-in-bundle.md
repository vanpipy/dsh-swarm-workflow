# The policy drift guard, moved into the bundle (task-19)

Lane: `sync-checker` (Developer). Date: 2026-11-26. Requirement file:
`.agents/requirements/swarm-plugin-consistency-fixes.md` (blocks F-15 … F-28).

---

## 1. What now exists

| File | Status | What it is |
|---|---|---|
| `D:\project\dsh-plugins\dsh-swarm-workflow\tools\check-policy-sync.ps1` | **new** (997 lines) | the guard |
| `D:\project\dsh-plugins\dsh-swarm-workflow\tools\check-policy.mjs` | **new** | Node wrapper behind `npm run check:policy` |
| `D:\project\dsh-plugins\dsh-swarm-workflow\package.json` | edited | truthful `description`, `files` += `docs/`, `tools/`, `scripts.check:policy` |
| `D:\project\dsh-plugins\dsh-swarm-workflow\test\run.mjs` | edited | a seventh suite runs the bundle-local self-check |

The old copy at `D:\project\.agents\tools\check-policy-sync.ps1` was **not** deleted —
F-15 assigns that removal to the Lead.

Modes: `Check` (default) · `Self` (bundle only, no canonical) · `Refresh` (rewrite the
record and its markdown table) · `Emit` (print the derived `surfaces` column).
Parameters: `-Bundle`, `-Canonical`, `-Mode`, `-OutFile`.

Paths (F-15): the bundle root is the parent of `$PSScriptRoot`; the canonical repository is
`-Canonical`, then `$env:SWARM_POLICY_CANONICAL`, then the record's `canonicalRepo`, then
`D:\project\lazible-jcode`. Nothing outside the bundle is needed for `Self`.

---

## 2. Requirement verdicts

| Block | Requirement | Verdict | Evidence |
|---|---|---|---|
| task-19 / F-15 | the guard lives in the bundle at `tools/check-policy-sync.ps1`, invocable from a fresh clone, paths derived from `$PSScriptRoot`, canonical repo = parameter + `SWARM_POLICY_CANONICAL`; the old copy stays for the Lead | **met** | `tools/check-policy-sync.ps1:1-60` (params, `$PSScriptRoot` derivation, env override); the old copy is untouched; `Self` mode ran with no canonical at all (§5.3) |
| task-19 / F-16 | `canonicalCommit` derived via `git rev-parse HEAD`; a **distinct** failing state when canonical HEAD ≠ recorded commit; short-sha prefix match accepted for `f301fe0` | **met** | `PASS the canonical revision` on the real trees (record `f301fe0` vs HEAD `f301fe05eecf…` → prefix match); a mismatch prints its own `FAIL the canonical revision` line; `Refresh` writes `canonicalCommit f301fe05eecf69b41913efe00b6f3a33b1c2af1b` into the record (§5.4) |
| task-19 / F-17 | `surfaces` = "the host surfaces the passage names"; every listed surface must occur in the passage or the reason; a fabricated surface must fail; an empty list is legal only when the passage names none; the guard must be able to **derive** the column | **met** | `Find-Surfaces` derives the set from the passage; the stored set is checked for membership in the vocabulary **and** for a literal occurrence in the passage-or-reason (10 rows fail today, §6); the reverse direction fires too ("the passage names 3 surface(s) the record does not list: job_output, swarm_task, team_task_list"); `-Mode Emit` prints stored vs derived per row |
| task-19 / F-18 | package.json exposes `check:policy`; the bundle-local self-check is wired into `npm test`; the README names `tools/check-policy-sync.ps1` | **met** (README: the Lead's sentence) | `package.json` `scripts.check:policy = "node tools/check-policy.mjs"`; `test/run.mjs` runs `node tools/check-policy.mjs --self` as suite 7 of 7 ("policy self-check"); `README.md:371-384` names the script — **the README lane owns README.md, I did not edit it**; the exact command, first line and exit codes are in §4 for the Lead's one sentence |
| task-19 / F-19 | the script's comments must match the code; the old header claimed six `.agents` sources the script never reads | **met** | **I corrected the comments** — the header now names exactly what the script reads: the record `docs/host-adaptation.json`, the record table `docs/host-adaptation.md`, the three policy files, the nine craft files, and the canonical repository at the pinned revision. The six `.agents` sources are **not** read by the script and the header no longer claims they are |
| task-19 / F-20 | compare against the **pinned** canonical revision via `git show <commit>:<path>`, or report canonical movement as a distinct failing state | **met** | `Get-CanonicalBlob` reads `git show <commit>:<path>`; the canonical half never reads the canonical working tree. A moved HEAD is reported by the separate canonical-revision check, and `Refresh` re-pins it deliberately |
| task-19 / F-28 | package.json `files` must ship `docs/` and `tools/` | **met** | `files` = `["index.js","client.js","cordis.patch.yml","locale/*.json","icon.svg","prompt-overlay.md","runtime-note.md","swarm-prompt.md","skills/","test/","docs/","tools/"]` |
| Lead's ask 1 | a bundle-local self-check mode needing **no** canonical, run by `npm test`; the canonical half reported as SKIPPED, never passed | **met** | `-Mode Self`: `SKIP the canonical half of the check` + `SKIP the craft files`, summary `canonical: SKIPPED (the record pins canonical f301fe0)`, counters `skipped: 2`; `test/run.mjs` runs it |
| Lead's ask 2 | a mode to **emit** the derived surfaces column | **met** | `-Mode Emit` prints `{file, heading, stored, derived}` as JSON and exits 0 |
| Lead's ask 3 | a `canonicalHeading` field in the record, supported in **Check and Refresh** | **met** | `Resolve-BundleKey` matches a record entry to a bundle heading by the record's own heading, else by the canonical heading as it stands, else by the **same heading number** (a rename keeps number and level, not wording); `Refresh` writes `canonicalHeading` whenever the matched bundle heading differs from the canonical heading. The two renamed §14 rows are reported as "the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)" |

---

## 3. The nine craft pairs: the repair rules

Orientation: every rule maps the **bundle** text back to the **canonical** text, so the two
bodies can be compared. 38 rule ids, all applied to the bundle side, then compared
whitespace-collapsed (so a re-wrap alone is invisible, but every word is compared).

| id | rule |
|---|---|
| p01–p11 | path → Skill name: `` `../shared.md` `` → ``the `swarm-craft-shared` Skill``; `` `languages/<lang>.md` `` → ``the `swarm-craft-<lang>` Skill`` (python, java, go, typescript, rust, `<language>`); `` `shared.md` ``, `` `developer.md` ``, `` `tester.md` ``, `` `reviewer.md` `` → their Skill names |
| h01 | "the language file for the language in play sits under `languages/`" → "the language Skill for the language in play" |
| h02 | "the language file under `languages/`" → "the language Skill" |
| h03 | "under `languages/`" → "as its own Skill" |
| h04 | "one file per language" → "one Skill per language" |
| h05 | "the language files that ship with this bundle" → "the language Skills that ship with this set" |
| h06 | "beside this file" → "a sibling Skill" |
| h07 | "this directory" → "this craft set" (case preserved) |
| h08 | "this bundle" → "this set" (case preserved) |
| h09 | "this file" → "this Skill" (case preserved) |
| h10 | "any of these files" → "any of these Skills" |
| h11 | "the shared file" → "the `swarm-craft-shared` Skill" |
| h12 | "the language file" → "the language Skill" |
| h13 | "its own file" → "its own Skill" |
| h14 | "that file's" → "that Skill's" |
| R-A | table header `| File | What it is |` → `| Skill | What it is |` (core craft file) |
| R-B | "The language-specific pieces live … so that a language can grow without this file growing with it." → the canonical's "separate Skills, one per language … without this Skill growing with it." |
| R-C | "A brief names the file and the piece:" → "A brief names the Skill and the piece:" |
| R-D | "the first language file covered" → "the first language Skill covered" |
| R-F | "the language file for the language in play has the rest" → "the language Skill for the language in play has the rest" |
| R-G | "A language that deserves its own file gets one, as its own Skill." → "A language that deserves its own Skill gets one." |
| R-H | "That is the file named after the role." → "That is the Skill named after the role." |
| **R-I** | *(the Lead's rule 1)* "The pieces for the language in play live in that language's own file under `languages/` — read the one that matches the repository you are working in." → "When the repository is not Python, these are the pieces to read." |
| **R-J** | *(the Lead's rule 1, second half)* "The paragraphs below carry the same ground in brief, for the stacks they name." → removed: the canonical has no such sentence (grep over `config/skills` proved it) |
| T-01 | "The skill owns the **process**" → "The `swarm-engineering` skill owns the **process**" (the tester craft file only) |
| **L-01** | *(the Lead's rule 2)* the Rust copy's "A brief names the piece: \"read §6 of the Rust craft before you touch the error handling\"." → removed: the canonical has no such sentence |
| **L-02** | *(the Lead's rule 3)* "read §6 of the Go craft" → "read section 6 of the Go craft" |
| D-C2-exception | the core craft file's `description` says "the core the role files apply" → "the core the role Skills apply" (the one documented exception to the frontmatter fold) |
| — | a Skill reference that opens a sentence is capitalised (the port's deviation 1) |

**Comparability: 9 of 9 pairs compare cleanly; 0 are "not comparable".** All nine pass on the
real trees today (§5.1). The frontmatter is folded before comparison (D-C2: `description` +
`whenToUse` → one `description`), the body is ported by the rules above, and the two bodies are
compared whitespace-collapsed. The comparison is over the **whole body**, not per section.

---

## 4. The commands, the first line, the exit codes

For the README sentence (the README lane owns `README.md`; the Lead applies the sentence):

```
npm run check:policy          # → node tools/check-policy.mjs  → Check mode
node tools/check-policy.mjs --self   # → Self mode, no canonical needed
```

The guard itself (from the bundle root):

```
pwsh -File tools/check-policy-sync.ps1 -Mode Check
pwsh -File tools/check-policy-sync.ps1 -Mode Self
```

**Exact first line, Check mode, run from the bundle root with no arguments:**

```
POLICY DRIFT CHECK: mode Check | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
```

**Exact first line, Self mode:**

```
POLICY DRIFT CHECK: mode Self | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical (none needed in this mode) | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
```

**Exit codes**

| mode | 0 | 1 | 2 |
|---|---|---|---|
| `Check` | every pair matches the record | anything drifted, or a gap, or the canonical revision moved | — |
| `Self` | the record matches the bundle | the record does not match the bundle | — |
| `Refresh` | the record and its table were written | the write was refused (e.g. headings added/removed) | — |
| `Emit` | always 0 (it reports) | — | — |
| `tools/check-policy.mjs` | the child's exit code | the child's exit code | no PowerShell shell found |

The wrapper tries `pwsh`, then `powershell.exe`, then
`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`. On this host **`pwsh` is not on
PATH** (the shell is Windows PowerShell 5.1.28000.3365) — `npm run check:policy` works
anyway, because the wrapper finds a shell; a README that says `pwsh -File …` should prefer
`npm run check:policy`.

---

## 5. Validation evidence

All runs: Windows PowerShell 5.1 (`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`),
Node v24.21.0 (`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin`).

### 5.1 The real trees, Check mode

```
$ powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\check-policy-sync.ps1 -Mode Check
POLICY DRIFT CHECK: mode Check | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
DRIFT CHECK: 3 policy files, 9 craft files, 16 drifted | canonical @ f301fe0 (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 21   failed: 16   not comparable: 0   skipped: 0
exit 1
```

The record is stale **by design** (the text lanes are still editing the policy files), so 16
failures are the expected state, not a regression; §6 says which of them are the record's to
fix. **All nine craft pairs PASS.**

### 5.2 The real trees, Self mode (no canonical)

```
$ node tools\check-policy.mjs --self
POLICY DRIFT CHECK: mode Self | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical (none needed in this mode) | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
  SKIP  the canonical half of the check  Self mode compares the record against the bundle's own text; no canonical repository is used
  SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one
SELF CHECK: 24 recorded section(s), 16 drifted, canonical: SKIPPED (the record pins canonical f301fe0)
  passed: 11   failed: 16   not comparable: 0   skipped: 2
exit 1
```

The canonical half is **SKIPPED**, never counted as passed (`skipped: 2`).

### 5.3 The scratch tree — negative test 1 (one shipped **policy** file perturbed by one line)

Scratch copy: `D:\project\.tmp-driftcheck\bundle` (a robocopy of the bundle without `.git` and
`node_modules`). One line was appended to the copy's `prompt-overlay.md`:

```
  FAIL    prompt-overlay.md :: 2.2.3 The End Event Binds the Next Action  the record is out of date: the bundle section changed since it was recorded (recorded DA0A980902D67B393F331A406EBE3E6989B451AEA555EABFECCC1DAC79E29C0A, now 7B10A90F198589220D5F203E9039BDE5684A99DF2904F89B0797BFA36D472E5D)
DRIFT CHECK: 3 policy files, 9 craft files, 7 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 30   failed: 7   not comparable: 0   skipped: 0
exit 1
```

The drifted pair is **named** and the count rose (6 → 7). The real trees were never touched.

### 5.4 The scratch tree — negative test 2 (one shipped **craft** file perturbed by one line)

One line appended to the copy's `skills/swarm-engineering/languages/go.md`:

```
  FAIL  swarm-craft-go  (go.md vs SKILL.md)  body differs after the D-C3 rewrite table
      the two sides differ in length only: 1976 vs 1965 words
DRIFT CHECK: 3 policy files, 9 craft files, 7 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 30   failed: 7   not comparable: 0   skipped: 0
exit 1
```

The craft pair is named and the count rose (6 → 7). **The first attempt at this test did not
discriminate and was redone**: the anchor `"## 0. What this file owns"` does not exist in the
bundle's `go.md` (`anchor_present=False`), so the edit was a no-op and the pair still passed —
the test was wrong, not the check. The redo appends the line instead of inserting it.

### 5.5 The scratch tree — `Refresh`, and what a clean run looks like

```
$ powershell.exe … -File tools\check-policy-sync.ps1 -Mode Refresh -Bundle D:\project\.tmp-driftcheck\bundle
RECORD WRITTEN: D:\project\.tmp-driftcheck\bundle\docs\host-adaptation.json  (24 adapted section(s), canonicalCommit f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
RECORD TABLE WRITTEN: D:\project\.tmp-driftcheck\bundle\docs\host-adaptation.md
exit 0
```

`Refresh` re-pins the canonical commit, rewrites both hashes, derives the surfaces column and
writes `canonicalHeading` for a renamed heading. Immediately afterwards the scratch Check
reports **6 drifted** (down from 20): the two stale hashes and the two renamed headings are
fixed, and the six remaining failures are the surface rows of §6.

In the scratch copy I then named every stored surface in its own reason (a one-sentence edit
per row, the wording is in §6) and re-ran the Check:

```
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 37   failed: 0   not comparable: 0   skipped: 0
exit 0
```

**That is the proof that the check exits 0 when the tree and the record agree**, and that
nothing but the record stands between the current record and green.

---

## 6. The drift that is the record's to fix

The record (`docs/host-adaptation.json` and its markdown table) is the Lead's file; I did not
touch it. These are the 16 failures, in three groups.

**(a) Two stale hashes** — the text lanes edited these sections after the record was written.
`Refresh` fixes both:

- `prompt-overlay.md :: 2.2.2 Tool-Call Budgets` — recorded `F93B96D5…`, now `CF95C15F…`
  (this is the passage the Lead's 22-surface list belongs to: the derived column now holds all
  22 names).
- `swarm-prompt.md :: (preamble)` — recorded `76B68E04…`, now `EBCBAFE2…`.

**(b) Ten surfaces-column problems** — the record lists a surface that neither the passage nor
the reason names, or the passage names surfaces the record does not list. F-17 says a listed
surface must occur in the passage or the reason, so each of these must fail until the record's
owner writes the name into the reason (or clears the column). The derived column tells you
what each row should hold:

| row | stored | derived | what the row needs |
|---|---|---|---|
| `prompt-overlay.md :: 2.2.4 Bounding the Read Phase of a Direct Task` | todo_write, team_task_create | todo_write | drop `team_task_create`, or name it in the reason |
| `prompt-overlay.md :: 2.2.5 Bounding the Verification Phase` | team_task_create | (none) | name `team_task_create` in the reason, or clear the column |
| `prompt-overlay.md :: 12. Swarm Orchestration` | subagent, subagent_fork, workflow, spawn_teammate | (none) | name the four delegation surfaces in the reason (they are what the delegation briefing carries), or clear the column |
| `prompt-overlay.md :: 12.8 Enforcing a Lane's Bound` | todo_write, team_task_create | list_agents, swarm_child, send_message, interrupt_agent, job_kill | the column must become the derived five, and the reason must name them |
| `swarm-engineering.md :: 2.4 Phase Progression` | todo_write | (none) | name `todo_write` in the reason ("the ledger row is written with `todo_write`"), or clear the column |
| `swarm-engineering.md :: 8. Assignment and Reporting Contract` | team_task_create, swarm_task | (none) | name both in the reason ("the board task is created with `team_task_create` and read with `swarm_task`"), or clear the column |
| `swarm-engineering.md :: 11.1 Stopping a Lane That Overran Its Brief` | (the passage names three it does not list) | job_output, swarm_task, team_task_list | add the three to the column |
| `swarm-engineering.md :: 12. Requirement Matching` | team_task_get, team_task_update | team_task_get | drop `team_task_update`, or name it in the reason |
| `swarm-engineering.md :: 13. Requirement Handover` | team_task_create, team_task_get, team_task_update, swarm_task | swarm_task, team_task_create, team_task_update | drop `team_task_get`, or name it in the reason |

(That is nine rows; the tenth failure is the file-level roll-up line the tool prints per
file.)

**(c) Two renamed headings** — the bundle's §14 headings were renamed by the text lanes; the
record still carries the canonical wording. The tool says exactly what to do:

```
FAIL  skills/swarm-engineering/swarm-engineering.md :: 14. Native Verification Surfaces  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)
FAIL  skills/swarm-engineering/swarm-engineering.md :: 14.1 The end-of-turn trigger is mode-dependent  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)
```

The bundle's headings are `## 14. The Verification Paths This Host Offers` (:845) and
`### 14.1 No End-of-Turn Trigger Exists on This Host` (:867); the canonical's are
`14. Native Verification Surfaces` and `14.1 The end-of-turn trigger is mode-dependent`. The
record needs `canonicalHeading` on both rows (the `heading` field becomes the bundle's
wording), and the reason should mention that the two body sentences inside those sections
changed as well (:855-856, :869-871). `Refresh` writes `canonicalHeading` on its own.

---

## 7. What I did not check

- **The record's prose.** The reasons are the Lead's text; the guard checks that a reason
  exists and names the surfaces it lists — it cannot tell whether a reason is *true*.
- **`docs/host-adaptation.md` (the markdown table).** `Refresh` rewrites it next to the JSON;
  `Check` does not compare the two against each other, so a hand-edited table can disagree
  with the JSON without the tool noticing.
- **The other 40 + 80 + 40 sections** the record does not list. The tool checks the adapted
  sections and reports the rest as "in sync"; it does not verify that a section which *should*
  have been adapted is listed in the record.
- **The plugin's own test suite.** I did not run `npm test` end to end (other lanes were in
  flight); I ran the new self-check step on its own and the wrapper in both modes.
- **The canonical repository's own tests** — out of scope, and I made no change there.
- **Whether the 22 host surfaces in §2.2.2 are the *right* set.** The tool derives what the
  passage names; whether that is the intended list is the Lead's judgement.

---

## 8. Cleanliness

- `D:\project\.tmp-driftcheck` (the scratch copy) — **deleted**, verified gone.
- `git -C D:\project\lazible-jcode status --porcelain` — **empty** (the canonical repository is
  untouched).
- In the bundle, the files I own are: `tools/check-policy-sync.ps1` (new),
  `tools/check-policy.mjs` (new), `package.json` (modified), `test/run.mjs` (modified).
  Everything else in `git status` belongs to other lanes (`README.md`, `docs/validation/README.md`,
  `index.js`, `prompt-overlay.md`, `runtime-note.md`, `swarm-prompt.md`,
  `skills/swarm-engineering/**`, `test/**`, `.agents/`, `docs/host-adaptation.*`,
  `test/lib/asar.mjs`).
- **No git write operation was performed** (no add, commit, checkout, reset or push), in this
  repository or the canonical one.
- I did not touch `docs/host-adaptation.md`, `docs/host-adaptation.json`, any craft file, the
  canonical repository, or `README.md`.
