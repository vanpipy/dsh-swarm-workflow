---
name: swarm-correct
whenToUse: When the operator corrects an agent, a review finds a recurring mistake, or the assignment asks to harden a repository against mistakes agents keep repeating.
description: Turn repeated repository mistakes into the strongest practical constraint — architecture, types or schema, lint, then behavior tests — and use instructions or skills only for judgment calls that cannot be enforced.
---

# Correct recurring repository mistakes

Change the repository so the next contributor cannot repeat a mistake operators
keep correcting. The normal deliverable is a repository change with a working
constraint. It is not a new skill: consider prose or a skill update only after
the enforceable levels below cannot express the rule.

Loading this workflow grants no extra authority. Work within the current role
and assigned files. A read-only reviewer reports the required correction
instead of editing. Commit, push, change CI, or approve a waiver only when the
assignment or operator authorizes it.

## 1. Find mistake classes, not symptoms

Use the operator's correction as the lead. Read the cited change and the
repository evidence around it: recent commits and reverts, review comments,
agent instructions, and comments that explain workarounds. Record exact
paths, lines, or revision IDs; a guessed pattern is not evidence.

Group occurrences by the underlying mistake. A class needs at least two real
occurrences: two corrections, a prior occurrence plus a written rule that was
violated, or two equivalent defects caught in review. The same report copied
twice is one occurrence. A direct new requirement from the operator is
authoritative on its own and need not wait for a second occurrence.

Check the repository's rule table (see below) before adding another rule. A
rule that already existed and was ignored without an enforcement mechanism is
a repeat: enforce it now. Remove a rule whose mistake has been eliminated by
the repository structure. Fix the most frequent authorized classes first;
leave one-off candidates as candidates, or repair the immediate incident
without promoting it into a durable rule.

## 2. Pick the highest level that works

Choose the first level that actually prevents or catches the known mistake in
this repository. Do not add a prose rule while an automated level remains
available, and do not claim a check you did not run.

1. **Architecture or structure.** Make the mistake impossible or unreachable.
   Give state one owner, generated data one source, and a task one supported
   path. Hide internals behind the public boundary, delete the obsolete path,
   or replace a hand-synchronized list with one derived from its source.
   Prefer this over recognizing the bad shape later. Remove dead examples an
   agent would copy.
2. **Types or schema.** Make the invalid state fail to compile or validate at
   the program boundary. Use the repository's real compiler, type checker, or
   schema generator. If it has none, or the mistake is a valid value with bad
   meaning, explain why this level is unavailable and continue downward.
   Runtime comments, naming conventions, and a validator nobody executes are
   not type enforcement.
3. **Lint or structural check.** Add the smallest deterministic check, in the
   repository's existing runner when possible, that rejects the mistake and
   tells the contributor what to use instead. The diagnostic must name the
   offending file or symbol and the replacement or command. Exit nonzero on a
   violation and zero on a valid case. If the pattern is already widespread,
   fail on additions against an explicit, non-growing baseline rather than
   hiding it behind a warning or forcing an unrelated rewrite. A check that
   already exists in another form is reused, not duplicated.
4. **Behavior test.** Assert the observable contract through a public path.
   The test must fail when that behavior breaks and still pass when sound
   internals are refactored. Fix or delete a test that passes on broken
   behavior or depends on private structure. A test that merely repeats a
   lint assertion does not replace the lint.
5. **Instructions, then a skill, only for judgment.** If no structural,
   type, lint, or behavioral constraint can decide the call, write a short
   rule in the agent instruction file the repository actually loads. Label
   it as judgment rather than implying it is enforced. Consider creating or
   updating a skill only when agents need a conditional, multi-step procedure
   on some tasks; a skill is not loaded on every change and cannot enforce a
   permission or repository invariant. Write it under the owning plugin or
   project with a discriminating trigger, a cold-reader procedure, and real
   validation. Do not create a skill to record a simple always-on repo rule,
   and do not create one as a required artifact of this workflow.

Prefer the smallest change at the chosen level. Do not introduce a new
framework, public API, or broad cleanup merely to make a check convenient.

## 3. Make the constraint prove it works

For each new automated check or test, observe a real failure before relying
on it, then a pass after the fix:

1. Replay a real past mistake from the cited revision, recorded input, or
   current faulty occurrence. Use an isolated checkout, input fixture, or
   other non-destructive setup so unrelated work is untouched.
2. Run the exact check and confirm it exits as intended for the specified
   mistake and names the relevant location or replacement. A crash, missing
   dependency, or wrong failure message does not prove the check catches the
   defect.
3. Apply the repository fix. Run the same command on the corrected state and
   observe a pass. Exercise a valid nearby case too when the rule has a close
   boundary.

When an old occurrence cannot be reproduced, say so and report the proof as a
gap; do not substitute a synthetic mistake and call it historical evidence.
An architectural removal has no new check to replay; validate the supported
path it leaves, plus a regression check when the old behavior was observable.

Run the check through the same command locally and in the repository's CI or
supported check runner. A locally invoked script is not proof that CI runs
it. If CI is unavailable or outside the assignment, report the unverified CI
link instead of silently calling the constraint complete.

When the assignment authorizes commits, keep one mistake class per commit so
its evidence, constraint, and repository fix can be reviewed or reverted
together. Do not commit merely because this workflow was loaded.

Exceptions must stay narrow and visible. Prefer fixing the site. If an inline
waiver is unavoidable, attach the reason, an expiry date, and recorded human
approval, and make expiry fail the check. Never approve your own waiver. A
baseline for existing violations must also fail when it grows; it is not a
blanket exemption.

## 4. Keep one rule table

Keep the repository's rule-to-enforcement map in the agent instruction file
that contributors actually load, not in this workflow or a separate README.
Each row pairs one concise rule with its concrete enforcement: a path to the
type, structural boundary, lint rule, test, or check command. A judgment row
names the instruction or skill that carries it and says plainly that it is
not automated. Update the existing row when a correction sharpens a rule;
do not append a duplicate. Delete the row once the mistake can no longer
happen or the constraint is gone.

If a rule was already present with no working enforcement, treat the new
correction as a repeat: repair the enforcement and update the row in the
same change. If there is no instruction file the host actually loads, report
that ownership gap rather than inventing a second rule store.

## Report the result

Reply for each class with:

- its two or more evidence references, or the direct operator requirement;
- the level chosen and why every stronger level was unavailable or unsuitable;
- the exact before-fix failure and after-fix pass, or the proof gap;
- the check's local and CI integration status, plus any approved, expiring
  exception;
- what changed in the rule table, and whether a skill changed at all.

State which classes were fixed, which remain candidates, and what was not
verified. "No skill was needed" is a valid, expected outcome when repository
constraints now prevent the mistake.
