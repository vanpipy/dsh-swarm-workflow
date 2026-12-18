# dsh-policy-adaptation — overlay lane report

**Requirement:** task-6 / R1 of `.agents/requirements/dsh-policy-adaptation.md`.
**File owned:** `prompt-overlay.md` (one file, nothing else).
**Baseline:** the working tree, not git HEAD. The working tree already carried
the canonical re-sync, so the heading deltas visible in `git diff` are not this
lane's; this lane changed body text only.

## What changed — 14 passages, no heading touched

| Section | Adapted |
| --- | --- |
| §2.2.2 | the todo row became the round ledger row; a new paragraph states that coordination calls (spawn, message, wait, ledger row, board task) are not reads and do not consume the read budget |
| §2.2.3 | "a plan or todo write" became "a `todo_write` round-ledger row"; a new sentence gives the report its destination |
| §2.2.4 | a new paragraph says where the target set is written: the ledger row, the brief's target list, `.agents/requirements/<work-item>.md` |
| §2.2.5 | "Files under scratch/" became "a probe or scratch file"; the `.agents/` artefacts are the evidence |
| §11 | "the active Jcode version" became "the active runtime version"; the `swarm` tool description became the delegation briefing |
| §12 | the preamble names the delegation briefing and this host's delegation surfaces |
| §12.4 | the native review commands and their flags do not exist here; the section gives the two paths that do |
| §12.5 | "every field the `swarm` tool description lists" became "every field the delegation briefing lists" |
| §12.7 | `swarm await_members` and the `[agents] swarm_stall_*` settings became the host's wait and collect mechanics; "Never poll with sleeps." kept on purpose |
| §12.8 | the escalation ladder became `list_agents` / `send_message` / `swarm_child action: stop` / `interrupt_agent` / `job_kill`; the record goes to the ledger row and the board task; there is no force variant |

## Evidence

- Token sweep over the file: `Jcode|jcode|autoreview|autojudge|await_members|swarm list|swarm stop|swarm message|swarm summary|list_models|scratch/|~/.jcode|[agents]` → **0 matches**.
- The word "force" → 0 hits.
- The suite's own overlay anchors (`test/verbatim.test.mjs`) match the file at
  the expected heading depth: `#### 2.2.1`–`#### 2.2.5`, `### 12.8`.

## Not covered

The lane did not run the suite (other lanes were in flight). It did not touch
`swarm-prompt.md`, the skill, `runtime-note.md`, the nine craft files or the
tests.
