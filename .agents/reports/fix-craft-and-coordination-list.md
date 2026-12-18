# Round 5 text fixes — F-21, F-22, F-24

**Lane:** doc-lane (native teammate) · **Board task:** `task-18` · **Requirement set:**
`.agents/requirements/swarm-plugin-consistency-fixes.md` (blocks F-21, F-22, F-24)

## Verdicts

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| **task-18 / F-21** — `shared.md` must not tell the reader that "when the repository is not Python, these are the pieces to read" | **met** | `skills/swarm-engineering/shared.md:245-249` rewritten; grep for `not Python, these are the pieces` / `the repository is not Python` over `skills/swarm-engineering/` → **0 hits** |
| **task-18 / F-22** — every language file's §0 must carry the "a brief names the piece" example, with consistent section-sign style | **met** | `languages/rust.md:16-18` now carries the example; `languages/go.md:17` now uses `§6`; grep for `§6 of the` over `skills/swarm-engineering/` → **5 hits**, one per language file (`python.md:16`, `java.md:17`, `typescript.md:17`, `go.md:17`, `rust.md:17`) plus `developer.md:134` (not mine, see §5) |
| **task-18 / F-24** — the coordination-call exemption list must name every delegation and coordination surface this host offers | **met** | `prompt-overlay.md:73-83` rewritten; a mechanical cross-check of the surfaces named in `swarm-prompt.md:27-31` and `runtime-note.md:210-221` against the exemption passage → **20 surfaces checked, 0 missing** |

---

## 1. Every edit, with the exact old → new text

### 1.1 F-21 — `skills/swarm-engineering/shared.md:245-249` (section `## 4. The same piece in another stack`)

**Old (3 lines, was `shared.md:245-247`):**

```
The craft is the same in every language; the idiom is not. When the repository
is not Python, these are the pieces to read. A language that deserves its own
file gets one, under `languages/`.
```

**New (5 lines, now `shared.md:245-249`):**

```
The craft is the same in every language; the idiom is not. The pieces for the
language in play live in that language's own file under `languages/` — read the
one that matches the repository you are working in. A language that deserves
its own file gets one, under `languages/`. The paragraphs below carry the same
ground in brief, for the stacks they name.
```

Why: the old sentence pointed a non-Python repository at the shared file's
Python-flavoured paragraphs, which contradicts `shared.md:25-28` (five language
files ship) and `shared.md:297-298` ("the language file under `languages/`"
owns the idioms). The new sentence names the language piece for the language in
play; the last clause says what §4's paragraphs are still for (the stacks they
name, in brief). No `##` heading was added, removed or renumbered.

**Guard repair pair (literal, for the Phrases / PathRules / SharedRepairs tables):**

old: `When the repository\nis not Python, these are the pieces to read.`
new: `The pieces for the\nlanguage in play live in that language's own file under \`languages/\` — read the`

