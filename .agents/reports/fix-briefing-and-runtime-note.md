# Fix: the delegation briefing and the runtime note (task-17 / F-11, F-23, F-25)

Lane: `briefing-lane`. Requirement source: `.agents/requirements/swarm-plugin-consistency-fixes.md`
(the durable copy wins over the chat brief). Cited as **task-17 / F-11**, **task-17 / F-23**,
**task-17 / F-25**.

Files changed: `swarm-prompt.md`, `runtime-note.md` (both in the bundle root). Nothing else was
written to the repository except this report. No git commit.

## 0. Verdicts

| Requirement | Verdict | Evidence |
|---|---|---|
| task-17 / F-11 — the preamble must not claim the briefing is always-on in every session | **met** | `swarm-prompt.md:2-5` rewritten; `Select-String -Pattern 'always-on\|always on\|in every session' swarm-prompt.md` → 0 hits |
| task-17 / F-23 — "Team Lead" defined once, in `runtime-note.md` | **met** | definition at `runtime-note.md:46-48`; `git grep -n 'Team Lead'` → 8 hits, of which exactly 1 is in the bundle's own voice (the definition), 7 are historical records in `docs/validation/**`; `swarm-prompt.md` → 0 hits |
| task-17 / F-25 — `job_kill` named in the note's surface list and in the coordinator's surface list, with an entry that says what it does | **met** | `runtime-note.md:71` (surface map) and `runtime-note.md:225` (coordinator list); both entries name the behaviour; `Select-String job_kill runtime-note.md` → :71, :225 |

One check in a Lead-owned test file is red because of my addition — §6 (e). The note is correct;
the test's host model is out of date. The decision and the two one-line fixes are the Lead's.

## 1. Every edit, with file:line and old → new wording

### E1 — `swarm-prompt.md:2-5` — the preamble (F-11) — **ADAPTATION**

Old:

```
This file IS the delegation briefing. The host composes it into the Coordinator's
prompt, so it is always-on context in every session, including worker sessions.
Keep it short.
```

New:

```
This file IS the delegation briefing. The host composes it into the Coordinator's
prompt only: a worker's view carries the host facts written for it, the policy
sections up to the worker cut, and the skill's worker sections, so this briefing
stays with the Coordinator.
Keep it short.
```

Why: the old sentence was false on this host — the worker branch never reads this file.
The adaptation record (`docs/host-adaptation.*`) is the Lead's; this passage needs an entry
there with the reason above (not edited by me).

### E2 — `swarm-prompt.md:32-33` — the role name (F-23) — **ADAPTATION**

