# Round 4 — the drift guard's own failure taxonomy

**Requirement:** V-05 (durable copy: `.agents/requirements/verification-campaign.md:46-50`), board task **task-25**.
**Role:** tester. **Date:** 2026-11-26.
**Guard under test:** `tools/check-policy-sync.ps1` (997 lines), entry point `tools/check-policy.mjs` (46 lines).

---

## Verdict

**0 Blocking / 1 Material / 2 Non-blocking.**

Eight of the nine required states have a **distinct, correct** outcome. **State (c) has none**: a canonical
whose working tree has moved away from the pinned revision is reported as `PASS`, with exit code 0 and
"0 drifted". That is the silent pass V-05 forbids.

| state | exit | outcome kind | correct? |
|---|---|---|---|
| (a) canonical missing | 1 | GAP | yes |
| (b) canonical HEAD moved | 1 | FAIL | yes |
| (c) canonical working tree dirty | **0** | **none (PASS)** | **NO — F-1** |
| (d) record missing | 1 | GAP | yes |
| (e) record hash stale | 1 | FAIL | yes |
| (f) section renamed, no canonicalHeading | 1 | FAIL | yes |
| (g) section added / removed | 1 | FAIL | yes (both directions) |
| (h) craft file edited, no repair rule | 1 | FAIL | yes |
| (i) record surfaces contradict the passage | 1 | FAIL | yes (both directions) |

---

## Method

* **Control first.** An unperturbed scratch copy of the bundle, pointed at a copy of the canonical at the
  pinned revision, gives exit **0** and `passed: 37   failed: 0   not comparable: 0   skipped: 0`.
  Every failure below is therefore caused by the perturbation and not by the harness.
* **Every run was `-Mode Check`.** Each run's first line is
  `POLICY DRIFT CHECK: mode Check | bundle ... | canonical ... | record ...`, which is the proof of the mode.
* **Entry point:** the documented wrapper, `node tools/check-policy.mjs [--canonical <repo>]`, run with the
  working directory set to that state's scratch bundle copy. The wrapper resolves `$PSScriptRoot`
  (`check-policy.mjs:30`, `tools\check-policy-sync.ps1:48-51`), so a copy of the bundle at another path
  behaves like the original — confirmed by the control.
* **Nothing in the live tree was written.** The canonical was only ever **copied**
  (`%TEMP%\dsh-campaign-r4\canon`, `canon-moved`, `canon-dirty`, `canon-dirty2`); the live canonical at
  `D:\project\lazible-jcode` was only read (`git status`, `git diff`, `git cat-file blob`).
* **Pinned revision** `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`; the record
  (`docs/host-adaptation.json`) pins the same sha, and the canonical's HEAD is that sha.
* **Paths quoted below are scratch paths** and no longer exist; the scratch tree was deleted at the end.

### How each state was produced

| state | perturbation | where |
|---|---|---|
| (a) | `-Canonical` pointed at a path that does not exist | scratch |
| (a2) | `-Canonical` pointed at a directory that holds a `config/` copy but no `.git` | scratch |
| (b) | the canonical copy checked out (detached) at the parent commit `1ad9417532b43fb70e4ebb190df881e559452db7` | scratch canonical |
| (c) | the canonical copy `reset --hard` to the pin, then **one** uncommitted edit to `config/prompt-overlay.md` (`git status --porcelain` → ` M config/prompt-overlay.md`; `git diff --stat` → `1 file changed, 2 insertions(+)`; HEAD still the pin) | scratch canonical |
| (d) | `docs/host-adaptation.json` deleted from the bundle copy | scratch bundle |
| (e) | one line added inside `2.2.2 Tool-Call Budgets` in the bundle copy; the record not refreshed | scratch bundle |
| (f) | the heading `2.2.2 Tool-Call Budgets` renamed to `2.2.2 Tool Call Budgets`; the record has no `canonicalHeading` for it | scratch bundle |
| (g) | `## 99. Scratch Only Section` appended to the bundle's `prompt-overlay.md` | scratch bundle |
| (g2) | the whole section `12.8 Enforcing a Lane's Bound` cut from the bundle's `prompt-overlay.md` | scratch bundle |
| (h) | one line appended to the bundle's `skills/swarm-engineering/developer.md` | scratch bundle |
| (i) | `todo_write` removed from the first row's `surfaces` array in the record | scratch bundle |
| (i2) | `not_a_real_surface` added to the first row's `surfaces` array in the record | scratch bundle |

---

## The nine states — command, exit code, exact printed line