(the guard compares line-joined text; the pair above is the differing span of
the §4 lead-in. The unchanged surrounding sentences — "The craft is the same in
every language; the idiom is not." and "A language that deserves its own file
gets one, under `languages/`." — stay outside the pair.)

### 1.2 F-22 — `skills/swarm-engineering/languages/rust.md:14-19` (§0 body)

**Old (3 lines, was `rust.md:14-16`):**

```
the version floors they carry, and the traps this language has shipped. Read
the piece that matches what you are changing, before you change it. Everything
here is checkable: a rule you cannot check is advice, not guidance.
```

**New (6 lines, now `rust.md:14-19`, with a blank line before the new paragraph):**

```
the version floors they carry, and the traps this language has shipped.

Read the piece that matches what you are changing, before you change it. A
brief names the piece: "read §6 of the Rust craft before you touch the error
handling". Everything here is checkable: a rule you cannot check is advice, not
guidance.
```

Why: rust.md was the only language file whose §0 lacked the quoted brief
example. Rust's §6 is **"Errors and the Result type"** (`rust.md:70`), so the
example is true of this file — the same claim the four siblings make about
their §6 "Errors" sections. The wording follows `python.md:15-18` and
`java.md:16-19`; rust.md keeps its own final sentence ("Everything here is
checkable: a rule you cannot check is advice, not guidance.").

**Guard repair pair (literal):**

old: `the traps this language has shipped. Read\nthe piece that matches what you are changing, before you change it. Everything\nhere is checkable: a rule you cannot check is advice, not guidance.`
new: `the traps this language has shipped.\n\nRead the piece that matches what you are changing, before you change it. A\nbrief names the piece: "read §6 of the Rust craft before you touch the error\nhandling". Everything here is checkable: a rule you cannot check is advice, not\nguidance.`

### 1.3 F-22 — `skills/swarm-engineering/languages/go.md:17` (§0 body)

**Old (1 line):**

```
brief names the piece: "read section 6 of the Go craft before you touch the
```

**New (1 line):**

```
brief names the piece: "read §6 of the Go craft before you touch the
```

Why: the section sign was the only spelling difference left among the five
language files (python §6, java §6, typescript §6, rust §6 — now go §6).
Go's §6 is **"Errors"** (`go.md:71`), so the example stays true.

**Guard repair pair (literal):** old `read section 6 of the Go craft` → new
`read §6 of the Go craft`.

> **Scope note the Lead needs:** `languages/go.md` is **not** in the three-file
> ownership list of the brief (`shared.md`, `rust.md`, `prompt-overlay.md`), but
> F-22's check ("the section sign style must be consistent across the five
> files") and the brief's own guard instruction ("any deliberate change to
> shared.md, rust.md **or go.md** has to be declared as a documented repair")
> both name go.md, and no other lane owns it in the requirement set. The edit
> is one token. If the Lead wants it reverted, it is a single-token revert.

### 1.4 F-24 — `prompt-overlay.md:73-83` (section 2.2.2, the exemption passage)

**Old (6 lines, was `prompt-overlay.md:73-78`):**

```
**Coordination calls are not reads.**  Spawning a lane, messaging a lane,
waiting on a lane, and writing a ledger row or a board task do not consume the
read budget.  Those are  `subagent` ,  `spawn_teammate` ,  `send_message` ,
`swarm_child` ,  `wait_agent` ,  `job_output` ,  `todo_write`  and the shared
board's  `team_task_create` ; a delegated lane's own tool calls count against
that lane's budget, not the coordinator's.
```

**New (11 lines, now `prompt-overlay.md:73-83`):**

```
**Coordination calls are not reads.**  Spawning a lane, messaging a lane,
waiting on a lane, and writing a ledger row or a board task do not consume the
read budget.  On this host the delegation and coordination surfaces are the
following, and none of them draws on the read budget:  `subagent` ,
`subagent_fork` ,  `workflow` ,  `spawn_teammate` ,  `send_message` ,
`swarm_child` ,  `wait_agent` ,  `list_agents` ,  `interrupt_agent` ,
`job_output` ,  `job_kill` ,  `todo_write` ,  `create_goal` ,  `get_goal` ,
`update_goal` ,  `ask_user_question` ,  `swarm_task` ,  `swarm_worktree` ,  and
the shared board's  `team_task_create` ,  `team_task_get` ,  `team_task_list` ,
`team_task_update` ; a delegated lane's own tool calls count against that
lane's budget, not the coordinator's.
```

**Why this is an adaptation** (for the Lead's record in `docs/host-adaptation.md` / `.json`):
the canonical sentence names a fixed set of surfaces; on this host the
delegation and coordination surfaces are the ones the runtime note lists, and
the exemption list has to name all of them, or a lane reading the policy would
count `list_agents` or `job_kill` against its read budget. The sentence's
shape, its typographic convention (the canonical's `  `token` ,  ` spacing)
and the trailing clause ("a delegated lane's own tool calls count against that
lane's budget, not the coordinator's") are unchanged.

**Surfaces now covered (22):** `subagent`, `subagent_fork`, `workflow`,
`spawn_teammate`, `send_message`, `swarm_child`, `wait_agent`, `list_agents`,
`interrupt_agent`, `job_output`, `job_kill`, `todo_write`, `create_goal`,
`get_goal`, `update_goal`, `ask_user_question`, `swarm_task`, `swarm_worktree`,
`team_task_create`, `team_task_get`, `team_task_list`, `team_task_update`.

**Added (11):** `subagent_fork`, `workflow`, `interrupt_agent`, `list_agents`,
`swarm_task`, `job_kill`, `create_goal`, `get_goal`, `update_goal`,
`ask_user_question`, `swarm_worktree`, plus the board's `team_task_get`,
`team_task_list`, `team_task_update` — the last three were implied by "the
shared board's `team_task_create`" before and are now named.

---

## 2. The checks I ran, with their actual output

| Check | Command | Result |
| --- | --- | --- |
| F-24 surface coverage (mechanical) | PowerShell: extract every `` `token` `` from `swarm-prompt.md:27-31` and `runtime-note.md:210-221`, test each against the exemption passage `prompt-overlay.md:73-83` | `surfaces named in the two source lists: 20` / `missing from the exemption passage: NONE` |
| F-22 example present in all five language files | `grep "§6 of the\|read section 6 of the\|brief names the piece"` over `skills/swarm-engineering/languages/` | 5 files hit (python:16, java:17, typescript:17, go:17, rust:17); no `read section 6 of the` remains |
| F-21 stale sentence gone | `grep "not Python, these are the pieces\|the repository is not Python"` over `skills/swarm-engineering/` | 0 hits |
| Line endings / trailing whitespace | PowerShell byte scan of the 4 edited files | `shared.md bytes=14988 CR=0 trailingWS=0` · `rust.md bytes=11219 CR=0 trailingWS=0` · `go.md bytes=11760 CR=0 trailingWS=0` · `prompt-overlay.md bytes=34207 CR=0 trailingWS=0` |
| Craft suite | `node test/method.test.mjs` (Node v24.21.0) | `ALL CHECKS PASSED`, exit 0 (144 checks, incl. `craft: shared section 4 carries the other stacks` and the host-neutrality checks for all nine craft files) |
| Verbatim suite | `node test/verbatim.test.mjs` | `ALL CHECKS PASSED`, exit 0 — incl. `prompt-overlay.md: keeps the tool-call budgets`, `prompt-overlay.md: names no Jcode surface`, `prompt-overlay.md: no plugin marker` |
| Working tree | `git status --porcelain` | ` M prompt-overlay.md`, ` M skills/swarm-engineering/shared.md`, ` M skills/swarm-engineering/languages/rust.md`, ` M skills/swarm-engineering/languages/go.md` are **mine**; `README.md`, `index.js`, `runtime-note.md`, `skills/swarm-engineering/{developer,tester,swarm-engineering}.md`, `swarm-prompt.md`, `test/{gating,method,render-prompt,verbatim}.test.mjs`, `test/method-report.md` are **other lanes'** (previous rounds / concurrent work); `?? .agents/`, `?? docs/host-adaptation.{md,json}` untracked |

No git write operation was run. No file outside the four listed above was
modified by this lane.

---

## 3. Canonical parity — the three craft edits are deliberate divergences

A grep of the canonical (`D:\project\lazible-jcode\config`) for the same
example found it in only three of the canonical craft copies:

- `lazible-jcode\config\skills\swarm-craft-python\SKILL.md:15` — "brief names the piece: "read §6 of the Python craft…"
- `lazible-jcode\config\skills\swarm-craft-java\SKILL.md:16` — "brief names the piece: "read §6 of the Java craft…"
- `lazible-jcode\config\skills\swarm-craft-go\SKILL.md:16` — "brief names the piece: "read **section 6** of the Go craft…"

The canonical's `swarm-craft-rust` and `swarm-craft-typescript` copies carry no
such example. So all three of my craft edits (shared.md, rust.md, go.md) move
the bundle **away** from the canonical on purpose — the bundle's own text was
wrong — and each one needs its own repair rule in the guard's tables. The
canonical repository was not modified.

---

## 4. What I did not check

- `node test/run.mjs` (the full suite) — not run: other lanes were editing
  other files during this round, and the brief excludes it as acceptance.
- The drift guard (`tools/check-policy-sync.ps1`) — not run and not modified;
  the guard lane owns the repair rules this report's pairs feed.
- `docs/host-adaptation.md` / `.json` — not touched; the Lead refreshes the
  record for the F-24 adaptation.
- The composed prompt was not observed in a live session: the F-24 passage was
  checked as source text and against the surface lists, not rendered.
- No check was added for F-21/F-22/F-24: test files belong to another lane.

---

## 5. Found but not fixed (out of this lane's scope)

1. `skills/swarm-engineering/developer.md:134` — "* A brief names the language
   file and the piece: "read §6 of the Python craft …"". Still names Python as
   the example. Harmless as an example, but the shared craft now says "the
   language in play", and the four sibling language files each name their own
   language. Not mine this round (developer.md was the previous round's file).
2. `skills/swarm-engineering/languages/typescript.md:16-17` — carries the same
   example in the colon form ("Read the piece that matches what you are
   changing, before you change it: "read\n§6 of the TypeScript craft before you
   touch the error handling"."), not the "A brief names the piece:" form the
   other four use, and the quote wraps between "read" and "§6". **A generalized
   check must match the quoted example, not the literal phrase "A brief names
   the piece" and not the literal string "read §6 of the"** — either would fail
   typescript.md, whose shape is the canonical's own (the canonical's
   `swarm-craft-typescript` copy has no "brief names the piece" phrase either).
   Left deliberately unchanged: it is the canonical's shape, and F-22 asks for
   the *example*, not for one phrasing.
3. `test/method.test.mjs:451-456` — the §0 check still runs against the python
   file alone ("the suite checks all five, not Python alone" is the test
   lane's work). My rust.md and go.md edits would satisfy a check of the same
   shape for all five: §0 carries the "brief names the piece" example, a
   `/§\d+/` match, `**process**`, `**shared pieces**`, `**idioms**` and
   `../shared.md`.
4. `prompt-overlay.md` §12.7–§12.8 name `interrupt_agent`, `list_agents` and
   `job_kill` in the escalation ladder — those were the surfaces this
   requirement flagged, and the exemption list now covers them; no other
   section of the policy lists coordination surfaces.
