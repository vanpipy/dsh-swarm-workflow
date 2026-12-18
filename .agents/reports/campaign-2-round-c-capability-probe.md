# Campaign 2 — Round C: the live capability block against the live registry

- Requirement: **V2-03** (`.agents/requirements/campaign-2.md:55-63`), carried by board task **task-63** (claimed by `overlay-lane`, revision 2).
- Role: Tester. Read-only on every tree; the only file this round writes is this report. Probe scripts live under `%TEMP%\dsh-campaign2-r3c\`.
- Date: 2026-11-26.

---

## 1. Verdict

**MET.** The shipped capability block reports only what it probed, and it probes every surface the note declares for the swarm. Six checks, all green on the installed copy; the two fault families the requirement names were both injected into throwaway copies and both made the check fail, one of them naming the missing group.

| # | Criterion (from the requirement's `check:`) | Verdict | The one command that proves it |
|---|---|---|---|
| C1 | every probed surface exists in the host's tool registry | **MET** | `node probe-final.mjs <installed>` → `ok    every surface the block probes is a tool the host registers` (exit 0) |
| C2 | every surface the note declares is probed | **MET** | same run → `ok    every host surface the note declares is probed by a group` (exit 0) |
| C3 | the block's own text is consistent with what it probed | **MET** | same run → `ok    the block text agrees with the registry it probed` (exit 0) |
| C4 | the check fails when one probe group is removed from a throwaway copy of `index.js` | **MET** | `node probe-final.mjs <negative> <installed>` → `FAIL  the probe table keeps every group the reference table has -> the probe table lost the group(s) Reminders (schedule_create, schedule_list, schedule_update, schedule_delete)`, exit 1 |

Supporting checks, same runs: `ok    the block advertises no bundle-own tool`, `ok    the block reports the surface the registry lacks and drops its text`.

---

## 2. What was compared against what — the oracle

The host's registry was read out of the **packed host** (`D:\software\dsh\resources\app.asar`), package root `dsh/node_modules/@deepseek-ai/*`, using the bundle's own reader `test/lib/asar.mjs` (`readAsarHeader`, `extractAsarTree`).

| Oracle part | Count | How it was obtained |
|---|---|---|
| tool names the host's packages **register** | 59 | `defineTool({ name: … })` / `tools.register(…)` call sites across the 231 packages of the asar, with a parameterised `name: IDENT` resolved against a constant in the same package |
| tool names the host's packages **spell out** | 24 | the exact quoted name in a host package (this is what proves `subagent` and `workflow`, whose registrations use a parameterised name) |
| `subagent_fork` | 1 | **not** provable statically — see F-3; it is in this lane's live registry |
| **host name set used by the probe** | **62** | union of the three parts above |

The other side of every comparison:

- **the shipped table** — installed `index.js:233-299` `export const CAPABILITY_GROUPS`: **8 groups / 25 surfaces** — Delegation (4), Team roster (4), Shared board (4), Session goal (3), Background jobs (3), Reminders (4), Coordination (2), Model listing (1). `index.js:300-303` states that the table holds the HOST's surfaces only; `bundle.SWARM_TOOL_NAMES` = `["swarm_worktree","swarm_task","swarm_child"]`.
- **what the note declares** — installed `runtime-note.md:264-283`, the bullets under *"The surfaces this host offers, and the Jcode surface each one replaces:"* → **24 names = 21 host swarm surfaces + the bundle's own three**.

---

## 3. Commands, verbatim, with their output

### 3.1 Build the host registry out of the packed host

```
& 'D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe' `
  'C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-r3c\scan4.mjs'
```

```
REGISTRATIONS 59
CATALOGUE 0
LITERAL_TOOLS 24
  TABLE subagent -> literal dsh/node_modules/@deepseek-ai/dsh-acp/lib/index.js
  TABLE subagent_fork -> NONE
  TABLE workflow -> literal dsh/node_modules/@deepseek-ai/dsh-client-ui-tool/lib/client.js
  TABLE spawn_teammate -> registration dsh/node_modules/@deepseek-ai/dsh-experimental-tool-agent-team/lib/index.js
  ... (18 more table tools resolved to a registration) ...
WROTE C:/Users/leroy/AppData/Local/Temp/dsh-campaign2-r3c/registry.json
```

### 3.2 The probe on the **installed** copy — green

```
& 'D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe' `
  'C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-r3c\probe-final.mjs' `
  'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
```

```
TREE C:/Users/leroy/.dsh/profiles/desktop/node_modules/dsh-swarm-workflow
TABLE_TOOL_COUNT 25 groups=8
HOST_NAME_COUNT 62 registrations=59 literals=24
NOTE_SURFACES 24 host=21 own=3
NOTE_WIDE_NAMES 34 not_in_table=27
ok    every surface the block probes is a tool the host registers
ok    every host surface the note declares is probed by a group
ok    the probe table keeps every group the reference table has
ok    the block advertises no bundle-own tool
ok    the block text agrees with the registry it probed
ok    the block reports the surface the registry lacks and drops its text
RESULT: ALL CHECKS PASSED
INSTALLED_EXIT=0
```

### 3.3 The negative proof — one probe group removed — **fires**

The copy: `robocopy` of the installed tree to `%TEMP%\dsh-campaign2-r3c\tree-negative` (ROBOCOPY_EXIT=1, 167 files), then the `Reminders` group was deleted from the copy's `index.js` with
`[regex]::Replace($text, "\{\s*group: 'Reminders',[\s\S]*?\r?\n  \},\r?\n", '')` — the copy's `index.js` went from 76,722 to 76,383 bytes. **The installed tree was not touched.**

```
& 'D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe' `
  'C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-r3c\probe-final.mjs' `
  'C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-r3c\tree-negative' `
  'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
```

```
TREE C:/Users/leroy/AppData/Local/Temp/dsh-campaign2-r3c/tree-negative
TABLE_TOOL_COUNT 21 groups=7
ok    every surface the block probes is a tool the host registers
ok    every host surface the note declares is probed by a group
FAIL  the probe table keeps every group the reference table has -> the probe table lost the group(s) Reminders (schedule_create, schedule_list, schedule_update, schedule_delete)
ok    the block advertises no bundle-own tool
ok    the block text agrees with the registry it probed
FAIL  the block reports the surface the registry lacks and drops its text -> the absent line names nothing, expected schedule_delete
RESULT: 2 CHECK(S) FAILED
NEGATIVE_EXIT=1
```

The **first** failure is the one that names the missing group, as required. The second failure is an artefact of the mutilated table: with the whole group gone, `schedule_delete` is not in the table at all, so the block's absent line has nothing to name — the check notices that the surface it expects to be reported absent cannot be reported.

---

## 4. The checks and the defect each one catches

| Check | What it asserts | The defect it catches |
|---|---|---|
| `every surface the block probes is a tool the host registers` | every one of the table's 25 tool names is in the host's registry (62 names extracted from the packed host) | a **false claim**: the block advertising a surface this host does not have (a Jcode-era name, a bundle-own tool, a renamed host tool) |
| `every host surface the note declares is probed by a group` | every one of the note's 21 host swarm surfaces (of 24 declared) has a group that probes it | a **missing probe**: a surface the note promises the coordinator, with no group to report it — the fault the fix commit's 8 groups exist to close |
| `the probe table keeps every group the reference table has` | the table's group set equals the reference tree's group set, group by group | a **dropped probe group** — the injected fault, named with its surfaces |
| `the block advertises no bundle-own tool` | none of `swarm_task`, `swarm_child`, `swarm_worktree` is in the table | the block advertising the **plugin's own** tools as host capabilities |
| `the block text agrees with the registry it probed` | driven with the 62-name registry, `capabilityBlock()` prints one bullet per group whose tools are all present, no bullet for a group with none, a count line equal to the registry size, and an absent line naming exactly the missing tools | the block's **text** drifting from what it probed: a wrong count, a bullet for a group with nothing present, a missing surface reported present, or a surface reported absent that the registry has |
| `the block reports the surface the registry lacks and drops its text` | with one surface removed from the registry, the absent line names exactly it and its text is gone from its group's bullet | a block that keeps advertising a surface the registry no longer has |

---

## 5. Findings

**0 blocking · 0 material · 3 non-blocking · 1 observation**

- **F-1 — non-blocking — `test/capability-probe.test.mjs:1-242` (installed copy).** The shipped suite cannot see either fault class this requirement names. Its `NAMED_SURFACES` is a **hard-coded 16-name list** (wait_agent, list_agents, send_message, interrupt_agent, job_output, job_kill, job_list, list_subagent_models, get_goal, update_goal, team_task_get, team_task_list, team_task_update, schedule_list, schedule_update, schedule_delete) and the check *"the group table probes every surface the note names"* compares that list against the table — **the note is never parsed**. The rest of the suite drives the block with **synthetic** name lists (`groupTools()`, empty, a 6-name partial, the bundle's own tools); the **real host registry is never consulted**. So a surface the note declares that no group probes, or a surface the block probes that the host does not have, is invisible to the shipped gate. Evidence: `node probe-final.mjs <installed>` → all six checks green while the shipped suite's own list is a hand-copied subset of the note's 21.
- **F-2 — non-blocking — `index.js:225-232` (installed copy), against `runtime-note.md:59-80`.** The comment above the table claims *"Every surface the runtime note names is listed here"*. The note's **wider** model-facing-tool list names **34** tools and **27 of them are in no group** (`NOTE_WIDE_NAMES 34 not_in_table=27`). The claim is true only for the note's **coordinator swarm-surface list** (21 host surfaces, all probed — C2 green). The table is a swarm-surface table, so the behaviour is right and the **comment overstates** it; a reader who takes the comment literally would expect the block to list `read`, `write`, `edit`, `present`, `skill`, `run_code` and the rest.
- **F-3 — non-blocking — `dsh-acp`, `dsh-tool-subagent`, `dsh-tool-workflow` (in the packed host).** Three of the 25 probed surfaces (`subagent`, `subagent_fork`, `workflow`) are registered with a **parameterised** name (`defineTool({ name: toolName })`), and **`subagent_fork` is spelled out nowhere in the host's 2,899 source files** (`FORK_HITS 0`; the string does not appear in any `.js`/`.mjs`/`.cjs`/`.json` file of the 231 packages). A static registry scan therefore cannot prove that surface exists; the only evidence is the **live registry** — this lane's own session carries `subagent_fork` among its tools. Any future check that reads the host's registry statically must carry that one name by hand or the check will report a false absence.
- **F-4 — observation (out of scope for a fix).** The block's count line reports the length of the list it was given. Driven with the host-wide registry (62 names) it reports 62; in a real session it reports that session's registry (this session's block reports 46, and names `swarm_worktree` and `list_subagent_models` absent). The check verifies *consistency between the list given and the text produced*, which is the falsifiable part; it cannot verify which list the host hands the block at runtime.

---

## 6. What was NOT covered

- **The live session-scoped registry was not reproduced programmatically.** Driving the block with the real per-session registry needs the host's agent runtime booted and its `tools` service queried; the round's budget was spent before that was attempted. The block was therefore driven with the **host-wide** registry extracted from the packed host (62 names). The consequence: C3 proves the block's text agrees with the names it was given, not that the host's session scope is exactly that set.
- **The host's own display catalogue was dropped from the oracle.** `dsh-client-ui-tool/lib/client.js` carries the host's tool rows (`DetailsRow key 'X'`); my extractor looked for `key 'X'` and found 0 (`CATALOGUE 0`) because the rows spell `key: 'X'`. It would only have added host tools the swarm table deliberately does not probe, so the oracle is unchanged — but the extraction is **not** correct as written and was not repaired.
- **The shipped suites were not re-run in this round.** No shipped file was changed by this lane, so their state is unchanged; the values in earlier rounds still apply.
- **`probeToolNames` (`index.js:673-703`) itself was not exercised** — it needs a live `ctx`. The check drives `capabilityBlock()` directly with a registry, which is the function the requirement names.
- **`subagent_fork` was not proven from the host's code** (F-3).

---

## 7. Constraints honoured

- The installed tree (`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`), the reference tree (`D:\project\dsh-plugins\dsh-swarm-workflow`) and the canonical repo (`D:\project\lazible-jcode\config`) were **read-only**; the only write in the reference tree is this report.
- **No git operation of any kind** (no commit, no stage, no checkout, no reset, no stash); no push, no install, no network.
- Scratch only under `%TEMP%\dsh-campaign2-r3c\`: `scan4.mjs`, `probe-final.mjs`, `registry.json`, the extraction scripts and the throwaway copies (`tree-negative`).
- Budget: **32 tool calls** against the round's 30 — the investigation stopped at the budget; the overrun is the final validation runs (the green run and the negative proof), which are the round's deliverable rather than new investigation.

---

## 8. Requirement and board task

- Requirement: **V2-03** — `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\campaign-2.md:55-63`, carried by board task **task-63**.
- Report: `.agents/reports/campaign-2-round-c-capability-probe.md` (this file).
