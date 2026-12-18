# Requirement set: DSH policy adaptation (thresholds / budgets / end event / verification phase)

Work item: `dsh-policy-adaptation`
Owner: lead (Team Lead)
Requester: user (m01261) — "结合 dsh 的机制 进行适合 dsh plugin 的改写工作"

## Context

The user's method lives in three shipped files (`prompt-overlay.md`, `swarm-prompt.md`,
`skills/swarm-engineering/swarm-engineering.md`). They were re-synced byte-for-byte from
the canonical `D:\project\lazible-jcode\config` on 2026-11-25, which brought the
**evidence-sufficiency mechanism** (§2.2.1 thresholds, §2.2.2 tool-call budgets, §2.2.3 the
end event, §2.2.4 bounded read phase, §2.2.5 bounded verification phase) into the plugin
verbatim.

The raw text is there. What is missing is the **adaptation**: the mechanism and the
orchestration manual still speak in Jcode surfaces (`swarm await_members`, `swarm list`,
`swarm stop`, `swarm message`, `swarm summary`, `swarm list_models`, `/autoreview`,
`/autojudge`, `/review`, `/judge`, `[agents] swarm_stall_*`, `[agents] swarm_model`,
`~/.jcode/...`, `jcode run`, `jcode ambient run-visible`, `scratch/`, the todo lane's
`details` field, the "server-level swarm plan") and in Jcode carriers (the todo lane as the
requirement carrier, a requirements file that does not exist here).

On this host none of those exist. The plugin composes that text into every prompt, so a
lane reading it is told to run commands that are not there and to look for carriers that
are not there.

## The mapping every lane uses (authoritative; do not re-invent)

| Canonical text names | On this host it is | Note |
| --- | --- | --- |
| the `swarm` tool, its `spawn`/`launch` actions | `subagent` (worker, own context), `subagent_fork` (inherits this conversation), `workflow` (scripted fan-out), `spawn_teammate` (durable native teammate; **Team Lead only**) | `spawn_teammate` is the only one a Lead may call |
| lane `label` | the `description` of the `subagent` / `spawn_teammate` call | |
| lane `phase` | the round: one `todo_write` row per round | |
| `model`, `agents.agents_model`, `[agents] swarm_model`, `swarm list_models`, `[agents] swarm_effort` | `subagent` takes `provider` and `model` plus `reasoning_effort`; `list_subagent_models` lists what is available; no session-wide swarm model setting exists | |
| `swarm await_members` | the host notifies the coordinator when a child finishes; `wait_agent` waits for the next teammate status, message or task change; `job_output` with `wait: true` collects a background job | never poll with sleeps |
| `swarm list` | `list_agents` (native teammates), `swarm_child` with `action: list` (own child lanes), `team_task_list` / `swarm_task` with `action: list` (shared board) | |
| `swarm message` | `send_message` (native teammate), `swarm_child` with `action: steer` (child lane) | a successful send does not mean the recipient processed it |
| `swarm stop` | `swarm_child` with `action: stop` (child lane), `interrupt_agent` (native teammate), `job_kill` (background job) | there is **no force variant** on this host |
| `swarm summary` | no counterpart; `job_output` and the on-disk transcript are the closest | state the absence |
| `[agents] swarm_stall_after_secs`, `[agents] swarm_stall_nudge` | `wait_agent` with a timeout, then `interrupt_agent` or `swarm_child` `action: stop` | |
| `/autoreview`, `/autojudge`, `/review`, `/judge`, `[autoreview] enabled`, `[autojudge] enabled` | none exist on this host and no tool exposes one | verification is: self-review in your own tree, or a Reviewer lane / native teammate |
| the Jcode CLI (`jcode run`, `jcode ambient run-visible`) | none | |
| the todo lane and its `details` field | the shared board: `team_task_create` returns a task id and the task `description` carries the requirement block | the worker cites `<task id>` |
| the server-level swarm plan | the shared board plus the `todo_write` round ledger | |
| `~/.jcode/swarm-prompt.md`, `./.jcode/swarm-prompt.md`, `config.toml` | none; this bundle's markdown files are the shipped text | |
| `scratch/` files | no such directory here | a probe or scratch file is neither a deliverable nor evidence; `.agents/` holds the requirement set, the decisions and the lane reports, and **those are evidence** |
| "the `swarm` tool description in `swarm-prompt.md`" | "the delegation briefing in `swarm-prompt.md`" | `swarm-prompt.md` keeps its file name and its role: it is the briefing the coordinator and the lanes read |
| the todo list as the ledger | `todo_write`, the round ledger: one row per round | |

### DSH-only carriers the adapted text may name

- Shared board: `team_task_create`, `team_task_get`, `team_task_list`, `team_task_update`,
  and `swarm_task` (`list` / `get` / `claim` / `complete` / `release`).
- Round ledger: `todo_write`.
- Work-item artefacts: `.agents/requirements/<work-item>.md`,
  `.agents/decisions/<YYYY-MM-DD>-<slug>.md`, `.agents/reports/<work-item>-<lane>.md`.
- Session goal: `create_goal` / `update_goal`. Open product decision: `ask_user_question`.
- Lane control: `wait_agent`, `list_agents`, `send_message`, `interrupt_agent`,
  `swarm_child` (`list` / `steer` / `stop`), `job_output`, `job_kill`.

### Constraints every lane obeys

