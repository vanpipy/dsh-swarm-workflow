# Requirements — the cold-boot registration defect and the craft-inventory drift

Work item: dsh-swarm-workflow, fix round 1
Date: 2026-11-24
Coordinator: lead

This round fixes two things the orientation report found: a proven registration
defect in `index.js`, and a set of statements across the bundle that no longer
match what the bundle ships.

---

## R1 — The three swarm primitives register on a cold boot

The plugin must register `swarm_task`, `swarm_child` and `swarm_worktree`
whenever the host exposes the tool registry and the service behind each
primitive. That includes the case where the tool registry is provided after
the plugin was applied, and the case where the provider of the tool registry
is a sibling bundle that is still loading when the plugin is applied.

A host that never exposes the tool registry registers none of them, exactly as
before.

check: `node test/gating.test.mjs` runs one scenario in which the tools
registry arrives after the plugin was applied, and one scenario in which the
tools provider is still loading at apply time, and both register the
primitives. A third scenario holds every backend service in place but never
exposes the registry, and registers nothing. The same scenarios run twice:
against the local model in `test/lib/cordis-model.mjs` and against the real
host runtime when this machine has one. `node test/run.mjs` ends in
`ALL SUITES PASSED (6)`.

source: orientation report §5 — `index.js:1465` samples the host tool registry
once, at apply time, and `ctx.get('tools')` is strict, so the sample reads
`undefined` while the tools provider is not yet active. The whole
registration block is then skipped and no primitive is registered for the
session, silently. `registerWhenAvailable` already solves this for the three
backend services; it was never applied to the tool registry itself.

---

## R2 — The craft cross-references point at the file that carries the piece

`tester.md` must not claim that `shared.md` holds "the review smells"; that
piece is `reviewer.md` §4. `developer.md` must not claim that a language file
carries "the same twelve pieces"; a language file carries its own numbered
sections, and the shared file carries the twelve pieces. The two files that
state the language-file shape must state the same shape.

Every craft file stays host-neutral: no host name, no machine path, no plugin
marker, no unresolved token, no absolute drive path.

check: `node test/method.test.mjs` passes, including its host-neutrality checks
over all nine craft files.

source: orientation report §6 items 1 and 2 — `tester.md:16-17`,
`developer.md:138-139`, `shared.md:26-29`.

---

## R3 — Every statement of the craft inventory matches what ships

The bundle ships nine craft files under `skills/swarm-engineering/` and
registers ten skills with the host. Every file that states how many craft
files ship must match that: the runtime note (which reaches every prompt),
the README, the method suite's header comment, and the dated tester report.

The dated tester report keeps its record — it describes the five-file layout
as of its own round — and gains a banner that says what superseded it, rather
than being rewritten into a document it never was.

check: `node test/method.test.mjs` asserts the inventory mechanically — no
live file (the README, the runtime note, the method suite's own header, the
nine craft files) carries a count from an older layout, the README states the
current count, and the dated report opens with a banner naming what superseded
its body. `node test/render-prompt.test.mjs` asserts that the craft bullet in
the Coordinator's view and in the worker's view names every craft skill and
every craft file — that bullet is the line a lane acts on. `node test/run.mjs`
passes all six suites.

The dated report's body is exempt from the scan on purpose: R3 keeps it as the
record of its own round, and the banner is what marks it as one. The drafted
check read "no statement that five craft files or six skills ship, except
inside the superseded banner", which the body cannot satisfy without rewriting
a dated report into a document it never was. The check above states the same
requirement with that exemption written down.

source: orientation report §6 item 3, widened by the orientation finding that
`runtime-note.md:214` and `runtime-note.md:228` name only five craft files and
only `swarm-craft-python` for "the language in play" — so a Go lane is told to
read the Python pieces.

---

## Ownership

| Requirement | Files | Lane |
| --- | --- | --- |
| R1 | `index.js`, `test/gating.test.mjs` | lead |
| R2 | `skills/swarm-engineering/tester.md`, `skills/swarm-engineering/developer.md`, `skills/swarm-engineering/shared.md` | doc lane |
| R3 | `runtime-note.md`, `README.md`, `test/method.test.mjs`, `test/method-report.md` | doc lane |
| R3 (the checks that hold it) | `test/method.test.mjs` (the inventory section), `test/render-prompt.test.mjs` (the craft bullet checks) | lead, after the doc lane reported |

The two lanes write to disjoint file sets. The lead runs the integration suite
after both lanes report.

The lead's R3 checks were added after the doc lane reported and its diff was
reviewed, so the one file both lanes touched (`test/method.test.mjs`) was
written in sequence: the doc lane's header comment first, the inventory
section after it.
