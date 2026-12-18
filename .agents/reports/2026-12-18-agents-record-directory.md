# Agent record directory migration

Date: 2026-12-18

The plugin repository's record directory moved to `.agents/` with its history
intact (`git mv`). The workspace record directory at `D:\project\.agents` moved
with it. The two existing specialization reports were carried into the new
root as untracked records.

## What changed

- Both shipped workspace readers now discover and write only `.agents/`:
  the task graph (`tools/task-graph/index.mjs`, `build.mjs`, `derive.mjs`) and
  the review store/scanner (`tools/review/store.mjs`, `scan.mjs`).
- Path-bearing tool text, client constants, tests, golden fixtures, the health
  baseline notes, `README.md`, and repository records now use `.agents/...`.
- `.gitignore` follows `.agents/` for regenerable raw suite captures.
- `.agents/README.md` names the record subdirectories and reserves
  `.agents/skills/` for the later skill work. No skill lifecycle was added.
- A new `test/agents-directory.test.mjs` suite proves discovery of `.agents/`,
  refusal of a fixture carrying only the former directory, and absence of the
  former path from the shipped readers and documentation.

There is no alias, dual read, or fallback to the former directory.

## Verification

Baseline before the migration: `npm test` passed 29 suites and 1872 checks.

After the migration: `npm test` passed **30 suites and 1878 checks**. This
includes the new six-check directory suite, the review queue, task graph
build/operations/graph, installed-host runtime, and specialization suites.

The record root scope was the plugin repository plus the shared records under
the current workspace (`D:\project`). Other repositories' local record
directories were not changed in this round.
