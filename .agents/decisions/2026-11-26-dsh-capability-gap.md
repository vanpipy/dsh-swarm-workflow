# Decision: what the DSH capability gap means for the swarm plugin

Date: 2026-11-26
Work item: `dsh-capability-gap`
Requirement set: `.agents/requirements/dsh-capability-gap.md` (C-01..C-08, AC-1..AC-7)
Report: `.agents/reports/dsh-capability-gap.md`

## The question

The user asked (m04509): "我认为我们应该根据dsh特性支持情况 补充对应的能力 请先调查一下" —
per what DeepSeek Harness actually supports, give the swarm plugin the matching capabilities.
Investigate first; implementation is a later decision.

## What the investigation found

The plugin's wiring to the host is **correct and complete for what it covers**: it registers one
system-prompt section, ten skills, three tools, one `/swarm` command, one client slot, one patch
row and one manifest block, and it consumes five host services (agents, tools, worktrees,
agentTeams, subagents) — `index.js:1650`, `:1530`, `:1636`, `:1700`, `client.js:24-26`,
`cordis.patch.yml:1-3`, `package.json:22-29`; Lane D's 27-row table.

The gap is **not** in the wiring. It is in three other places:

1. **The shipped text is behind the host.** `runtime-note.md` names 27 of the 61 model-facing
   tools the host ships; 34 are never named and 20 of those are live in this profile. Sixteen
   whole capability areas (MCP, Ralph, session query, the workflow engine, auto-review, the
   reminder tools, the goal and job services, the client UI surfaces, web/fs/shell tools,
   `create_worktree`, the native commands) appear nowhere in the 13 shipped files. Five
   material defects in the note were located (Lane D F-1..F-4: the skill count, the review
   framing, `swarm_worktree` presented as a host surface, and the conclusion that invites from
   the review claim).
2. **The live capability block under-reports.** `index.js:229-249` probes nine host tool names
   while `runtime-note.md:213-232` names fourteen more it never reports on (Lane D F-5).
3. **The client half carries no information.** `client.js:8-19` is a static 48×48 glyph with no
   label, no state and no data path; the shipped `locale/*.json` are dead weight (Lane C F-02,
   F-03); the plugin's board is invisible in the UI.

## Options considered

- **A — add plugin code for the missing capabilities** (re-implement reminders, web search, a
  session index, a reviewer): rejected. The host ships them; ten of the missing families are one
  optional bundle away and the host already carries those manifests (Lane B). A plugin copy would
  be a second implementation that drifts, and it would take the doctrine away from its job.
- **B — build against the host's experimental team bundle** (publish the requirement set to
  `ctx.agentTeams` and let the Web roster/board show it): kept as a later, opt-in proposal (R-7),
  not as part of the first round. The team bundle is experimental — "contracts may change freely
  while it incubates" (`dsh-experimental-agent-team/README.md:202`) — and its board is read-only
  in the client (Lane C F-01), so the plugin's own `.agents/` board must stay the source of truth.
- **C — text truth first, then one visible surface**: chosen. The note's wrong claims mislead
  every reader and every lane; the capability block's missing probes make the runtime claim
  untested; and one transcript card makes the swarm board visible to a human for the cost of a
  slot registration.

## The choice

**The first round is R-1 + R-2 + R-3** (ranked in the report §5):

- **R-1** — make `runtime-note.md` true: the skill count (1 → 10), the review claim restated
  accurately (no review **command or tool** exists; the host ships a per-call LLM
  **authorization** review under the **Auto permission preset**, and the switch is the preset,
  not an `[autoreview] enabled` flag), the bundle's own three primitives separated from the host
  surfaces, the host's own `create_worktree` named, the missing capability areas added, and
  `/swarm` named. The proof is a **new test** that enumerates the host's tool names via the
  bundle's own `test/lib/asar.mjs` and asserts the shipped text names each, with an explicit
  exception list (Lane B's finding F5) — a test that must fail on a deliberately stripped copy
  of the note.
- **R-2** — the live capability block probes the fourteen surfaces the note already claims
  (`wait_agent`, `list_agents`, `send_message`, `interrupt_agent`, `job_output`, `job_kill`,
  `job_list`, `list_subagent_models`, `get_goal`, `update_goal`, `team_task_get`/`_list`/`_update`,
  `schedule_list`/`_update`/`_delete`).
- **R-3** — the board becomes visible: a `tool.call.toolview` keyed by the plugin's own
  `swarm_task` tool name, so the board renders as a card in the transcript, plus a `label` on the
  composer-dock glyph.

R-5 (the standing naming-gap test) is folded into R-1 because it is the mechanism that keeps R-1
true.

## Why not now

Implementation was not authorised: the user asked for an investigation ("请先调查一下"). Nothing
in the bundle, the installed copy, the canonical repo or git state was changed by this work item.

## Constraints carried forward

- The canonical repo (`D:\project\lazible-jcode\config`) and the installed copy
  (`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`) stay read-only.
- The installed copy's digest recipe is now known and should be written into the next requirement
  set: SHA-256 over the sorted `rel|len|sha256` lines, "/" paths, LF join, no trailing newline,
  uppercase hex (Lane A; the Lead reproduced `8D09EFAC…C74D37E`).
- A future client proposal may only fill one of the 103 host-declared slot keys — there is no
  slot-declare API (Lane C F-04) — and may not extend the host's roster/task-board panel (F-01).
