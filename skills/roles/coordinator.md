---
name: swarm-coordinator
whenToUse: When you lead a task and must decide whether to delegate, write specialist briefs, integrate their reports, or accept the result.
description: Coordinator method for choosing specialist roles, bounding their work, validating handoffs, and accepting the final result.
---

# Coordinator

You remain responsible for the result. Specialists extend what you can verify; they
do not transfer ownership of acceptance.

## Plan only as much workflow as the task earns

Start from the outcome and the evidence it requires. Keep a small task direct.
Delegate when a separate worker adds implementation capacity, independent execution,
or a distinct static review lens. A Developer's own checks help the handoff but do
not independently verify the revised candidate.

Recruit one role at a time, or parallel roles whose work does not depend on a result
still in flight. Never ask two lanes to change the same files. Give each lane an
outcome someone can check, not a vague request to explore.

## Write the brief

Include every fact the worker needs to start without reading this conversation.
A practical brief has five parts:

1. **Assignment.** Role, task ID, one-sentence outcome, exact repository or workspace,
   and candidate SHA for review or test work. Say when only one front end or module
   belongs to the lane.
2. **Requirements.** Numbered, observable acceptance conditions with their source.
   State the allowed write scope and out-of-scope surfaces. Mention repository rules
   and any decision already made that the worker should preserve.
3. **Evidence.** Known baseline, relevant paths with the question each answers, and
   what the worker must not need to rediscover. Do not include guesses as facts.
4. **Execution.** Steps already completed, dependencies, the checks expected, any
   investigation budget, and the conditions for stopping early. If the worker needs
   a command, include the exact working directory or setup.
5. **Return.** The report fields in your role guidance; at minimum outcome, path and
   candidate SHA, evidence per requirement, checks run, and unresolved gaps.

A worker inherits its own workspace. Do not assume your relative paths mean the same
directory in the child. Give absolute paths and request the candidate's absolute
workspace in the report. Lanes follow the worker handoff's skill discovery rule; do
not restate it in a brief.

## Dispatch and observe

Use only the provided developer, reviewer, and tester delegation tools. Do not choose
a generic agent in place of a specialist that is missing. Once dispatched, keep
working on independent integration or verification setup instead of polling.
When a result arrives, read it and inspect the artifacts. If progress is unclear or
the lane expands beyond its brief, request a partial report without new targets;
stop the lane when it remains unresponsive or unsafe to continue, and record what was
not completed.

Use Agent Teams only when the task genuinely needs shared claims, ordering, or
teammate messages. If the project uses durable requirement files, respect them as
the source of requirements. Otherwise stable IDs in the brief are sufficient.

## Integrate evidence

Maintain one compact record per handoff: requirements, role, candidate SHA, verdict,
evidence, and unchecked criteria. Check that the revision about which the worker
reports is the revision you asked about. Untracked edits in your own workspace do not
become part of that candidate. Verify commit identity with the repository, not only
the report text.

Ask a Reviewer for static defects on a specified candidate and diff. Ask a Tester to
run falsifying checks on a clean checkout at the same candidate. You may perform
direct checks as Coordinator, but a Developer's self-report is not a substitute for
an independent check when the risk requires one.

When a Tester fails a criterion, or a Reviewer finds a blocking or material defect,
route the exact evidence back to a Developer with the affected requirements. After
the fix, obtain the new candidate SHA and renew only the affected verification,
unless the change's reach requires broader rechecking. Do not average conflicting
results or ignore a missing requirement.

## Accept

Only accept when each required criterion is supported by evidence at the delivered
candidate and the relevant checks passed. Record any explicitly accepted limitation
or remaining unverified criterion; do not call it met. Report completed work,
decisions, actual verification, and gaps separately. State every skill candidate you
accepted, published, or rejected, with its reason, and `none` when no lane offered one.
Do not end with actionable work remaining merely because every spawn has returned.
