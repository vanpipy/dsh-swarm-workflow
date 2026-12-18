# The host note is removed from the plugin, and every reference to it with it

Date: 2026-12-06
Work item: `host-note-removal`
Requirement of record: `.agents/requirements/host-note-removal.md` (HN-1…HN-5)
Supersedes: the adaptation-map line of `.agents/decisions/2026-12-06-docs-tree-removal.md`

## The user's order

On 2026-12-06 the user wrote: "移除 runtime-note.md 以及相关引用" — remove
`runtime-note.md` and the related references.

## What the note was

`runtime-note.md` was the plugin's own file, and the only shipped file that
carried markers. It was written in scope blocks
(`<!-- swarm:note coordinator worker skill -->`), it held the gating markers
(`<!-- swarm:requires subagent -->`) and the capability marker, and the plugin
composed it into all three prompts: the Coordinator's, the worker's, and the
registered skill bodies. It carried the host identity, the surface map, the
requirement handover, the verification path, the craft-file pointers and the
role statements for this host.

## The options, and the choice

| option | what it means | why it was not chosen |
| --- | --- | --- |
| keep the file, strip the markers | the host prose survives, the composition stops depending on it | the user named the file, not one of its mechanisms |
| move the host prose into the README | the facts stay, in the file the user reads | the README was just slimmed down; host runtime prose is not documentation |
| **remove the file and every reference to it** | **chosen** | — |

## What was removed, and why each removal follows from the file

| what | why it goes with the file |
| --- | --- |
| `runtime-note.md` (26,273 bytes) | the file the order names |
| `index.js`: `RUNTIME_NOTE`, `NOTE_MARKER`, `parseRuntimeNote`, `noteBlocks`, `resolveNote`, `CRAFT_TOKEN` | note-specific code. The general gating engine (`REQUIRE_MARKER`, `collapseMarkers`, `referencedTools`, the capability marker) stays: it is not note-specific, and it is now inert because no shipped file carries a marker. |
| the `note` input of `composeCoordinatorPrompt` and `composeWorkerPrompt`; the host blocks prefixed to the registered skill content; the note's entry in the skill re-registration stamp | each was a reading of the deleted file |
| `swarm-prompt.md`: the header comment's "a worker's view carries the host facts written for it", and "the live capability block in the runtime note decides whether you can call it" | the two passages that pointed at the file |
| `package.json`: the export entry, the `files` entry, and the description's "the map of every adaptation lives in runtime-note.md" | the file is not shipped and not exported any more |
| `.gitattributes`: the `-text` line for the note | the file is gone |
| `README.md`: the boundary row, the scope-block paragraphs, the composition bullets, the capability-block sentence, the Files row, the suite description, the adaptation-map sentence | every pointer at the file |
| the test suites that read the file | seven suites named it; the one whose subject was the file is deleted rather than rewritten into a test of nothing |

## What the composition is now

* **Coordinator prompt** — the global execution policy, the delegation
  briefing, and the live capability block appended.
* **Worker prompt** — the policy cut at the worker cut, the numbering note, the
  three skill sections a lane cannot infer from its assignment, and the live
  capability block appended.
* **Skill** — the skill file's own content; the catalog description keeps the
  host line, which now says the capability block names the live surfaces.

The capability block was never in the note's prose: it is generated from the
session's own tool registry, so removing the note did not remove it.

## The adaptation map

The deleted file held the surface map — the record of which passage of the
shipped text was adapted to this host and which host surface it replaces. Its
home is gone, so the map lives here now. The shipped text names the right-hand
column directly; this table is the record of the change, not a translation the
reader has to apply. It is not a list of what this session has: the live
capability block at the end of the prompt says which of these surfaces are
registered right now.

