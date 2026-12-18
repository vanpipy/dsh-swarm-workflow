# Decision: the health instrument is removed (2026-12-09)

**Round:** G12 (ledger row `global-design r17`). **Decision of record for:** the plugin's self-measurement, which
G10 built and this round withdraws.

## Context

Round G10 built the plugin's self-measurement: `tools/health.mjs` printed nine sections of counts about the
repository and wrote nothing, and `test/module-coverage.test.mjs` gated the tree against recorded baselines. The
instrument was never a registered tool for a lane — nothing in the craft or the overlay told a lane to run it — so
its numbers reached the rounds only when a coordinator ran it by hand.

## Decision

The user instructed: *"remove health.mjs"* (m11847). The instrument is removed: the file, its `npm run health`
script, the README's Health section, and every reference to it in the shipped tree and in the tools. The gate stays
and becomes the whole of the plugin's self-measurement: `test/module-coverage.test.mjs` measures the tree itself,
prints its counts, states the method of every number in its own header, and imports nothing under `tools/`.

The records are not rewritten. G10's and G11's designs, requirement sets and ledger rows are amended in place with
the date, so a reader of the history sees what was withdrawn and when.

## Why

- **The instrument duplicated the gate.** Both walked the tree; the gate's walk is the one that can fail a build,
  and after the removal the gate is the only one.
- **The numbers it added had no consumer and no enforcement.** The corpus cap was advisory from G10 (ledger r13
  records the corpus sitting 191 bytes over it), and the dependency edges, the per-craft-file sections and bullets,
  the thinnest section per file, the topics without an addressable rule and the known-wrong-rule list were printed
  and read by nobody.
- **A report that nothing runs is a maintenance cost with no return:** a second implementation of the tree walk,
  to be kept in step with the gate's.

## What it costs

No longer measured anywhere: the corpus byte count and its advisory cap of 72 403; the dependency-edge list; the
shipped JavaScript line total (the shipped set is now 10 modules and 7 168 lines); the rules and sections per craft
file; the thinnest section per file; the craft topics with no addressable rule; the known-wrong-rule list; and the
instrument's "not measured" line.

Nothing regresses by the loss. The corpus cap never gated anything; the example caps are the craft gate's and that
gate still enforces them; and the three clauses that did gate — module coverage, line spans, longest-function
spans — are the gate's and still run.

## Considered and rejected

- **Keep the file, unlink it from everything.** Rejected: the file is the maintenance cost; unlinking it only
  hides it.
- **Move the counts into the gate.** Rejected for now: the gate would grow a second measurement it does not need,
  and the counts that would be lost are the ones with no consumer. A round that needs one of them writes the
  measurement it needs.
- **Keep `npm run health` as an alias of the gate.** Rejected: the gate is a test; giving one check two
  entrances gives it two ways to be run and one way to be wrong.
