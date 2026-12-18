# dsh-policy-adaptation — skill lane report

**Requirement:** task-8 / R3 of `.agents/requirements/dsh-policy-adaptation.md`.
**File owned:** `skills/swarm-engineering/swarm-engineering.md` (one file).
**Baseline:** the working tree, not git HEAD. The working tree already carried
a refreshed copy of the file (862 lines), so the heading deltas in `git diff`
(`### 2.3.1` → `#### 2.3.1`, `## 2.7` → `### 2.7`, the new `#### 2.7.3`) come
from that refresh, not from this lane.

## What changed — 13 passages, no heading touched

| Section | Adapted |
| --- | --- |
| Frontmatter | the description no longer names Jcode — the catalog line is host-visible |
| §1 Purpose | the `swarm` tool description became the delegation briefing and the surfaces a coordinator dispatches with |
| §2.3.3 | "a plan or todo write" became "a plan or a `todo_write` round-ledger row" |
| §2.3.5 | "Files under scratch/" became "a probe or scratch file"; the `.agents/` artefacts are the evidence |
| §2.4 | "A todo, a plan, or a scratch file" became "A ledger row, a plan, or a scratch file" |
| §8 | the requirement is carried by the board task the worker takes, with the durable copy under `.agents/requirements/<work-item>.md` |
| §10 | "the active Jcode version" became "the active runtime version" |
| §11 | `swarm await_members` became the host's wait and collect mechanics; the todo list became the `todo_write` round ledger |
| §11.1 | the ladder became `wait_agent` / `list_agents` / `send_message` / `swarm_child action: stop` / `interrupt_agent` / `job_kill`; a coordinator only ever stops workers it owns; there is no force variant, so the force bullet is gone |
| §12 | the requirement comes from the shared board (`team_task_get` and the task's `description`); the durable file wins a disagreement |
| §13 | the carrier is the shared board: `team_task_create` returns a task id, the `description` holds the requirement block, the worker cites `<task id>`, a requirement whose task cannot be read is `not demonstrated`, never `met`, and a lane that is not a team member reads the board read-only with `swarm_task` |
| §14 | no native review command exists here; the two paths this host supports; one independent verification run at acceptance |
| §14.1 | no end-of-turn trigger exists here in any mode; the headless, worker and background-job cases; both paths substitute for a Reviewer worker |

## Evidence

- Token sweep → **0 hits**; `details` → 0; `force` → 0; `scratch/` → 0;
  `.agents/` → 4 mentions, each naming the requirement set, the decisions or the
  lane reports as evidence.
- Headings: 79 before → 79 after, zero differences.
- The method numbers (45 / floor 20 / cap 45 / 20 / 2 per criterion) are
  unchanged. LF only, no BOM.

## Not covered

The lane did not run the suite and did not inspect the other shipped files or
the nine craft files. It flagged, and kept per the no-rename constraint, that
§14's title "Native Verification Surfaces" and §14.1's title now disagree with
their bodies.