1. **Do not renumber, rename, move or delete any heading.** `index.js` cuts the worker's
   share of the overlay at the exact heading `12. Swarm Orchestration` and cuts the
   worker's skill sections by the exact titles `8. Assignment and Reporting Contract`,
   `12. Requirement Matching`, `13. Requirement Handover`. A renamed heading silently
   drops content from the prompt.
2. **Keep the method.** The thresholds, the budgets (45 / 20 / 2-per-criterion, caps),
   the end event, the bounded read phase, the bounded verification phase, the brief
   contract, the three brief fields (Target list, Evidence budget, Stop condition), the
   lane-overrun ladder and the acceptance rules stay as they are. Only the surfaces and
   the carriers change.
3. **No host name in the shipped text.** The three shipped files must not contain the
   host's product name, the note's file name, or any Jcode surface name.
4. **Stay inside your owned file.** No other file, no other repo, no commit.

## Requirements

### R1 — The evidence-sufficiency mechanism in the overlay is host-correct
`prompt-overlay.md` §2.2.1–§2.2.5 must state the thresholds, the budgets, the end event,
the bounded read phase and the bounded verification phase in terms of this host's
surfaces and carriers, keeping their numbers and their force.
check: the five subsection headings and their order are unchanged; §2.2 contains no
Jcode surface token; the coordinator's read budget, the 20-call lane budget and the
2-per-criterion verification budget still appear; the coordination calls that are not
reads are named as such.
source: this file §R1 + the mapping table above.

### R2 — The delegation briefing is rewritten for this host
`swarm-prompt.md` must describe the delegation surfaces that exist here — `subagent`,
`subagent_fork`, `workflow`, `spawn_teammate` (Lead only), the shared board, the round
ledger, the lane-control calls — and must keep the brief contract, the three brief
fields, the coordinator's own read/tail bounds and the lane-overrun ladder.
check: no Jcode surface token survives; every DSH surface named is one this host
exposes; the phrase "A brief without a target list, an evidence budget, or a stop
condition is not ready to dispatch." is still there; the ladder is in DSH terms.
source: this file §R2.

### R3 — The skill's handover and verification sections match this host
`skills/swarm-engineering/swarm-engineering.md` §12 (Requirement Matching) and §13
(Requirement Handover) must name the shared board task as the requirement carrier and
`.agents/requirements/<work-item>.md` as the durable copy, with the citation rule
(`<task id>`) and the "not demonstrated, never met" rule intact. §11.1 (Stopping a Lane
That Overran Its Brief) and §14 (Native Verification Surfaces) must be in DSH terms: the
ladder names the lane-control calls that exist, and §14 states that this host has no
native review command and gives the two paths that do exist. The frontmatter description
must not say "Jcode Swarm workers".
check: §12/§13 name `team_task_*` and `.agents/requirements/`; the todo-`details` carrier
claim is gone; §14 states the absence of a native review command and names both paths;
the frontmatter keeps `name` and `description` and the description names no Jcode.
source: this file §R3.

### R4 — The runtime note is reconciled with the adapted state
`runtime-note.md` must stop claiming that the shipped text is byte-for-byte the
canonical; it must record that the shipped text is the user's method adapted to this
host, and point at the adaptation record. Its surface map keeps the no-counterpart rows
(Jcode CLI, the review commands, the `~/.jcode` override paths, the model-routing
settings) and states that the other rows are now named directly by the shipped text.
Its scope markers and its block structure must not change.
check: the note carries no byte-for-byte claim about the shipped text; it names the
adaptation record; the marker lines are unchanged; the plugin still composes three
views.
source: this file §R4.

### R5 — Every adaptation is recorded, and the deliberate divergence is guarded
`docs/host-adaptation.md` (new, tracked in the plugin repo) lists each adapted passage:
file, section title, the reason, and the SHA-256 of the adapted section text. A
machine-readable `docs/host-adaptation.json` carries the same entries for the checker.
The cross-repo checker must pass on the tree as it stands and must fail when a section
that is not listed changes, when a listed section's text changes without the record
being updated, and when a listed entry is stale.
check: the checker exits 0 on the tree; a seeded undocumented change exits 1 and names
the file and the section.
source: this file §R5.

### R6 — No Jcode surface survives in the composed policy
The three shipped policy files contain zero Jcode surface tokens. `runtime-note.md` may
name a Jcode surface only in its surface-map table or in its no-counterpart list.
`test/render-prompt.test.mjs` grows a check that enforces this over the composed views,
and the check is shown to discriminate.
check: the scan is green over the three files; a seeded Jcode token in a shipped file
fails the check.
source: this file §R6.

### R7 — The six suites still pass on both runtimes
`node test/run.mjs` → `ALL SUITES PASSED (6)` with the local service model, and again
with `DSH_CORDIS_MODULE` pointing at the real cordis extracted from the host's packed
`app.asar`.
check: both runs exit 0; the gating suite's scenarios A–I stay green under the host
runtime.
source: this file §R7.

## Out of scope

- The nine craft files: they are host-neutral and stay byte-identical.
- `index.js` behaviour: comments may be updated to describe the adapted state; no
  behaviour change.
- The `D:\project\lazible-jcode` config repo: not modified by this work item. The
  adaptation is host-specific and lives in the plugin; the record makes it portable.
- The host's own code (`D:\software\dsh\resources\app.asar`): read-only reference.