Command form for every row: `node tools/check-policy.mjs --canonical <path>` with the working directory set
to that state's scratch bundle copy. The guard's own leading whitespace is stripped in the table; the raw
lines are quoted verbatim in §3 for the states that carry a finding.

| # | state | command (canonical argument) | exit | exact printed line | correct? |
|---|---|---|---|---|---|
| — | **control** | `--canonical %TEMP%\dsh-campaign-r4\canon` | **0** | `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted` | yes (control) |
| a | canonical repository missing | `--canonical %TEMP%\dsh-campaign-r4\no-such-directory` | 1 | `GAP   the canonical repository  not found: %TEMP%\dsh-campaign-r4\no-such-directory` | **yes** |
| a2 | canonical exists, is not a git repo | `--canonical %TEMP%\dsh-campaign-r4\not-a-repo` | 1 | `GAP   the canonical revision  git rev-parse HEAD failed in %TEMP%\dsh-campaign-r4\not-a-repo (is git on PATH? is it a git repository?)` | **yes** (distinct from a) |
| b | canonical HEAD is not the pinned revision | `--canonical %TEMP%\dsh-campaign-r4\canon-moved` | 1 | `FAIL  the canonical revision  the canonical has moved: the record pins f301fe05eecf69b41913efe00b6f3a33b1c2af1b, the canonical's HEAD is 1ad9417532b43fb70e4ebb190df881e559452db7` | **yes** (F-16 satisfied: a distinct failing state) |
| c | canonical working tree dirty relative to the pin | `--canonical %TEMP%\dsh-campaign-r4\canon-dirty2` | **0** | **no state-identifying line.** Instead: `PASS  the canonical revision` and `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted` and `passed: 37   failed: 0   not comparable: 0   skipped: 0` | **NO — F-1 (silent pass)** |
| d | record file missing | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `GAP   adaptation record  missing: %TEMP%\dsh-campaign-r4\st-d\docs\host-adaptation.json (the adapted policy files cannot be checked without it)` | **yes** (gap, not a drift verdict) |
| e | record hash for an adapted section stale | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the bundle section changed since it was recorded (recorded CF95C15F4C644846EDAB89D6031D294C86373C1520AAB2C9918CE2371BCB714D, now 77CC430F544D8D75053766F652EDE18C4992B6A61DE3498B7FCE7B1F4D377F49)` | **yes** |
| f | policy section renamed, no `canonicalHeading` | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)` | **yes** |
| g | policy section **added** | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `FAIL    prompt-overlay.md :: 99. Scratch Only Section  structural difference: the bundle has a section the canonical does not` | **yes** |
| g2 | policy section **removed** | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `FAIL    prompt-overlay.md :: 12.8 Enforcing a Lane's Bound  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)`<br>`FAIL    prompt-overlay.md :: 12.8 Enforcing a Lane's Bound  structural difference: the canonical section has no counterpart in the bundle (a renamed heading needs a canonicalHeading in the record)` | **yes** (distinct from g) |
| h | craft file edited without a repair rule | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `FAIL  swarm-craft-developer  (developer.md vs SKILL.md)  body differs after the D-C3 rewrite table` | **yes** |
| i | record row's surfaces list contradicts its passage | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the passage names 1 surface(s) the record does not list: todo_write` | **yes** (F-17) |
| i2 | record row lists a surface that does not exist | `--canonical %TEMP%\dsh-campaign-r4\canon` | 1 | `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  fabricated surface 'not_a_real_surface': it is not a host surface name` | **yes** (F-17's check) |

No state crashed; every run printed a full report and returned a defined exit code.

---

## Findings

### F-1 — Material: state (c), a canonical whose working tree moved away from the pin, is a silent pass

**Evidence (the run).** Scratch canonical `canon-dirty2`, `reset --hard` to the pinned revision, then one
uncommitted edit to `config/prompt-overlay.md`:

```
git status --porcelain   ->   M config/prompt-overlay.md
git diff --stat          ->   config/prompt-overlay.md | 2 ++    (1 file changed, 2 insertions(+))
git rev-parse HEAD        ->   f301fe05eecf69b41913efe00b6f3a33b1c2af1b     (unchanged)
```

The guard's raw output for that run (verbatim):

```
   pinned    : f301fe05eecf69b41913efe00b6f3a33b1c2af1b   (the revision the record was written against)
   actual HEAD: f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  PASS  the canonical revision
...
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 37   failed: 0   not comparable: 0   skipped: 0
```

Exit code **0**. The guard prints `PASS  the canonical revision` for a canonical whose working tree is not
the pinned revision. No line anywhere in the output mentions the working tree.

**Why it happens (source).**

* `tools/check-policy-sync.ps1:581-603` — the canonical block consults exactly two things:
  `Test-Path -LiteralPath $Canonical` (581) and `Get-CanonicalHead $Canonical` → `git rev-parse HEAD` (584).
  There is no working-tree query anywhere in it.
* `tools/check-policy-sync.ps1:26-31` — the design says so: *"The canonical side is read at that revision
  with `git show <commit>:<path>`, never from a working tree that may have moved. The canonical's actual HEAD
  is reported separately, and a HEAD that no longer matches the pin is a distinct failing state."*
  The guard covers the **HEAD** half of that sentence and not the **working tree** half.
* A literal search of the whole `tools/` directory for `porcelain|git status|dirty|working tree|exit 2`
  returns exactly **one** hit — the comment at `tools/check-policy-sync.ps1:29`. There is no code path
  anywhere that inspects the canonical's working tree.

**Consequence.** V-05 requires for state (c) "a distinct, correct outcome — never a silent pass"; F-20's
second clause names the same state ("*or must report, as a distinct failing state, that the canonical's
working tree has moved away from the pinned revision*"). Today the guard satisfies F-20's **first** clause
(it compares at the pinned revision, and the comparison itself stays sound — a dirty canonical cannot make
it report a false clean bill for the bundle), but it reports **nothing** about the working tree. A reviewer
reading the output sees "the canonical is at the pinned revision" while the checked-out text differs.

**What it should print instead.** Something like
`FAIL  the canonical working tree  the canonical has uncommitted changes relative to the pinned revision
f301fe05… (the comparison used the pinned revision)` — a distinct failing state, exit 1 — or, if the
canonical's working tree is to be deliberately ignored, the summary should say so explicitly instead of
printing `PASS  the canonical revision`.

**Severity rationale.** Material, not Blocking: no wrong verdict is reported about the bundle's drift (the
canonical side is still compared at the pin), and the live canonical is clean (verified below). But the
requirement V-05 states this state explicitly, and the campaign's acceptance criterion ("the guard must
have a real, exercised failure taxonomy") is not met while a required state has no outcome. The Lead owns
the call between fixing the guard and amending V-05/F-20.

### F-2 — Non-blocking: the guard's documented exit code 2 is unreachable

`tools/check-policy-sync.ps1:53-56` documents:

```
# EXIT CODE
#   0  every comparison clean
#   1  at least one drift, failure or gap
#   2  the guard could not run (no record, no PowerShell-usable input)
```

but the script's only exits are `tools/check-policy-sync.ps1:996` (`if ($script:fail -gt 0 -or $script:gap -gt 0) { exit 1 }`)
and `:997` (`exit 0`). **No path reaches exit 2.** In particular, state (d) — "no record" — exits **1** with
a `GAP` line, not 2. The wrapper's exit 2 is a different thing: `tools/check-policy.mjs:45-46`,
`console.error('the policy guard could not be started: no PowerShell found …')` / `process.exit(2)`, and
`check-policy.mjs:42` otherwise propagates the child's status unchanged.

**Consequence.** A caller that follows the header's contract sees 1 where the header says 2. The state
outcomes themselves are still correct and distinct — this is a documentation/contract mismatch, not a wrong
verdict. Fix direction (not applied): amend the header to "2 the guard could not be started (no PowerShell
found)", or make a missing record exit 2 as the header says.

