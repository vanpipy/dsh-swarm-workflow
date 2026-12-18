# dsh-policy-adaptation — briefing lane report

**Requirement:** task-7 / R2 of `.agents/requirements/dsh-policy-adaptation.md`.
**File owned:** `swarm-prompt.md` (one file, nothing else).
**Baseline:** the working tree, not git HEAD. The 110-line working-tree version
was itself uncommitted, so `git diff` against HEAD conflates the earlier
method update with this lane's port.

## What changed — 9 passages, no number touched

| Adapted |
| --- |
| The preamble: the file is the delegation briefing the host composes into the Coordinator's prompt; there is no override path here — the bundle markdown IS the shipped text |
| Model routing: `subagent` takes `provider` and `model` with `reasoning_effort`; `list_subagent_models` lists them; there is no session-wide setting and no list command |
| The review rule: no native review command here and no tool exposes one, so the change is reviewed in your own tree |
| "Only the root session may spawn agents" became "Only the Coordinator delegates", with `subagent` / `subagent_fork` / `workflow` / `spawn_teammate`; a worker lane does not spawn another generation |
| `label` became `description`; `phase` became the round, which is one `todo_write` row |
| The requirement carrier: `team_task_create` before dispatching, the requirement + `check:` + `source:` in the task's `description`, the brief names the task, the worker cites `<task id>`, and the durable copy is `.agents/requirements/<work-item>.md` |
| A new "Coordination is not reading." paragraph, with the host's wait and collect mechanics; no number changed |
| "Files under scratch/" became "a probe or scratch file"; the `.agents/` artefacts are the evidence |
| The ladder: `list_agents` / `swarm_child action: list` / `team_task_list`, `send_message` / `swarm_child action: steer`, `swarm_child action: stop` / `interrupt_agent` / `job_kill`; the force bullet is **deleted**, because no force variant exists here |

## Evidence

- A 27-pattern sweep (Jcode tokens, `[agents]`, `~/.jcode`, `root session`,
  `force`, `scratch/`, `label`, `details`, `DM`, `todo lane`, host name,
  `runtime-note`) → **0 hits**.
- All 17 named host surfaces are present; `swarm_worktree` is never promised.
- The eleven brief fields, "The criteria are also the lane's verification target
  set.", the three new brief fields sentence, and every number (45 / 5 per
  item / floor 20 / cap 45; 2 per criterion, cap 20; the 20-call lane budget;
  334 / 78% / 774 / 14) are unchanged.
- File hygiene: 8,237 B, 143 lines, LF only, no BOM, ASCII.

## Not covered

The lane did not run the full suite and did not touch the other shipped files,
the nine craft files, the tests or the adaptation record.
