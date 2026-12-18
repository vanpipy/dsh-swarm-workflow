# Round 4 - the coordination-surface exemption list gets a check (task-32)

Requirement: **task-32** (board task, revision 2, owner `skill-lane`); durable copy
`.agents/requirements/swarm-plugin-consistency-fixes.md` **F-24** - "the coordination-call
exemption list must name every delegation and coordination surface this host offers".
Audit finding: `.agents/reports/audit-fix-round.md` §3 **M-2** (the `job_list` gap).

## What changed

One file, one block: **`test/method.test.mjs:777-859`**, a new section
`--- 8. the coordination-call exemption list is complete ---` with five checks.

| Check (label as the suite prints it) | Line |
|---|---|
| `inventory: the policy states which coordination calls do not draw on the read budget` | `test/method.test.mjs:821` |
| `inventory: the runtime note lists the surfaces this host offers` | `test/method.test.mjs:828` |
| `inventory: the exemption list names every coordination surface the runtime note lists` | `test/method.test.mjs:833` |
| `inventory: the exemption list names no surface the runtime note does not list` | `test/method.test.mjs:839` |
| `inventory: every surface marker in the runtime note names a surface of its own bullet` | `test/method.test.mjs:849` |

The suite's own counter is untouched: `test/method.test.mjs:862` still prints
`SUITE CHECKS: ${checks}`, and the new checks are counted by the existing `check()`
helper (`test/method.test.mjs:258-269`). The file grew from 779 to 863 lines. No
existing check was removed, renamed or softened; the method suite goes from **166 to
171** checks, the whole suite from **636 to 641**.

## The invariant I implemented, and why it is the requirement's meaning

F-24 says the exemption list "must name **every** delegation and coordination surface
this host offers". A check cannot read this host's tool registry, so it needs a second
statement of what the host offers. The bundle has one: `runtime-note.md` is the
plugin's own prose about this runtime, and its coordinator section says so - "The
surfaces this host offers, and the Jcode surface each one replaces:" - followed by the
bullet list at `runtime-note.md:215-231`. So the host's own statement of its surfaces
is that list, and the requirement becomes a comparison between two documents the
bundle owns.

The invariant, in both directions:

1. **Every surface the runtime note's coordinator list names is named in
   `prompt-overlay.md` §2.2.2's exemption list.** This is F-24's own direction, and
   it is the direction M-2 broke: `job_list` was in the note's list and in the
   exemption list in no other place, so a lane that called `job_list` was charged
   1 tool call of its read budget for a call that draws on none.
2. **Every name in the exemption list is a surface the runtime note's list names.**
   The exemption paragraph says "none of them draws on the read budget", so every
   backticked name in it is a claim that this host offers that call. A name the note
   does not back is a call the policy exempts that does not exist - a policy that
   promises a budget exemption for a call no lane can make. One direction alone can
   be satisfied by a list that has drifted in the other direction, so both are
   checked.