### F-3 — Non-blocking: gap states print "0 drifted" in the summary line while exiting 1

In states (a), (a2) and (d) the summary line reads `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted`
— and, for (d), `passed: 3   failed: 0   not comparable: 11   skipped: 0`. The gap count lives on the
second line and the failing verdict is carried only by the exit code.

**Consequence.** A reader who scans the summary line alone reads "0 drifted" out of a run that exited 1.
The fix direction (not applied): put the gap count in the summary line, e.g.
`DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 11 gaps`.

---

## Context (not a finding, but it bears on F-1)

The **live** canonical at `D:\project\lazible-jcode` reports clean — `git status --porcelain` is empty and
`git diff --stat` is empty — yet a byte-exact comparison against the pinned blobs shows five working-tree
files differ from the pinned revision:

| file | working-tree bytes | blob bytes | SHA-256 equal? |
|---|---|---|---|
| `.gitignore` | 1173 | 1122 | no |
| `config/config.toml` | 7200 | 6948 | no |
| `config/mcp.example.json` | 634 | 613 | no |
| `scripts/install` | 19137 | 18624 | no |
| `scripts/uninstall` | 6299 | 6106 | no |

(The byte deltas are 51, 252, 21, 513 and 193 — exactly the line counts the scratch copy's `git diff`
reported for those files, i.e. one extra byte per line, so the working tree is CRLF where the blobs are LF.
The cause of git not seeing it is inferred, not verified.)