| The canonical text named | On this host |
| --- | --- |
| the `swarm` tool, its `spawn` and `launch` actions | `subagent` (a worker with its own context), `subagent_fork` (a worker that inherits this conversation), `workflow` (a scripted fan-out over many independent workers), `spawn_teammate` (a durable native teammate, and only the Coordinator may call it) |
| the lane `label` | the `description` of the `subagent` or `spawn_teammate` call |
| the lane `phase` | the round you are on: one row in `todo_write` per round |
| `model`, `[agents] swarm_model`, `swarm list_models`, `[agents] swarm_effort` | `subagent` takes `provider` and `model`, and `reasoning_effort`; `list_subagent_models` lists the providers and models this host can use; the host ships that listing, but a session registers it only when its tool bundle carries it, so the live capability block decides whether it can be called here; omitted values fall back to the child default. There is no session-wide swarm model setting and no `swarm list_models` command here. |
| `swarm await_members` | the host notifies you when a child finishes; `wait_agent` waits for the next teammate status, message or task change; `job_output` with `wait: true` collects a background job. Never poll with sleeps — that rule is unchanged. |
| `swarm list` | `list_agents` lists the durable teammates and their availability; `swarm_child` with `action: list` lists your own child lanes; `team_task_list`, or `swarm_task` with `action: list`, reads the shared board. The rule it carried — watch a lane instead of only waiting for it — holds unchanged. |
| `swarm message` | `send_message` addresses a native teammate by name and steers a running target at its nearest step boundary; `swarm_child` with `action: steer` addresses a child lane by its id. A successful send does not mean the recipient has processed it, so the rule against repeating a message that was ignored still holds. |
| `swarm stop` | `swarm_child` with `action: stop` stops a child lane; `interrupt_agent` interrupts a native teammate's turn and keeps its inbox. There is no force variant here, so the rule that force is reserved for a session this coordinator did not spawn has no counterpart: nothing on this host needs it. Stopping loses the unwritten remainder either way. |
| `swarm summary` | no counterpart here. `job_output` reads a background job's output and a native teammate's transcript lives on disk; neither reports a lane's recent tool calls directly. |
| no counterpart in the canonical text | `job_kill` — requests the cancellation of a running background job: it takes the job id and an optional reason, and the reason is recorded in the log and forwarded to the job. |
| `[agents] swarm_stall_after_secs`, `[agents] swarm_stall_nudge` | no such setting here. `wait_agent` with a timeout, then `interrupt_agent` or `swarm_child` with `stop`, is the stall path. |
| `/autoreview`, `/autojudge`, `/review`, `/judge`, `[autoreview] enabled`, `[autojudge] enabled` | no such command exists here and no tool exposes one to a model; the session flags have no counterpart either, so a flag that reads "enabled" can never mean a review ran. What this host does ship is a per-call authorization review, and the switch is the permission preset, not a flag. |
| the Jcode CLI (`jcode run`, `jcode ambient run-visible`) | no counterpart here: this host is DeepSeek Harness, and the bundle ships no headless-run command of its own. The sentences that name these describe another runtime's turn path — there is nothing for a lane to run, and no local turn path for an end-of-turn trigger to fire on. |
| the todo lane, its `details` field, the requirement id | the shared board: `team_task_create` returns a task id and the task `description` carries the requirement block. |
| the server-level swarm plan | the shared board plus the `todo_write` ledger. This host has no separate plan object. |
| `~/.jcode/swarm-prompt.md`, `./.jcode/swarm-prompt.md`, `config.toml` | no such path exists here. This bundle's markdown files are the shipped text, and the host's own settings live in the DSH profile. |
| the global execution policy injected by the harness | injected by this plugin. |

## What this costs, stated plainly

1. **The prompts lose every host fact the note carried** — the host identity,
   the requirement handover, the verification path, the craft-file pointers and
   the role statements. What survives in the prompt is the live capability
   block, generated from the session's own tool registry.
2. **The `swarm:requires` gating is gone.** The shipped text now names surfaces
   unconditionally, and a session that lacks one learns it only from the
   capability block's "Absent in this session" line, not from a bullet that was
   dropped. The gating engine remains in `index.js`; nothing feeds it.
3. **Nothing compares the shipped text with the canonical any more.** The map
   above records which passage was adapted, but no command compares the two
   sides. This cost was already incurred by the `docs/` removal; the note was
   where the map lived, and the map lives here now.
4. **The bundle's public API lost `parseRuntimeNote`.** The export existed only
   to parse the note's blocks; nothing in this repository used it except the
   shipped suite.
5. **A lane that loads a craft skill now reads the craft and nothing else.**
   The host blocks that used to sit in front of it are gone.

## What was deliberately not changed

* **The canonical source.** The bundle's `swarm-prompt.md` is already an
  adapted copy of `D:\project\lazible-jcode\config\swarm-prompt.md` — the two
  files differ — and the two passages that named the note were edited in the
  bundle's copy only. The canonical still names the note; landing the same two
  edits there is the user's call, with the Stage 2 landing points.
* **The corpus's historical records.** `.agents/reports/**`, the older
  requirement sets and `test/method-report.md` still name the note. They are
  records of what was true when they were written.
* **The shipped policy text.** `prompt-overlay.md` never named the note, so it
  is untouched.
* **The user's own prose in the briefing.** Only the two sentences that pointed
  at a file that no longer exists were touched; nothing else in the text moved.

## Recovery

The file is in the history, at the commit that preceded the removal:

```
git show 816cec6:runtime-note.md
```

`816cec6` is the `docs/` removal commit, the last one that carried the note.
