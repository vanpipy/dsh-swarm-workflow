# Audit — the adaptation record and the guard that enforces it

**Lane:** `audit-adaptation-record` (Reviewer) · **Requirement:** `task-10`
**Board task:** `task-10` · **Durable requirement copy:** `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\swarm-plugin-consistency-audit.md` (R-B1 `:61-69`, R-B2 `:71-82`, R-B3 `:84-94`)
**Subject:** `docs/host-adaptation.md`, `docs/host-adaptation.json`, the three shipped bundle files against the canonical, and `D:\project\.agents\tools\check-policy-sync.ps1`
**Verdict:** **0 Blocking / 3 Material / 4 Non-blocking / 1 Out of scope**

Nothing was fixed. The only file this lane wrote is this report.

---

## 1. Requirement verdicts

| Requirement | Verdict | Evidence |
|---|---|---|
| **R-B1** — the drift guard runs and is reproducible | **met** | The exact command in `docs/host-adaptation.md:81-84` was run; output quoted verbatim in §2; exit code 0. |
| **R-B2** — the adaptation record is faithful | **met** (on every property the requirement enumerates) | Independent recomputation (own script, not the checker's): 24/24 sections listed, 24/24 hashes match on both sides, 24/24 reasons non-empty, 0 phantom, 0 stale, 0 missing, 107/107 unadapted sections byte-identical to the canonical. **One field the requirement does not enumerate is not faithful: the `surfaces` column — see M1.** |
| **R-B3** — the guard's own reach | **met** | Guard lives at `D:\project\.agents\tools\check-policy-sync.ps1`, outside both repositories; neither repo ships it, the record, or the canonical; `D:\project\.agents` is in no git repository at all. See §4 and M3. |

A verdict without evidence is `not demonstrated`; each line above is backed by a command output or a `file:line` in §2–§4.

---

## 2. R-B1 — the guard runs, and the run is reproducible

### 2.1 The command, from the document

`docs/host-adaptation.md:81-84`:

```
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
& 'D:\project\.agents\tools\check-policy-sync.ps1' -Mode Check
```

`docs/host-adaptation.md:79` states where it lives: *"The checker lives outside both repositories, because it compares them:"*

### 2.2 Actual output (verbatim)

```
== policy files (section by section, against the adaptation record) ==
   bundle    : D:\project\dsh-plugins\dsh-swarm-workflow
   canonical : D:\project\lazible-jcode
   record    : D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
  PASS    prompt-overlay.md :: 2.2.2 Tool-Call Budgets
  PASS    prompt-overlay.md :: 2.2.3 The End Event Binds the Next Action
  PASS    prompt-overlay.md :: 2.2.4 Bounding the Read Phase of a Direct Task
  PASS    prompt-overlay.md :: 2.2.5 Bounding the Verification Phase
  PASS    prompt-overlay.md :: 11. Policy and Tool Boundaries
  PASS    prompt-overlay.md :: 12. Swarm Orchestration
  PASS    prompt-overlay.md :: 12.4 Independent Verification
  PASS    prompt-overlay.md :: 12.5 Assignment Brief
  PASS    prompt-overlay.md :: 12.7 Parallelism, Waiting, and Recovery
  PASS    prompt-overlay.md :: 12.8 Enforcing a Lane's Bound
  PASS  prompt-overlay.md  (50 sections, 10 adapted, 40 in sync)
  PASS    swarm-prompt.md :: (preamble)
  PASS  swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)
  PASS    skills/swarm-engineering/swarm-engineering.md :: (preamble)
  PASS    skills/swarm-engineering/swarm-engineering.md :: 1. Purpose
  PASS    skills/swarm-engineering/swarm-engineering.md :: 2.3.3 The End Event Binds the Next Action
  PASS    skills/swarm-engineering/swarm-engineering.md :: 2.3.5 Bounding the Verification Phase
  PASS    skills/swarm-engineering/swarm-engineering.md :: 2.4 Phase Progression
  PASS    skills/swarm-engineering/swarm-engineering.md :: 8. Assignment and Reporting Contract
  PASS    skills/swarm-engineering/swarm-engineering.md :: 10. Skill Availability and Execution
  PASS    skills/swarm-engineering/swarm-engineering.md :: 11. Coordinator Practice
  PASS    skills/swarm-engineering/swarm-engineering.md :: 11.1 Stopping a Lane That Overran Its Brief
  PASS    skills/swarm-engineering/swarm-engineering.md :: 12. Requirement Matching
  PASS    skills/swarm-engineering/swarm-engineering.md :: 13. Requirement Handover
  PASS    skills/swarm-engineering/swarm-engineering.md :: 14. Native Verification Surfaces
  PASS    skills/swarm-engineering/swarm-engineering.md :: 14.1 The end-of-turn trigger is mode-dependent
  PASS  swarm-engineering skill  (80 sections, 13 adapted, 67 in sync)

== craft files (normalised: the documented port transformation, D-C2 + D-C3) ==
   rules     : 11 path->Skill, 14 file->Skill wordings, the core file's R-A..R-H,
               the tester's process-skill naming, D-C2's description exception,
               and a sentence-initial capital
   note      : craft bodies are compared with runs of whitespace collapsed, because the
               port re-wrapped one paragraph of the core craft file.  Every word is
               checked; a re-wrap on its own is not.
  PASS  swarm-craft-shared  (shared.md vs SKILL.md)
  PASS  swarm-craft-developer  (developer.md vs SKILL.md)
  PASS  swarm-craft-tester  (tester.md vs SKILL.md)
  PASS  swarm-craft-reviewer  (reviewer.md vs SKILL.md)
  PASS  swarm-craft-python  (python.md vs SKILL.md)
  PASS  swarm-craft-java  (java.md vs SKILL.md)
  PASS  swarm-craft-go  (go.md vs SKILL.md)
  PASS  swarm-craft-typescript  (typescript.md vs SKILL.md)
  PASS  swarm-craft-rust  (rust.md vs SKILL.md)

DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
  passed: 36   failed: 0   not comparable: 0
```

**Exit code: `0`.** The run reproduces from the command printed in the document, with the default parameters of the script (`$Bundle`/`$Canonical` at `check-policy-sync.ps1:32-33`, `$Mode` at `:37-38`).

### 2.3 The check discriminates (it is not a check that cannot fail)

I ran the checker against deliberately broken copies of the bundle tree (`%TEMP%\audit-adaptation-mut*`). The canonical was copied byte-for-byte, so every failure below is caused by the mutation alone.

| Variant | Mutation | Checker output | Exit |
|---|---|---|---|
| **A** | heading renamed (`## 1. Mission and Ownership` → `## 1. Mission and Ownership X`) | `FAIL prompt-overlay.md  structural difference: 2 heading(s) added, removed or renamed` | 1 |
| **B** | one character appended to a **recorded** section's body line (overlay `2.2.2 Tool-Call Budgets`, line 58) | `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the section changed since it was recorded (run with -Mode Refresh)` — and the summary drops to `23 adapted …, 107 in sync` | 1 |
| **C** | variant A **plus** the adaptation record deleted | `GAP   adaptation record  missing: …\bundle\docs\host-adaptation.json (the adapted policy files cannot be checked without it)`, then all 24 sections: `unrecorded adaptation: the section differs from the canonical and the record does not list it` | 1 |
| **D** | one character appended to a **non-adapted** section's body line (overlay `2.2.1 Evidence Thresholds`, line 37) | `FAIL    prompt-overlay.md :: 2.2.1 Evidence Thresholds  unrecorded adaptation: the section differs from the canonical and the record does not list it` | 1 |
| **E** | canonical path pointed at a directory that does not exist | 3 × `missing in canonical: …` + 9 craft failures; `DRIFT CHECK: 3 policy files, 9 craft files, 12 drifted` | 1 |

The guard fails on: a structural change, a stale hash, a missing record, an unrecorded difference, and a missing canonical. It does not silently pass when its inputs are absent (variant E).

*(In every mutation run the five language craft files are reported missing, because the mutation trees deliberately omitted them — they are outside this lane's read scope. That noise is expected and is not a defect.)*

---

## 3. R-B2 — is the record faithful?

### 3.1 Method (independent of the checker)

I wrote my own section splitter and hasher in Python and applied it to the three bundle files and their three canonical counterparts — not the checker's `Split-Sections`/`Section-Hash`. Per file, per section: the heading text is the key, `(preamble)` for the text before the first heading, duplicate headings disambiguated with `(n)`; the section body is hashed with CRLF→LF, per-line trailing-whitespace trimming and a final `Trim()` — the same normalization the checker uses (`check-policy-sync.ps1:317-322`), so the two computations are comparable. The record was then compared against the recomputation field by field.

### 3.2 Result

| Check (R-B2's enumerated properties) | Result |
|---|---|
| Every adapted section is listed | **24/24** — the recomputed "changed" set and the record's entry set are identical for all three files (overlay 10, swarm-prompt 1, skill 13) |
| Every listed section still differs | **24/24** — no record entry whose two sides are now equal (0 phantoms) |
| Every entry carries a reason | **24/24** — all `reason` strings non-empty |
| Both hashes are current | **48/48 match** — every `canonicalSha256` and every `bundleSha256` reproduces exactly from the two files on disk |
| Every unadapted section is byte-identical to the canonical | **107/107** — overlay 40, swarm-prompt 0, skill 67; **0** of them are equal only after whitespace/CRLF normalization, i.e. all 107 are byte-identical raw |
| Missing / stale / unreasoned / phantom entries | **0 / 0 / 0 / 0** |
| Heading sets on both sides | identical for all three files — no section added, removed or renamed |

Section counts recomputed independently: overlay 50 sections both sides, swarm-prompt 1, skill 80 — matching the checker's own summary (`50 sections, 10 adapted, 40 in sync` etc.).

The markdown table in `docs/host-adaptation.md:51-74` has 24 rows; every row maps 1:1 to a record entry, and the `reason` and `surfaces` strings in the table are **identical** to the JSON's. The table is a faithful rendering of the record — including whatever the record gets wrong (see M1).

### 3.3 The one field that is not faithful: `surfaces`

`docs/host-adaptation.md:45-46` defines the column: *"Each row is one adapted section, with the reason it was adapted and the host surfaces it names."*

Under that definition the column does not hold. I cross-checked every one of the 24 entries: for each listed surface, is the tool named in the adapted section's text, and in the entry's own `reason`?

| # | Entry (record line of the `surfaces` member) | Listed surface(s) | Named in the adapted section? | Named in the reason? |
|---|---|---|---|---|
| 3 | `2.2.4 Bounding the Read Phase of a Direct Task` — `docs/host-adaptation.json:41` | `team_task_create` | **no** (section names `todo_write`, `.agents/requirements/<work-item>.md`; bundle `prompt-overlay.md:111`) | **no** (reason `:40` names `todo_write` and `.agents/…md`) |
| 4 | `2.2.5 Bounding the Verification Phase` — `:52` | `team_task_create` | **no** (bundle `prompt-overlay.md:137`; text names `.agents/`) | **no** (reason `:51` names `.agents/`) |
| 21 | `12. Requirement Matching` — `:242` | `team_task_update` | **no** (bundle `skills/swarm-engineering/swarm-engineering.md:769`; text names `team_task_get`) | **no** (reason `:241` names `team_task_get`) |
| 6 | `12. Swarm Orchestration` — `:72` | `subagent`, `subagent_fork`, `workflow`, `spawn_teammate` | **no** — the section is 4 lines and names no tool (bundle `prompt-overlay.md:430`: *"…the delegation briefing in `swarm-prompt.md` carries the delegation surfaces…"*) | indirectly ("the delegation surfaces this host has", reason `:71`) |
| 10 | `12.8 Enforcing a Lane's Bound` — `:118` | `todo_write`, `team_task_create` | **no** (section names `list_agents`, `swarm_child`, `send_message`, `interrupt_agent`, `job_kill`; bundle `prompt-overlay.md:529`) | indirectly ("the round ledger row and the board task", reason `:117`) |
| 16 | `2.4 Phase Progression` — `:184` | `todo_write` | **no** (bundle `…/swarm-engineering.md:165`: *"A ledger row, a plan, or a scratch file"*) | indirectly ("'A todo…' became 'A ledger row…'", reason `:183`) |
| 17 | `8. Assignment and Reporting Contract` — `:194` | `team_task_create`, `swarm_task` | **no** (bundle `…/swarm-engineering.md:634`; text names `.agents/requirements/<work-item>.md`, "the board task") | indirectly ("the board task", reason `:193`) |
| 22 | `13. Requirement Handover` — `:253` | `team_task_get` | **no** (bundle `…/swarm-engineering.md:801`; text names `team_task_create`, `team_task_update`, `swarm_task`) | indirectly ("a requirement whose task cannot be read", reason `:252`) |
| 11 | `swarm-prompt.md :: (preamble)` — `:134` | **empty**, yet the section names **17** host surfaces: `subagent`, `subagent_fork`, `workflow`, `spawn_teammate`, `team_task_create`, `team_task_get`, `team_task_list`, `team_task_update`, `todo_write`, `wait_agent`, `list_agents`, `send_message`, `interrupt_agent`, `job_output`, `job_kill`, `swarm_task`, `swarm_child` (bundle `swarm-prompt.md:1`) | **no** (reason `:133` names none of them) |
| 20 | `11.1 Stopping a Lane That Overran Its Brief` — `:227` | lists 6; the section also names `team_task_list`, `swarm_task`, `job_output` (bundle `…/swarm-engineering.md:727`) | **partly** — 3 unlisted | no (reason `:226` names only the listed six) |

Ten of the 24 rows carry an **empty** `surfaces` array: `:62` (11. Policy and Tool Boundaries), `:85` (12.4), `:95` (12.5), `:134` (swarm-prompt preamble), `:144` (skill preamble), `:154` (1. Purpose), `:174` (2.3.5), `:205` (10.), `:266` (14.), `:276` (14.1).

(Two candidate exceptions are **not** findings and are excluded: the English words "skill" in overlay §12.5 and "workflow" in skill §1. Purpose are not tool names.)

Nothing checks this column. The policy loop validates the hashes (`check-policy-sync.ps1:404-408`), the reason (`:409-413`) and the presence of the entry (`:400`, `:423`) — never `surfaces`. And `-Mode Refresh` carries the stored value over unchanged (`:434-435` `$surfaces = @($old.surfaces)`, written back at `:444`), so a wrong value survives every refresh: refresh repairs hashes and dates, never this column. → **M1**.

---

## 4. R-B3 — the guard's own reach

### 4.1 Where it lives, and whether either repository ships it

| Question | Answer | Evidence |
|---|---|---|
| Where does the checker live? | `D:\project\.agents\tools\check-policy-sync.ps1` — one directory above and outside both repositories | `docs/host-adaptation.md:79`; `check-policy-sync.ps1:32-33` (default `$Bundle`, `$Canonical`) |
| Is it inside the bundle repo? | **No.** `git -C D:\project\dsh-plugins\dsh-swarm-workflow ls-files` → 161 tracked files; no `tools/`, no `scripts/` at the top level; no tracked file named after the checker | `git ls-files` (bundle, HEAD `7653903`) |
| Is it inside the canonical repo? | **No.** `git -C D:\project\lazible-jcode ls-files` → 19 tracked files, none matching `check-policy`/`.agents`/`tools` | `git ls-files` (canonical, HEAD `f301fe0`) |
| Is `D:\project\.agents` itself under version control? | **No.** `git -C D:\project\.agents rev-parse --is-inside-work-tree` → `fatal: not a git repository (or any of the parent directories): .git` | command output |
| Is the record shipped by the bundle? | **No.** `git status --porcelain` in the bundle shows `?? docs/host-adaptation.json`, `?? docs/host-adaptation.md`, `?? .agents/` — all three are **untracked** | bundle `git status --porcelain` |
| Does anything in the repo run the guard? | **No tracked file references it.** `git grep -n 'check-policy-sync\|host-adaptation'` over the files this lane may read returns only `index.js:19`, `runtime-note.md:7`, `runtime-note.md:23`, `runtime-note.md:248` — all prose. There is no CI configuration in the bundle (no `.github/workflows` among the tracked files) | `git grep` + `git ls-files` |
| Is the guard a runtime check? | **No.** `index.js` never reads the record: `grep` for `host-adaptation` in `index.js` hits only the comment at `:13`, `:18-19`; the only code reference is `const SKILL_FILE = './skills/swarm-engineering/swarm-engineering.md'` (`:69`). It is a maintenance script, not a runtime guard | `index.js` L1-40 + grep |

### 4.2 What it reads that the bundle does not ship

1. **The canonical repository** — `check-policy-sync.ps1:33` defaults `$Canonical = 'D:\project\lazible-jcode'`, and it hashes the canonical's *working tree* files (`config\prompt-overlay.md`, `config\swarm-prompt.md`, `config\skills\swarm-engineering\SKILL.md`, plus the nine craft `SKILL.md` files). That repository is not part of the bundle and is not shipped with it.
2. **The record** — `check-policy-sync.ps1:285-288` reads `docs/host-adaptation.json` from the bundle; if it is missing, the guard reports `GAP adaptation record missing: …` and exits 1 (variant C above), so the guard cannot run at all without the record — and the record is untracked.
3. **Six "source" files its own comments name, which it never reads.** `check-policy-sync.ps1:20` and `:98-104` call these *"Sources, all inside this repo's .agents folder"*: `.agents\decisions\2026-11-25-craft-skills-port.md`, `.agents\tmp\craft-port.ps1`, `.agents\tmp\port-developer.ps1`, `.agents\tmp\..\..\.tmp-craft-port\port-shared.ps1`, `.agents\reports\lazible-jcode-craft-skills.md`, `.agents\reports\lazible-jcode-craft-port-verifier.md`. The craft port rules are **literals** at `:95-229`; a grep for those file names in the script returns only the comments. → **N2**.

### 4.3 What the guarantee becomes if the path disappears

- The guard is **machine-local and unversioned**. A fresh clone of the bundle contains no checker, no record, no table and no canonical — so the claim *"every adapted passage is recorded in `docs/host-adaptation.md` and guarded by the cross-repo checker"* (`index.js:18-20`) and *"How the divergence is guarded"* (`docs/host-adaptation.md:77`) hold for **this machine's working state only**. The files can be deleted or drift without any repository-level trace, and nothing in the bundle invokes the guard.
- If only the *checker path* disappears, the guard is simply absent — but the **record survives**, carrying 48 hashes that nothing re-verifies. A stale record then looks like a clean one: the reader sees "24 adapted, each with a reason" and no indication that nobody has checked it since.
- If the *canonical* disappears, the guard cannot silently pass: variant E shows 12 explicit failures and exit 1. That failure mode is sound. → **M3** for the version-control half of the problem.
- The checker compares against **the canonical's live working tree, not a pinned revision** (`:33` + the per-pair file hashing). Today the canonical is clean at `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`, so the check is reproducible; an uncommitted edit in the canonical would be compared as if it were canonical. → **N4**.

### 4.4 The unused baseline copy

`D:\project\.agents\tools\baseline-349d065\` holds a snapshot of the canonical at the older commit `349d065`. The checker never reads it (`Select-String 'baseline'` over the 587-line script: **0 matches**), and it differs from the live canonical:

| Canonical file | live `f301fe0` | baseline `349d065` |
|---|---|---|
| `prompt-overlay.md` | `A1DF15CECCDE…` (33,180 B) | `C43CF1E4AE62…` (33,490 B) |
| `swarm-prompt.md` | `F15AFFA7F63C…` (5,959 B) | `AA9E4C63251D…` (5,999 B) |
| `skills/swarm-engineering/SKILL.md` | `72025DB19EA8…` (36,573 B) | `F5696C69DEE6…` (37,091 B) |

So the guard's "canonical" is whatever the live tree says; the baseline copy is a snapshot with no consumer. → **N3**.

---

## 5. Findings

### M1 — Material — the `surfaces` column does not mean what the document says, and nothing checks it

- **Location:** `docs/host-adaptation.md:45-46` (definition) vs. `docs/host-adaptation.json:41`, `:52`, `:242` (and `:72`, `:118`, `:184`, `:194`, `:253`, `:134`, `:227`); the same values are rendered in the generated table at `docs/host-adaptation.md:51-74`.
- **Evidence:** the table is defined as *"the host surfaces it names"* (`:45-46`). `docs/host-adaptation.json:41` lists `team_task_create` for overlay §2.2.4, whose section text (bundle `prompt-overlay.md:111`) and reason (`:40`) never mention it; `:52` lists `team_task_create` for §2.2.5, likewise absent from the section (`prompt-overlay.md:137`) and the reason (`:51`); `:242` lists `team_task_update` for skill §12, absent from the section (`…/swarm-engineering.md:769`, which names `team_task_get`) and from the reason (`:241`). In the other direction, `:134` (swarm-prompt preamble) records an empty list although that section names 17 host surfaces, and `:227` (skill §11.1) omits `team_task_list`, `swarm_task` and `job_output` although the section names them (`…/swarm-engineering.md:727`). Ten of the 24 rows carry an empty array.
- **Problem:** the column is either the surfaces named *in the passage* (then 8 rows are wrong) or the surfaces *involved in the adaptation* (then 5 rows are unexplained in both the passage and the reason). The document does not say which, and the data satisfies neither reading consistently.
- **Impact:** the column is the one human-readable index of "which host surface this adaptation touches". A reader who trusts it looks up `job_kill` for §12.8 and finds it absent from the host note; a reader who trusts it to be exhaustive misses 17 surfaces in the delegation briefing. Because nothing validates the column and `-Mode Refresh` copies the stored value over unchanged (`check-policy-sync.ps1:434-435`, written back at `:444`), the error is permanent for the life of the record and refresh cannot repair it.
- **Reproduction:** read `docs/host-adaptation.json:41` and `:40`; read bundle `prompt-overlay.md:111-137`; the string `team_task_create` appears in neither. Then read `check-policy-sync.ps1:409-413` and `:434-435`: the reason is validated, the surfaces are not, and Refresh preserves them.
- **Recommendation:** decide the column's definition and write it into `docs/host-adaptation.md:45-46` (e.g. "the host surfaces this passage names, or the tool that carries the concept the passage names"), then make the 24 values match that definition — and have `-Mode Refresh` either recompute the column from the passage or refuse to run when a row's `surfaces` is empty/unchanged, so the column cannot rot silently.

### M2 — Material — the record's `canonicalCommit` is a hardcoded literal, not a fact

- **Location:** `docs/host-adaptation.json` metadata (`canonicalCommit: "f301fe0"`) vs. the writer, `check-policy-sync.ps1:469`.
- **Evidence:** `:469` writes the literal string `canonicalCommit = 'f301fe0'` — the same value on every run, in every repository, for ever. `-Mode Check` never reads the field (grep for `canonicalCommit` in the script hits only `:469`). Today it happens to be correct: the canonical is at `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` and clean.
- **Problem:** the field is the record's provenance — the canonical revision the hashes were computed against — and it cannot track reality. The first commit to the canonical leaves the record claiming a revision that is no longer the one on disk, and no check notices, because the hashes of the changed section (if it changed) are what fail, not the commit field.
- **Impact:** a reader who uses `canonicalCommit` to decide "which canonical is this record about?" gets a wrong answer the moment the canonical moves; the field looks authoritative and is not.
- **Reproduction:** `Select-String 'canonicalCommit' D:\project\.agents\tools\check-policy-sync.ps1` → one hit, `:469`, a literal. Then `git -C D:\project\lazible-jcode rev-parse HEAD` → `f301fe05eecf…`, matching only because nobody has committed since the literal was written.
- **Recommendation:** write the canonical's actual `git rev-parse HEAD` (short form) at refresh time and, in `-Mode Check`, compare it against the live canonical and fail when it differs (a commit that touched no adapted section is still a provenance change).

### M3 — Material — guard, record and table are all outside version control, so the guarantee is machine-local

- **Location:** `docs/host-adaptation.md:79` (*"The checker lives outside both repositories, because it compares them:"*), `docs/host-adaptation.md:77-100` (*"How the divergence is guarded"*), `index.js:18-20`, `runtime-note.md:7`, `:23`, `:248` — all state that the divergence is recorded and guarded.
- **Evidence:** the checker is at `D:\project\.agents\tools\check-policy-sync.ps1`; `git -C D:\project\.agents rev-parse --is-inside-work-tree` → `fatal: not a git repository`; the bundle's `git status --porcelain` lists `?? docs/host-adaptation.json`, `?? docs/host-adaptation.md`, `?? .agents/`; `git ls-files` in both repositories contains no checker and no record; `git grep 'check-policy-sync'` over the readable files returns no invocation — only prose in `index.js:19` and `runtime-note.md:7/23/248`.
- **Problem:** the guarantee is a working-tree state, not a repository fact. Nothing that ships carries the record, the table, the checker, or the canonical they are compared against.
- **Impact:** a clone of the bundle has the adapted text and none of the means to check it; the record can be edited, deleted or left stale without a diff showing it; nothing in the repository fails if the divergence grows. The documents' wording ("guarded by the cross-repo checker") reads to a future reader as a standing guarantee, and it is not one.
- **Reproduction:** `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` (three `??` entries) and `git -C D:\project\.agents rev-parse --is-inside-work-tree` (fatal).
- **Recommendation:** commit `docs/host-adaptation.json` and `docs/host-adaptation.md` into the bundle so the record at least travels with the text it describes; keep the checker outside if it must span two repositories, but state in `docs/host-adaptation.md:77-100` that it is a local tool with no CI binding, and record where the canonical is expected to live. If the guarantee is meant to hold for clones, the checker (or a wrapper) has to be tracked somewhere.

### N1 — Non-blocking — `job_kill` is recorded as a host surface but appears nowhere in the host note

- **Location:** `docs/host-adaptation.json:118` (overlay §12.8) and `:227` (skill §11.1) list `job_kill`; `docs/host-adaptation.md:37` says *"runtime-note.md is the plugin's own file: it holds every host fact"*; the coordinator surface list in `runtime-note.md:210-223` (subagent `:210`, subagent_fork `:211`, workflow `:212`, spawn_teammate `:213`, team_task_* `:214`, todo_write `:215`, create_goal/get_goal/update_goal `:216`, wait_agent/list_agents/send_message/interrupt_agent `:217`, swarm_task `:218`, swarm_child `:219`, swarm_worktree `:220`, ask_user_question `:221`, `.agents/` `:222`, craft skills `:223`) does not include it.
- **Evidence:** `job_kill` occurs 0 times in `runtime-note.md`; the adapted passages name it (bundle `prompt-overlay.md:529` §12.8: *"`interrupt_agent`, or with `job_kill` for a background job"*; `…/swarm-engineering.md:727` §11.1: *"`job_kill` cancels a background job"*).
- **Problem:** the file that is supposed to hold every host fact omits a host surface the shipped text tells workers to use.
- **Impact:** a coordinator reading `runtime-note.md` for the escalation ladder will not find the surface the ladder ends with; the note's static list and the shipped text disagree.
- **Reproduction:** `Select-String 'job_kill' runtime-note.md` → no hits; `Select-String 'job_kill' docs/host-adaptation.json` → two hits.
- **Recommendation:** add `job_kill` to the coordinator surface list in `runtime-note.md:217` (it sits with `wait_agent`/`list_agents`/`interrupt_agent`), and add it to the live-registry list it mirrors.

### N2 — Non-blocking — the craft port rules are literals while the script's comments name six files it never reads

- **Location:** `check-policy-sync.ps1:20`, `:95-229` (the rules), `:98-104` (the "Sources" comment).
- **Evidence:** the comment lists `.agents\decisions\2026-11-25-craft-skills-port.md`, `.agents\tmp\craft-port.ps1`, `.agents\tmp\port-developer.ps1`, `.agents\tmp\..\..\.tmp-craft-port\port-shared.ps1`, `.agents\reports\lazible-jcode-craft-skills.md`, `.agents\reports\lazible-jcode-craft-port-verifier.md` as *"Sources, all inside this repo's .agents folder"*; the 11 path rules and 14 phrase rules are hardcoded at `:95-229`; a grep for those file names in the script returns only the comment lines.
- **Problem:** the decision the checker enforces is frozen as text in the tool; the document that records the decision is decorative.
- **Impact:** if the port decision changes, the checker's table does not follow it, and nothing says so — the checker would keep passing the old transform.
- **Reproduction:** `Select-String 'craft-port|craft-skills-port|port-developer|port-shared' check-policy-sync.ps1` → `:20`, `:98-104`, `:142` (comments) and nothing else.
- **Recommendation:** either load the rules from the decision file at run time (making the comment true) or reword the comment to say the rules are inlined copies of that decision, with the decision's hash recorded next to them.

### N3 — Non-blocking — the `baseline-349d065` copy is a snapshot with no consumer

- **Location:** `D:\project\.agents\tools\baseline-349d065\` vs. `check-policy-sync.ps1:33`.
- **Evidence:** the checker references no baseline (`Select-String 'baseline'` → 0 hits); the three files differ from the live canonical (§4.4 table: overlay 33,490 → 33,180 B, swarm-prompt 5,999 → 5,959 B, SKILL 37,091 → 36,573 B); the copy is not in git (`git -C …\baseline-349d065 rev-parse` → fatal: not a git repository).
- **Problem:** a frozen copy of an older canonical sits next to the guard while the guard compares against the moving one.
- **Impact:** a reader may assume the guard is pinned to the baseline; it is not. The copy is also one more unversioned artifact under `D:\project\.agents`.
- **Reproduction:** the hashes in §4.4.
- **Recommendation:** either delete it, or use it — the guard could compare against a pinned baseline and treat the live canonical as the thing that must be re-baselined deliberately.

### N4 — Non-blocking — the guard's verdict depends on the canonical's working tree, not on a pinned revision

- **Location:** `check-policy-sync.ps1:33` (`$Canonical = 'D:\project\lazible-jcode'`), and the per-pair hashing of the canonical files.
- **Evidence:** the canonical is currently clean (`git status --porcelain` → empty, HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`), so today's verdict is reproducible; the comparison itself is over whatever is in the working tree.
- **Problem:** an uncommitted edit in the canonical is indistinguishable from a committed change.
- **Impact:** a dirty canonical can produce a "drift" report that no commit explains, or mask a real divergence.
- **Reproduction:** the hash inputs are the files on disk; the script never calls git.
- **Recommendation:** have the guard read the canonical's commit and refuse to compare against a dirty tree (or record the tree hash it compared).

### O1 — Out of scope — mojibake in `docs/host-adaptation.md`

`docs/host-adaptation.md` contains the byte sequence `e9 88 a5 3f` (an em dash encoded as UTF-8, followed by `?`) at **four** places: `:1` (title), `:5`, `:6`, `:7` (the three file bullets). Requirement **R-E1** names this defect and names line 1 only; the three further occurrences are reported here for that lane's benefit. This lane owns the record's fidelity, not the file's encoding, and did not fix anything.

---

## 6. Target-list coverage

| Target-list item | Coverage |
|---|---|
| 1. `check-policy-sync.ps1` — what it reads, how it splits sections, what it compares against, what it asserts, what Refresh writes, missing-canonical behaviour | **Covered.** Read in full (587 lines): params `:30-39`, text/hash helpers `:49-63`, port rules `:95-229`, policy pairs `:233-237`, craft pairs `:239-249`, `Split-Sections` `:293-313`, `Section-Hash` `:317-322`, `Compare-Sections` `:325-339`, record load `:343-354`, the policy loop `:366-452` (failure messages at `:390`, `:400`, `:405`, `:410`, `:423`), the Refresh writer `:430-446` and `:456-500`, the craft loop `:513-574`, summary and exit `:576-587`. Exercised: clean run, missing canonical (variant E), record missing (variant C), stale hash (variant B), unrecorded difference (variant D), structural change (variant A). |
| 2. `docs/host-adaptation.json` — the full record | **Covered.** All 24 entries, all six fields; every `surfaces` member located by line; reasons read for the ten entries that matter to M1. |
| 3. `docs/host-adaptation.md` — the prose claims about the guard and about "everything else stays byte-identical" | **Covered.** The whole file (100 lines). The generated table was parsed and compared row-by-row with the JSON (24/24 rows map; `reason` and `surfaces` strings identical). |
| 4. Three shipped bundle files vs. their three canonical counterparts — independent per-section hashes | **Covered.** Own splitter/hasher, applied to all six files; 48/48 record hashes reproduce; 107/107 unadapted sections byte-identical raw; no missing, extra or phantom sections. |
| 5. `runtime-note.md` and `index.js` — claims about the record and the provenance of the shipped text | **Covered.** `runtime-note.md` read in full (262 lines) plus a re-read of `:190-262`; `index.js` read `:1-40` (the scope limit) and grepped whole-file for `host-adaptation`/`canonical` (hits only at `:13`, `:18`, `:19`, `:69`). |

**Not covered (and why):**

- `-Mode Refresh` was never executed — the brief forbids it (it rewrites the record and the table). Its written output is therefore described from the source (`:456-500`) and from the code path I read (`:430-446`), not from a run.
- The **craft side** of the guard was not recomputed independently: my mutation trees deliberately omitted the five language craft files (out of this lane's read scope), so the nine `PASS swarm-craft-*` lines above are the checker's own output, not my verification of the port transform.
- Whether anything inside `test/**` or `docs/validation/**` invokes the guard: those paths are out of scope. Only tracked **file names** were listed; the only matches were `docs/validation/**` documents.
- `README.md` (out of scope) and `skills/swarm-engineering/languages/**` (out of scope) were not read.
- The runtime behaviour of the plugin — whether the adapted text is actually injected as intended — is a runtime question this lane cannot answer by reading; no GUI session was exercised.
- The mojibake's cause and fix are R-E1's; the three additional occurrences are reported, not diagnosed.

## 7. Mechanical checks run

| Check | Result |
|---|---|
| `-Mode Check` on the real tree | exit **0**; `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted`; `passed: 36 failed: 0 not comparable: 0` |
| Independent per-section hash recomputation (own implementation) | 24/24 `canonicalSha256` and 24/24 `bundleSha256` reproduce; 0 problems |
| Unadapted sections byte-identical | 107/107 raw-identical; 0 equal only after normalization |
| Heading-set equality, both sides | identical for all three files |
| Record ⇄ markdown table | 24 rows, 1:1, `reason`/`surfaces` strings identical |
| `surfaces` column vs. the passage and its reason | 8 rows list a surface named in neither; 2 rows omit surfaces the passage names; 10 rows empty |
| `job_kill` in `runtime-note.md` | 0 occurrences |
| `baseline` in the checker | 0 occurrences |
| `canonicalCommit` in the checker | 1 occurrence (`:469`, a literal) |
| `git ls-files` / `git grep` for the guard | no tracked checker, no tracked record, no invocation |
| `git status --porcelain`, canonical | empty (clean), HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` |
| `git -C D:\project\.agents rev-parse --is-inside-work-tree` | `fatal: not a git repository` |
| `e9 88 a5 3f` in `docs/host-adaptation.md` | 4 occurrences (`:1`, `:5`, `:6`, `:7`) |

**Which threshold ended the investigation:** the requirement-verdict threshold — every requirement (R-B1, R-B2, R-B3) carries a verdict with cited evidence, and every target-list item is covered. The 40-call budget was **not** the binding constraint; 30 tool calls were used, and the remaining budget went to mutation testing and to re-reading the checker's Refresh branch so that M1's "refresh cannot repair it" claim rests on the source rather than on memory.

**Findings:** 0 Blocking / 3 Material / 4 Non-blocking / 1 Out of scope. The guard works, fails loudly, and the record's enumerated properties are exactly right. What is not right is one column nobody checks (M1), one provenance field that is a literal (M2), and the fact that the whole guarantee lives outside version control (M3).