The two lists therefore have to name the **same set**, which is what the board task's
check asks for ("must name every coordination surface this host offers, and the
runtime note's surface list must name the same set").

A third, smaller invariant holds the note's own annotation honest: a
`<!-- swarm:requires X -->` marker names the surface its bullet is about, so a marker
that points at a surface its own bullet does not list is a broken annotation. All
twelve markers in the coordinator list satisfy it today.

**What counts as a surface name.** `SURFACE_NAME = /^[a-z][a-z0-9_]*$/`
(`test/method.test.mjs:791`), applied to the backticked names. That rule is also what
keeps the note's *files* out of the comparison, which is the trap the brief warns
about: `.agents/` carries a dot, the craft skills carry hyphens
(`swarm-craft-shared`), and the note's file templates carry braces
(`{{swarm:shared}}`). None of them is a surface, and none of them is required in the
exemption list.

**The check holds the list to the requirement, not to a snapshot.** No list of 23
names is hard-coded. A surface added to both the note and the exemption list is
accepted; a surface added to one of them is caught; a name dropped from either is
caught. That is what lets the check keep holding after the next surface is added.

**How the two passages are located.** The exemption list is the paragraph of
`prompt-overlay.md` §2.2.2 that states "Coordination calls are not reads"
(`prompt-overlay.md:73-84`, the only occurrence in the file). The note's list is the
run of bullets that follows the line "The surfaces this host offers"
(`runtime-note.md:213`); a blank line between that line and the first bullet does
not end the list, the first line that is neither blank nor a bullet does. If either
anchor disappears the check **fails loudly** rather than passing vacuously - the two
"anchor exists" checks (`:821`, `:828`) exist for that reason.

## Verification

Node v24.21.0, run from the bundle root with
`$env:Path = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin;' + $env:Path`
(Node is not on PATH on this machine).

### The new check, in the live tree

```
> node test\method.test.mjs
ok    inventory: the policy states which coordination calls do not draw on the read budget
ok    inventory: the runtime note lists the surfaces this host offers
ok    inventory: the exemption list names every coordination surface the runtime note lists
ok    inventory: the exemption list names no surface the runtime note does not list
ok    inventory: every surface marker in the runtime note names a surface of its own bullet
SUITE CHECKS: 171
ALL CHECKS PASSED
```
exit code **0**.

### Discrimination proof (a check that passes whatever happens is not verification)

Throwaway copies under `$env:TEMP\dsh-campaign-fix-exempt\`, made with `robocopy`
excluding `.git`, `node_modules` and `.agents\reports`: `broken\` and `control\`. The
broken copy's `prompt-overlay.md` had exactly one name removed from the exemption
paragraph (`job_list`); nothing else was touched.

The broken copy's paragraph now reads:

```
`job_output` ,  `job_kill` ,  `todo_write` ,  `create_goal` ,
```

Broken copy:

```
> node test\method.test.mjs
FAIL  inventory: the exemption list names every coordination surface the runtime note lists -> the exemption list does not
not name job_list
ok    inventory: the exemption list names no surface the runtime note does not list
SUITE CHECKS: 171
1 CHECK(S) FAILED
```
exit code **1**.

Control copy (unchanged):

```
> node test\method.test.mjs
ok    inventory: the exemption list names every coordination surface the runtime note lists
ok    inventory: the exemption list names no surface the runtime note does not list
SUITE CHECKS: 171
ALL CHECKS PASSED
```
exit code **0**.

The check names the missing surface in the failure message, so the failure says which
one to put back.

### The whole suite and the drift guard, in the live tree

```
> node test\run.mjs
  render-prompt.test.mjs   153 checks
  method.test.mjs          171 checks
  swarm-tools.test.mjs     79 checks
  gating.test.mjs          81 checks
  verbatim.test.mjs        45 checks
  skill-stamp.test.mjs     108 checks
  encoding.test.mjs        4 checks
  7 test suites, 641 checks executed (the policy self-check is step 8 of 8 and prints its own counters)

ALL SUITES PASSED (8 suites, 641 checks)
```
exit code **0**.

```
> node tools\check-policy.mjs
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```
exit code **0**. The guard's `-Mode Refresh` was **not** run: the record is already
refreshed for the current `prompt-overlay.md`, and a proof copy that edits a passage
must never touch the live record.

### The live tree was not touched by the proof

SHA-256, after the proof ran:

```
live prompt-overlay.md     FAE9F18E3F5442435DD8858279507EB02E52720169C94C154C9DD54BE0210533
control prompt-overlay.md  FAE9F18E3F5442435DD8858279507EB02E52720169C94C154C9DD54BE0210533
broken prompt-overlay.md   C0D2D47273D6B13FC90F6882456F989C7D6EB366E9FF2B6056B4D1DF44AB0750
live method.test.mjs       59796308E30B8C9F66220E39949BAFD13C598244FF72A703B3F6E3FB3A0D8D8C
control method.test.mjs    59796308E30B8C9F66220E39949BAFD13C598244FF72A703B3F6E3FB3A0D8D8C
```

The live `prompt-overlay.md` still names `job_list` once (1 occurrence), and it is
byte-identical to the control copy's. The only file I edited in the bundle is
`test/method.test.mjs`. The scratch root (the two proof copies and the break script)
was deleted after the proof ran; the commands above are what reproduces it.

## A failure I hit, verbatim

The first run of the new check failed in the live tree - my parse, not the bundle's
text:

```
FAIL  inventory: the runtime note lists the surfaces this host offers -> the runtime note lists no surface
FAIL  inventory: the exemption list names every coordination surface the runtime note lists -> the runtime note lists
no surface
FAIL  inventory: the exemption list names no surface the runtime note does not list -> the exemption list names
subagent, subagent_fork, workflow, spawn_teammate, send_message, swarm_child, wait_agent, list_agents,
interrupt_agent, job_output, job_kill, job_list, todo_write, create_goal, get_goal, update_goal, ask_user_question,
swarm_task, swarm_worktree, team_task_create, team_task_get, team_task_list, team_task_update, which the runtime note
does not list
SUITE CHECKS: 171
3 CHECK(S) FAILED
```

Cause: `runtime-note.md:213` is the announcement and `runtime-note.md:215` is the
first bullet, with a **blank line** at `:214` in between; my loop stopped at the
blank line and collected no bullet. The fix skips blank lines and stops at the first
line that is neither blank nor a bullet (`test/method.test.mjs:810-817`). The lesson
worth keeping: a list that is announced on one line and starts on the next is not a
list that starts on the next line.

## What I deliberately did NOT change, and why

- **`prompt-overlay.md` and `runtime-note.md`** - the Lead owns both and has just
  edited them to add `job_list`. The check reads them; it does not change them.
- **`swarm-prompt.md`** - the Lead's file, and outside the frozen target list.
  See "targets I did not cover".
- **`test/gating.test.mjs` and `index.js`** - the other lane's files. The five new
  checks live in the method suite, where the inventory checks already are, so nothing
  had to move.
- **`test/run.mjs`** - it counts the suites and prints the total; it needed no
  change, and the counter moved on its own (636 -> 641).
- **`docs/host-adaptation.md` / `docs/host-adaptation.json`** - the Lead's. The
  adaptation record describes the policy files' sections; the exemption list's
  completeness is now held by a suite check, not by the record.
- **`tools/check-policy-sync.ps1`** and its `$HostSurfaces` literal - the Lead's
  file, and it is a different mechanism (it compares the policy files against the
  canonical). The guard does not know what the runtime note lists, so it cannot
  answer F-24; the suite now does.
- **The canonical repository `D:\project\lazible-jcode`** - read-only, never written.
- **`.agents/requirements/**` and `.agents/decisions/**`** - untouched; the
  requirement is cited as task-32, and the durable file is the Lead's to amend.
- **The guard's `-Mode Refresh`** - it writes the record, and the record is already
  current.

## Targets I did not cover

- **`swarm-prompt.md`'s delegation list.** The durable F-24 check names three
  sources: "every surface named in `swarm-prompt.md`'s delegation list **and** in
  `runtime-note.md`'s coordinator surface list appears in the exemption list". I
  implemented the two-document invariant the board task specifies (the exemption list
  against the runtime note's list), because `swarm-prompt.md` is outside my frozen
  target list and is the Lead's file. If the Lead wants the third source in the
  invariant, the change is one more read and one more set comparison in the same
  section - and it belongs in the same place, since the delegation list is the third
  statement of the same host surfaces.
- **The note's worker section** (`runtime-note.md:243-248`). It repeats three of the
  coordinator surfaces and names `skill`, a file, not a surface. It is not part of
  the coordinator list, so it is not part of the invariant. The `<!-- swarm:requires
  skill -->` marker there is therefore not checked by the marker check either.
- **The `<!-- swarm:requires X -->` markers outside the coordinator list** - the
  marker check reads the coordinator list's bullets only.
- **A surface this host adds at runtime.** The suite cannot read the live tool
  registry, so a surface that appears in the host but in neither document is
  invisible to this check. The closest thing in the bundle is the guard's
  `$HostSurfaces` literal (`tools/check-policy-sync.ps1:274-284`), which the audit
  used to find the M-2 gap; it is the Lead's file, and its 44 surfaces cover more
  than the coordination surfaces this requirement is about.
- **The exemption paragraph's wording.** The paragraph is located by its anchor
  phrase. A legitimate rewording makes the check fail loudly with
  "prompt-overlay.md no longer states that coordination calls are not reads" rather
  than pass silently - the failure is intended to be cheap to fix, but it is a
  failure.

## One file changed, and it is mine

`test/method.test.mjs` (+84 lines, five checks). Nothing else in the bundle was
touched by this lane.
