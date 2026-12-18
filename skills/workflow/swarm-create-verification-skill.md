---
name: swarm-create-verification-skill
whenToUse: When a project lacks a scripted way to prove real user-facing behavior, or when asked to create or repair its project-local verify-<app> skill.
description: Create a project-local DSH verify-<app> skill that launches the real app, drives a user path, captures durable evidence, cleans up, and is proved by an actual run.
---

# Create a verification skill

Build a reusable project skill that proves behavior through the real surface a
user touches. This skill authors and runs that verification; it does not add
permissions to the current role. If the assigned role or scope lacks the writes
or commands needed, report the blocker and leave the gap explicit.

## Inspect the repository

Read repository instructions, manifests, quickstart documentation, routes,
commands, and existing harnesses. Establish these facts from the code and a
minimal observation; ask the user only when a material choice cannot be found:

- **Surface and run:** the primary web UI, CLI/TUI, desktop app, API, library,
  or service; its documented local command, prerequisites, ports, environment,
  seed data, and authentication. Note other surfaces without expanding the
  first proof to all of them.
- **Drive and observe:** reuse an existing harness when it drives the user
  surface. Otherwise choose a programmatic route appropriate to the surface,
  such as a browser/debug protocol, a PTY for an interactive CLI, or HTTP for a
  service. Identify semantic handles and observable outcomes: visible state,
  exit codes, response bodies, files, rows, or messages.
- **Isolation and cleanup:** separate ports, data directories, browser profiles,
  and child processes where possible. If two instances cannot coexist, say so
  and refuse to double-drive a shared instance rather than corrupting a user
  session. Record ownership of every process, port, and scratch path the run
  creates.
- **Starting state:** make the documented path reach a usable state from an
  empty data directory, including migrations and seeding. Readiness means the
  feature is usable, not merely that a process or health endpoint answers.

If startup is broken, report the exact failure. Repair it first only within
the assigned scope and authorization; otherwise stop at the blocker instead of
writing steps against a broken base. Do not weaken a journey to accommodate an
unavailable prerequisite. Verification-only scaffolding may create an irrelevant
missing asset only when authorized, and only when marked and removed by cleanup.

## Generate the project skill

Write the single canonical bundle to
`<project>/.agents/skills/verify-<app>/SKILL.md`. DSH also gives priority to
`<project>/.dsh/skills/`; if that root already defines the same name, update
that preferred bundle instead of creating a shadow copy. Use a kebab-case
`verify-<app>` name and frontmatter with `name` and a one-line `description`
that names the app, real surface, and when to use this skill. DSH discovers only
`<root>/<name>/SKILL.md` or a top-level flat skill, not nested bundles. Put any
helpers under this bundle and address them relative to the skill directory.
Leave no placeholder command, selector, or path.

Write for an agent that has not read this conversation. Include these sections
and fill each from the repository investigation:

- **Launch:** the exact command and prerequisites, how to tell the feature is
  ready, and teardown. For a short-lived CLI, build or install once, then start
  each drive in its own isolated process or PTY.
- **Doctor:** one read-only check that reports whether the instance is worth
  driving: owned process, right build/version, expected port, usable state and
  authentication. Run it first when anything looks wrong.
- **Drive:** the actual commands and stable handles for this app. Prefer labels,
  accessible roles, data attributes, prompt strings, or route paths over pixel
  coordinates and tab order.
- **Evidence:** capture the user action and resulting state, not only the final
  screen. Check external side effects as well as what is visible. Never replace
  the user path with internal setters or test-only endpoints. Mocks are allowed
  only where a production boundary already isolates the external system. For a
  dry-run or test mode, observe which effects it really skips; its name is not
  proof. Give the run identifier and evidence location, with captured artifacts
  and a short result summary under the project's
  `.agents/verification/<app>/<run-id>/`. Evidence survives cleanup.
- **Cleanup:** stop only the instances and resources this run created, using
  recorded ownership rather than a process name. Remove scratch instances and
  temporary scaffolding; never remove unrelated user data or the evidence.
  Run cleanup after a failed attempt too.
- **Helpers:** ship only needed executable helpers, and show their invocation.
  State what each returns or exits with so the reader need not reverse-engineer
  it. Run the helper under the same permissions as the documented journey. In
  a DSH sandbox a helper that launches the app must not capture output through
  `spawnSync`/`exec` pipes: piped stdio can fail with `EPERM`. Redirect stdout
  and stderr to owned files through file descriptors (or launch commands from
  the shell into files, then read them). Distinguish an app failure from the
  sandbox refusing a nested pipe; passing outside the sandbox does not prove
  the documented in-sandbox command works.

Seed the feature map at `<skill-dir>/features/README.md` and one file per
user-facing feature, starting with the three to five most important journeys
found in routes, commands, menus, or docs. Each feature file has these four
headings: `Sub-features`, `How to get to it (user POV)`, `Driving it with
<harness>`, and `Gotchas`. Answer what the feature is, how a user reaches it,
how to drive it here, and what observable end state proves it. If seed data
lacks a needed precondition, the journey fails and that reason goes under
Gotchas. Keep the map honest about features the first proof has not exercised.

## Prove the artifact

A generated skill that was never executed is a draft. Load it in a fresh DSH
session with the `skill` tool; its discovery and cold body are part of the
test. Then follow the written instructions end to end: launch, run the doctor,
drive one mapped feature through the real user path, capture evidence, and clean
up. Confirm the evidence still exists after cleanup, and confirm the owned
processes and scratch resources are gone. Fix the generated skill, not the
acceptance condition, and rerun. The proof must show both the action and its
effect; a skill-file check alone cannot establish that the app journey works.

Record the run, command results, evidence location, and remaining gaps in the
project's agent records. If the run used a stand-in for the real target, name
every extra setup step and mark the target-specific steps unverified. Do not
claim coverage of unexercised mapped features or maintenance that never ran.
If an installed skill such as `maintain-verification-skill` is available, it can
help maintain this map later; the generated skill must not depend on it.