Old: ``and `spawn_teammate` (a durable native teammate, which only the Team Lead``

New: ``and `spawn_teammate` (a durable native teammate, which only the Coordinator``

(the sentence continues `may call).` on the next line in both versions)

Why: one role, one name. The sentence now agrees with `swarm-prompt.md:27`
("Only the Coordinator delegates."). Needs an entry in the adaptation record.

### E3 — `runtime-note.md:46-48` — the role definition (F-23) — host note, not shipped policy

Old: *(the paragraph did not exist)*

New:

```
The root agent is the Coordinator. The host calls that same agent the Team Lead
in its own tool descriptions, so the two names are one role: the agent that owns
the team and the delegation.
```

Placed in the Host identity section, i.e. the block that renders for the coordinator, the
worker and the skill lanes (marker `<!-- swarm:note coordinator worker skill -->` at
`runtime-note.md:27`). This is the single place the fact is stated.

Rephrasing note: my first wording ended ``in its own tool descriptions for the native team,``.
That reused the phrase of the gated bullet at `runtime-note.md:222` and broke
`test/render-prompt.test.mjs:239` (`!coordMin.includes('the native team')`), whose comment at
`:248-251` explains that the gating checks assert on the gated bullet's *own* phrase. The
paragraph was reworded to drop "for the native team"; the check passes now (§6 e/f).

### E4 — `runtime-note.md:58` — the surface map (F-23)

Old: ``| `spawn_teammate` (a durable native teammate, and only the Team Lead may call it) |``

New: ``| `spawn_teammate` (a durable native teammate, and only the Coordinator may call it) |``

### E5 — `runtime-note.md:71` — the surface map row for `job_kill` (F-25)

New row, inserted after the `swarm summary` row (the table is ungated prose, no marker needed):

```
| no counterpart in the canonical text | `job_kill` — requests the cancellation of a running background job: it takes the job id and an optional reason, and the reason is recorded in the log and forwarded to the job. |
```

Why "no counterpart in the canonical text": the canonical (Jcode) text had no background-job
surface to map, so the row says that instead of inventing a mapping.

### E6 — `runtime-note.md:225` — the coordinator's surface list (F-25)

New bullet, directly after the `swarm_child` bullet:

```
- `job_kill` — requests the cancellation of a running background job: it takes the job id and an optional reason, and the reason is recorded in the log and forwarded to the job. No Jcode surface maps to it. <!-- swarm:requires job_kill -->
```

Why the marker: every other host surface in this list is gated on its tool (siblings at
`runtime-note.md:215-227`), and the marker is what makes the renderer drop the bullet on a
host without `job_kill` and name it in the withheld-surface line. Consequence for the test
model in §6 (e).

## 2. Every "Team Lead" occurrence in the bundle

`git grep -n 'Team Lead'` (tracked files) → 8 hits:

| file:line | what it is | what I did |
|---|---|---|
| `runtime-note.md:46` | the role definition (E3) | **kept** — this is the single place the fact is stated |
| `docs/validation/audit-rounds/AUDIT-CODE.md:256` | a table cell quoting the host API's own description of `createTask` ("Create one unowned pending task in the Team Lead log") | left alone |
| `docs/validation/audit-rounds/AUDIT-TEXT.md:53` | a table cell quoting the host API's description of `spawnTeammate` ("Create one named, continuable direct child of the Team Lead") | left alone |
| `docs/validation/audit-rounds/AUDIT.md:58` | a table cell quoting the host API's description of `interrupt_agent` ("Interrupt one teammate's current turn while preserving its pending inbox. Team Lead only.") | left alone |
| `docs/validation/audit-rounds/DESIGN-INVENTORY.md:148` | a bullet quoting the host API's description of `createTask` | left alone |
| `docs/validation/swarm-lab/decision-cli-multiple-files.md:4` | a dated lab record ("accepted by the human (Team Lead asked, user answered)") | left alone |
| `docs/validation/swarm-lab/decision-worktree-boundary.md:4` | a dated lab record, same wording | left alone |
| `docs/validation/swarm-lab/report-r9-primitives.md:4` | a dated lab record ("Executor: the Team Lead (\"lead\")") | left alone |

The seven `docs/validation/**` hits are historical records of past runs — four of them are
verbatim quotations of the host's own tool descriptions, three are dated lab outcomes.
Rewriting them would falsify the record, and shared constraint 3 forbids rewriting them.
The bundle's own voice now uses one name: `swarm-prompt.md` has 0 occurrences of "Team Lead"
(the role appears as "Coordinator" at `swarm-prompt.md:27`, `:32-33`), and `runtime-note.md` has
exactly 1 (the definition).

## 3. Where the role is defined now

`runtime-note.md:46-48`, in the Host identity section — the only place in the bundle where the
relationship between the two names is stated. Everywhere else the shipped text says
"Coordinator": `swarm-prompt.md:27`, `:32-33` (mine); `runtime-note.md:58`, `:209-211`
(mine / pre-existing); `prompt-overlay.md:431-436` (another lane's file, unchanged by me).

## 4. The `job_kill` entry

Two entries, both naming what the tool does (the requirement's check):

- `runtime-note.md:71` — surface map row (see E5).
- `runtime-note.md:225` — coordinator's surface list (see E6).

Entry text in both places: *requests the cancellation of a running background job: it takes the
job id and an optional reason, and the reason is recorded in the log and forwarded to the job.*

The note now agrees with the adaptation record, which lists `job_kill` as a host surface at
`docs/host-adaptation.json:118` and `:227`.

## 5. The factual sources in `index.js` behind each sentence I wrote

`index.js` was read only; not edited.

- *"The host composes it into the Coordinator's prompt only"* → `index.js:1516-1524`: the
  coordinator branch is the only one that passes `brief: readText(SWARM_BRIEF)`; the other
  branch calls `composeWorkerPrompt`, which never reads the briefing.
- *"a worker's view carries the host facts written for it, the policy sections up to the worker
  cut, and the skill's worker sections"* → `index.js:542-556` `composeWorkerPrompt` =
  `noteBlocks('worker')` + `extractUntil(overlay, WORKER_OVERLAY_CUT)` + `WORKER_SKILL_SECTIONS`;
  the note's worker blocks are the ones between the `<!-- swarm:note ... -->` markers
  (`runtime-note.md:27` coordinator+worker+skill, `:229` worker, and the worker-skill block).
- *"so this briefing stays with the Coordinator"* → `index.js:536-538`, the doc comment:
  "The Coordinator's operating manual and the delegation briefing stay with the Coordinator."
- *the role definition (E3)* → the host's own tool descriptions name the same root agent two
  ways (`spawn_teammate`: "Only the Team Lead may call it"; `interrupt_agent`: "Team Lead
  only."), which is why the two names are one role rather than two roles.
- *the `job_kill` description* → the host tool's own description: "Request cancellation of a
  running background job. Optional reason is recorded in the log and forwarded to the job."
  (my wording keeps the job id and the reason; it describes the same behaviour).

## 6. The checks I ran, with their actual output

**(a) the false claim is gone from the shipped briefing**

```
Select-String -Path swarm-prompt.md -Pattern 'always-on|always on|in every session'
→ 0 hits
```

**(b) the role names**

```
git grep -n 'Team Lead'
→ docs/validation/audit-rounds/AUDIT-CODE.md:256
→ docs/validation/audit-rounds/AUDIT-TEXT.md:53
→ docs/validation/audit-rounds/AUDIT.md:58
→ docs/validation/audit-rounds/DESIGN-INVENTORY.md:148
→ docs/validation/swarm-lab/decision-cli-multiple-files.md:4
→ docs/validation/swarm-lab/decision-worktree-boundary.md:4
→ docs/validation/swarm-lab/report-r9-primitives.md:4
→ runtime-note.md:46
```

**(c) `job_kill` in the note**

```
Select-String -Path runtime-note.md -Pattern 'job_kill'
→ 71: | no counterpart in the canonical text | `job_kill` — requests the cancellation …
→ 225: - `job_kill` — requests the cancellation of a running background job … <!-- swarm:requires job_kill -->
```

**(d) `node --test test/verbatim.test.mjs`** → `exit=0`, `ALL CHECKS PASSED`

```
ℹ fail 0
✔ test\verbatim.test.mjs (56.7267ms)
```

**(e) `node --test test/render-prompt.test.mjs`** → `exit=1`, `1 CHECK(S) FAILED`

```
> FAIL  gating: a full host prints no absent-tool line
```

The failing assertion is `test/render-prompt.test.mjs:279` — `absentLine(coord) === ''`.
Cause: my `<!-- swarm:requires job_kill -->` marker names a surface that the test's host model
does not offer. The model (`test/render-prompt.test.mjs:44-52`, documented as "Every surface
this host offers, so no gated bullet is dropped") lists `subagent`, `subagent_fork`, `workflow`,
`spawn_teammate`, `send_message`, `interrupt_agent`, `list_agents`, `wait_agent`,
`team_task_create`, `team_task_get`, `team_task_list`, `team_task_update`, `create_goal`,
`get_goal`, `update_goal`, `todo_write`, `ask_user_question`, `schedule_create`, `skill`, plus
the plugin-registered `swarm_worktree`, `swarm_task`, `swarm_child`. `job_kill` is missing, so on
that "full host" the renderer treats it as withheld (`index.js:719-733` `referencedTools`
collects marker-named tools; `index.js:749-763` names the line when a named tool is absent).

The real host has `job_kill` (it is in this session's registry), so the note is right and the
test's model is out of date. Two one-line ways to close it:

- **the Lead's file** — add `'job_kill'` to `ALL` at `test/render-prompt.test.mjs:44-52`. The
  model's own comment says it lists every surface the host offers, so this corrects the model.
  (`'job_output'` is missing from the same list and is also a real host surface, though no note
  bullet references it, so it does not affect this check.)
- **my file** — drop the `<!-- swarm:requires job_kill -->` marker from `runtime-note.md:225`.
  Cost: `job_kill` would no longer be gated, so a host without it would still be shown the
  bullet, and the withheld-surface line would not name it.

I kept the marker — every sibling bullet in that list is gated, and the note states facts about
*this* host, which has the tool — and left the choice to the Lead, since `test/**` is the Lead's
scope. The other alternative (dropping the marker) is a one-token change in my file on request.

**(f) the first run of (e) had 2 failures.** The second one, `gating: the native team bullet is
gone on a minimal host` (`test/render-prompt.test.mjs:239`, `!coordMin.includes('the native
team')`), was caused by my first wording of the role definition (E3), which reused the gated
bullet's phrase at `runtime-note.md:222`. Rephrasing E3 fixed it; the current state is 1 failure.

**(g) encoding** (`.gitattributes` marks the bundle markdown `-text`, so LF only):

```
swarm-prompt.md  bytes=8347  bom=False  cr=0  lf=144  nonascii=0
runtime-note.md  bytes=19607 bom=False  cr=0  lf=268  nonascii=40   (the note's UTF-8 em dashes)
```

**(h) final diff**

```
git diff --stat -- swarm-prompt.md runtime-note.md
 runtime-note.md |  89 +++++++++++++++-----------
 swarm-prompt.md | 193 ++++++++++++++++++++++++++++++++++++++------------------
 2 files changed, 184 insertions(+), 98 deletions(-)
```

This diff is against `HEAD` and therefore also contains the earlier uncommitted port of
`swarm-prompt.md` (task-7): the pre-edit versions of both files were never committed, so the
diff cannot isolate this task's six edits. The six edits are listed with old → new wording in §1.

## 7. What I did not cover

- **I did not run the full suite** (`node test/run.mjs`) — the Lead runs it at acceptance, and
  other lanes were editing other files while I worked.
- **I did not edit** `test/**`, `index.js`, `prompt-overlay.md`, `skills/**`, `README.md` or
  `docs/host-adaptation.*` — the Lead's and the other lanes' scope.
- **The adaptation record does not yet contain my two `swarm-prompt.md` adaptations** (E1, E2).
  The old → new wording is in §1 for that purpose.
- **I did not check** whether `docs/host-adaptation.json` carries per-section hashes that need
  recomputing after my `swarm-prompt.md` edits.
- **I did not verify** the note against a live host registry beyond the tools visible in this
  session and the note's own statements.
- **Two observations outside my blocks**, reported not fixed:
  1. The coordinator's surface list (`runtime-note.md:215-227`) has no `job_output` bullet, although
     the surface map names `job_output` at `runtime-note.md:70` and the host has the tool. F-25
     named `job_kill` only, so I left the gap alone.
  2. `runtime-note.md:226` promises `swarm_worktree` while the note's "Live capabilities" section
     records `swarm_worktree` as absent from this session's registry. The two statements are about
     different registries (the plugin registers the tool itself — `docs/host-adaptation.json`), but
     a reader meets both in one file.