None of those five files is one of the three policy files the guard compares, and the guard reads the
**blobs**, so its verdict is unaffected. The point for F-1 is only that "the canonical working tree has
moved away from the pinned revision" is a real state in this environment that `git status` does not show —
and the guard cannot see it either.

---

## What I checked and found correct

* **The control.** Unperturbed copy → exit 0, `passed: 37 failed: 0 not comparable: 0 skipped: 0`. Every
  check in the guard discriminates against a perturbation.
* **(a) vs (a2) are distinct.** A missing canonical is a `GAP` on *the canonical repository*; a directory
  that is not a git repository is a `GAP` on *the canonical revision*. Neither is reported as a drift.
* **(b) is its own failing state** (F-16): `FAIL the canonical revision … the canonical has moved`, and
  the comparison still uses the pinned revision, so the move is visible without contaminating the diff.
* **(d)** the missing record is a `GAP`, and the run degrades to "not comparable" rather than inventing a
  verdict; the canonical-side checks are skipped, not silently passed.
* **(e)** the stale hash is reported with **both** hashes (`recorded CF95C15F…`, `now 77CC430F…`), so the
  message is falsifiable.
* **(f)** the rename is detected and the message names the remedy ("a renamed heading needs a
  canonicalHeading in the record"). The canonical half did not additionally report a structural difference,
  which is correct: the section *number* is the identity and the title is the label.
* **(g) and (g2) are distinct from each other**: "the bundle has a section the canonical does not" versus
  "the canonical section has no counterpart in the bundle".
* **(h)** the craft check both fires and localizes: after the FAIL line the token diff printed
  `bundle : ...SCRATCH-ONLY-LINE (state h: a craft edit with no repair rule)...` and
  `the two sides differ in length only: 1354 vs 1344 words`.
* **(i) and (i2)** both directions of the surfaces contradiction are caught, and (i2) carries F-17's exact
  wording ("fabricated surface … it is not a host surface name").
* **No crash, no empty output** in any of the thirteen runs.

## What I did NOT cover

* The **canonical-side** direction of a stale hash (state (e) was produced by changing the *bundle* side; a
  record whose `canonicalSha256` no longer matches the pinned canonical section was not produced).
* Modes **Self**, **Refresh**, **Emit** — V-05 is about `-Mode Check`.
* The canonical **resolution order** beyond `-Canonical`: `$env:SWARM_POLICY_CANONICAL`, the record's
  `canonicalRepo` and the built-in default were not each exercised; every run passed `-Canonical` explicitly.
* The wrapper's **exit 2** path ("no PowerShell found") was not exercised.
* A canonical that **lacks the pinned commit object** (`git show <pin>:<path>` failing) was not produced.
* A **dirty bundle** (as opposed to a dirty canonical) was not produced — it is not one of the nine states.
* Whether the guard should report the working tree in **Self** mode (Self uses no canonical) was not
  exercised.
* I did not modify the guard, the record, or any policy text; no fixes were applied; nothing was committed.

## Tree proof and cleanup

* Scratch `%TEMP%\dsh-campaign-r4\` — **deleted** (`Test-Path` → False). Harness
  `%TEMP%\r4-harness.ps1` — **deleted** (`Test-Path` → False).
* Live bundle `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` — **25 entries, byte-for-byte
  the same list as the baseline captured before any state was produced**: 20 ` M` (README.md,
  docs/validation/README.md, index.js, package.json, prompt-overlay.md, runtime-note.md,
  skills/swarm-engineering/{developer,go,rust,shared,swarm-engineering,tester}.md, swarm-prompt.md,
  test/{gating.test.mjs,lib/host-cordis.mjs,method-report.md,method.test.mjs,render-prompt.test.mjs,run.mjs,verbatim.test.mjs})
  and 5 `??` (`.agents/`, docs/host-adaptation.json, docs/host-adaptation.md, test/lib/asar.mjs, tools/).
  This report is inside the already-untracked `.agents/` directory, so the entry list is unchanged.
* Live canonical `git -C D:\project\lazible-jcode status --porcelain` — **empty**; its HEAD is still
  `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

## Requirement verdict

**task-25 / V-05 — `not met`.** Eight of the nine states have a distinct, correct outcome with an exit code
and an identifying line; state (c) is a silent pass, so the "never a silent pass" clause fails. The
evidence for every state is the command, the exit code and the exact printed line in the table above.
