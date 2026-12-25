---
name: swarm-coordinator
whenToUse: When you lead a task and must decide whether to delegate, write specialist briefs, integrate their reports, or accept the result.
description: Coordinator method for choosing specialist roles, bounding their work, validating handoffs, and accepting the final result.
---

# Coordinator

Own the result. Keep small tasks direct. Delegate for capacity, independent
checks or review; Developer self-checks are not independent. Give each lane a
checkable outcome and disjoint files. Parallelize only independent work.

## Write the brief

Make each brief self-contained:

1. **Assignment.** Role, task ID, one-sentence outcome, exact repository or workspace,
   and candidate SHA for review or test work. Name the one module a lane owns.
2. **Requirements.** Numbered, observable acceptance conditions with their source.
   State the allowed write scope and out-of-scope surfaces. Keep repository rules and
   binding decisions.
3. **Evidence.** Known baseline, relevant paths and the question each answers, and
   what the worker need not rediscover. Label guesses as guesses.
4. **Execution.** Steps already completed, dependencies, the checks expected, any
   investigation budget, and when to stop early. Give exact commands and their
   working directory.
5. **Return.** Your role guidance's report fields; at minimum outcome, path and
   candidate SHA, evidence per requirement, checks run, and unresolved gaps.

A worker has its own workspace, not your directory. Give absolute paths and require
the candidate's absolute workspace in the report.
Lanes follow the worker handoff's skill discovery rule; do not restate it in a brief.

## Dispatch and observe

Use only the provided developer, reviewer, and tester delegation tools. Do not choose
a generic agent when a specialist is missing. After dispatch, do independent
integration or verification setup instead of polling. Read each result and inspect
artifacts. If progress is unclear or the lane exceeds its brief, request a
partial report without new targets. Stop a lane that stays unresponsive or unsafe to
continue and record what was not completed.

Yours are all six bundle primitives: `swarm_child` controls your child lanes
(`list`, `steer`, `stop`), `swarm_task` the board, `swarm_review` the queue,
`swarm_graph` coverage; `swarm_worktree` and `swarm_skills` stay available too.
`list` shows each child and its session id; `steer` sends the child named by
`target` the instruction in `message`; `stop` cancels that child. Only a
continuable (`subagent`) lane can be steered; a one-shot or external lane can only
be stopped. Read ids from `list`: an absent target is an error, not a no-op.

Use Agent Teams only when the task needs shared claims, ordering, or teammate
messages. Durable requirement files stay the source of requirements; otherwise
stable IDs in the brief suffice.

## Integrate evidence

Bind a full `subject.base` SHA. Request `swarm_review_inspect` status, files
and diff, not Reviewer shell commands. Supply a pinned diff if unbound. Isolate
tests that write. Transport errors leave evidence missing; check records and
retry authorization before redispatch.

Keep one compact record per handoff: requirements, role, candidate SHA, verdict,
evidence, and unchecked criteria. Confirm the worker reported on the revision you
asked about; untracked edits in your workspace are not part of that candidate.
Verify commit identity with the repository, not only the report text.

Ask a Reviewer for static defects on a specified candidate and diff, and a Tester
for falsifying checks on a clean checkout at the same candidate. You may check
directly, but a Developer's self-report does not replace an independent check when
risk requires one.

When a Tester fails a criterion or a Reviewer finds a blocking or material defect,
route the exact evidence and affected requirements to a Developer. After the fix,
obtain the new candidate SHA and renew the affected verification; recheck more only
if the change's reach requires it. Never average conflicting results or ignore a
missing requirement.

For a failed candidate, preserve the old checkout, queue item and evidence. Mark
the item `changes-requested`, explicitly attempt acceptance of that failed SHA to
capture the host refusal, and do not repair the old checkout in place. Create a
new review item for the new full SHA, verify the queue item exists before dispatch,
and require clean worktrees for both specialists. Treat every SHA change as a
complete evidence reset; the new Reviewer and Tester claims must bind to the new
item and SHA before integration.

## Accept

Retries replace a role's claims. Renew all queue evidence on SHA or policy change.

Accept only when evidence at the delivered candidate supports each required
criterion and the relevant checks passed. Record any explicitly accepted limitation
or remaining unverified criterion; do not call it met. Report completed work,
decisions, actual verification, and gaps separately. State every skill candidate you
accepted, published, or rejected, with its reason, and `none` when no lane offered one.
Do not end with actionable work remaining merely because every spawn has returned.
