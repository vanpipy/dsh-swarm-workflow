---
name: verify-ledger
description: Verify the Ledger CLI's real add-and-list journey through its command-line user interface; use when checking Ledger behavior or collecting a reproducible proof run.
---

# Verify the Ledger CLI

Drive the installed checkout's actual command-line entry point. Do not import
`app.mjs` or edit its data file directly to simulate user behavior. All commands
below start in the project root. The app has no install step and requires `node`.

## Launch

Each command is a short-lived process with no resident server. Set `LEDGER_DATA`
to a fresh scratch JSON file per run; never use a default or user's real ledger.
The helper creates an isolated temporary directory, then starts the real app as:

```text
node app.mjs add "Ship the report"
node app.mjs list
```

An omitted `LEDGER_DATA` must exit with code 2. Readiness for this CLI means the
build is present and the first command succeeds with the expected output, not
that an old data file happens to exist. There is no daemon to stop; the helper
removes its scratch directory after copying captured evidence.

## Doctor

Run this read-only check first when the checkout or runtime looks wrong:

```text
node .agents/skills/verify-ledger/scripts/verify.mjs --doctor
```

It checks that `app.mjs` exists and that `node app.mjs --help` exits 0 and names
`add`, `list`, and `LEDGER_DATA`. It prints one JSON result, writes no ledger,
and exits nonzero on a failed condition.

## Drive

From the project root, run the real path and capture a fresh proof run:

```text
node .agents/skills/verify-ledger/scripts/verify.mjs --out .agents/verification/ledger/run-001
```

Use a new run directory for each attempt. The helper starts the actual `node app.mjs`
entry point for `add "Ship the report"`, then starts a separate process for `list`,
and checks both exit codes and stdout. It also reads the isolated `LEDGER_DATA`
file after the CLI calls to verify the persisted open item. It does not invoke a
private helper or a test-only endpoint. The run directory must be beneath the
project's `.agents/verification/ledger/`.

## Evidence

The drive writes `transcript.json` with each real command, exit code, stdout and
stderr; `ledger.json` with the state left by the CLI; and `summary.json` with the
run identifier, checks, exit status, and cleanup result. Exit code 0 and
`"passed": true` are required. The visible result (`added: Ship the report`, then
`1. [ ] Ship the report`) and the persisted item are both checked. The proof is
in `.agents/verification/ledger/<run-id>/` and must remain after cleanup.

## Cleanup

The helper records the random `mkdtemp` scratch path it created and removes only
that directory in `finally`, including after a failed check. Short-lived CLI
children are waited for by the spawning helper. It never kills by process name
and never deletes the evidence directory or a user's ledger. Confirm the
`summary.json` cleanup field reports the scratch directory is gone and that
the three evidence artifacts still exist.
