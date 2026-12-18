# Graph port report — the derivation and the five operations in the package

Work item: `graph-task-capability` (Stage 1)
Board task: `task-11`
Date: 2026-12-06

## How this report was written, and what was lost

A lane (`graph-port`) did the port. It wrote the five modules and both wrappers, it answered neither of
the Coordinator's three messages, and it was stopped before it wrote its own report. **This report was
written by the Coordinator from the code and the measurements**, and it therefore carries the evidence
below rather than the lane's account of its own work.

**Lost with the stopped lane:** the lane's own criterion-by-criterion account, its tool-call count
against the 20-call investigation budget, and its list of contradictions it noticed but did not report.
The artefacts themselves were not lost: all five modules and both wrappers are on disk, and the
Coordinator verified them by running them.

## What landed

| Artefact | What it is |
|---|---|
| `tools/task-graph/derive.mjs` | the derivation rules — 23 rules, each edge carrying the id of the rule that made it (`R-REQ-BLOCK`, `R-BOARD-TASK`, `R-SATISFIES-FILE`, `R-WORKITEM-DEP`, …) |
| `tools/task-graph/ops.mjs` | the five operations and the answer envelope |
| `tools/task-graph/index.mjs` | the barrel: `deriveGraph`, `runOp`, `OP_NAMES`, `resolveRoot` |
| `tools/task-graph/build.mjs` | writes the cache (`.agents/graph/corpus-graph.json`) |
| `tools/task-graph/cli.mjs` | prints one operation as one JSON document |
| `.agents/graph/build-corpus-graph.mjs`, `.agents/graph/graph-ops.mjs` | thin wrappers that delegate to the package, so the paths the older reports cite still resolve |

`package.json`'s `files` allowlist already ships `tools/`, so the module travels with the published
package. The prototype's rules were **moved**, not copied: the prototypes are now wrappers, so there is
exactly one copy of every rule.

## The criteria, one by one

The brief's nine acceptance criteria, against the code as it stands.

| # | Criterion | Verdict | Evidence |
|---|---|---|---|
| 1 | the module exports `deriveGraph`, `runOp`, `OP_NAMES`, `resolveRoot` | **met** | `tools/task-graph/index.mjs:17-18` re-exports `deriveGraph` from `./derive.mjs` and `runOp, OP_NAMES` from `./ops.mjs`; `:45` `export function resolveRoot(explicit)`; `derive.mjs:220` `export function deriveGraph({ root, board: boardArg = null } = {})`; `ops.mjs:854` `export function runOp(op, graph, context = {})`; `ops.mjs:28` `export const OP_NAMES = ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion']` |
| 2 | the same root and the same board give the same graph | **met** | two derivations over the same fixture are byte-identical (`test/swarm-graph.test.mjs`, "two derivations of the same workspace are identical"); the module reads no clock into the graph — the only timestamp is `meta.derivedAt` |
| 3 | `deriveGraph` never writes and never prints; `runOp` never prints and never reads a file | **met** | the suite compares the fixture's file list before and after a derivation, and captures `console.log` around `runOp` ("the derivation wrote nothing", "an operation prints nothing") |
| 4 | an unknown op throws | **met** | `ops.mjs:855-857` `throw new Error(\`unknown op: ${op} (known ops: ${OP_NAMES.join(', ')})\`)`; the suite asserts the throw |
| 5 | a missing `.agents/` yields `{ nodes: [], edges: [], meta: { degraded: 'no workspace artefacts', … } }` | **met** | `derive.mjs:226` `if (!fs.existsSync(SWARM)) return degradedGraph(REPO, board)`; `derive.mjs:129-131` `degraded: 'no workspace artefacts'`, `degradedReason: 'no workspace artefacts'`, `degradationChecks: []`; measured: a root with no `.agents/` gives `meta.degraded = "no workspace artefacts"` and 0 nodes |
| 6 | the hard-coded `REPO` and the baked-in `BOARD_SNAPSHOT` are gone — root and board are arguments | **met** | `derive.mjs:221` `const REPO = path.resolve(root ? String(root) : process.cwd())`; `derive.mjs:223` `const board = normalizeBoard(boardArg)`; the board arrives as the `{ capturedAt, tasks: [...] }` shape the board snapshot file uses |
| 7 | `node test/run.mjs` stays green | **met** | `ALL SUITES PASSED (12 suites, 821 checks)`, exit 0 — the eleven suites plus the policy self-check |
| 8 | the envelope is `{ op, degraded, degradedReason, degradationChecks, vocabulary, inputs, denominator, result }` with the payload under `result` | **met** | `ops.mjs:789-823` builds exactly that object; all five ops measured against a real derivation return those eight keys |
| 9 | the two `.agents/graph/*.mjs` prototypes delegate to the package | **met** | `.agents/graph/graph-ops.mjs:17` `import { main } from '../../tools/task-graph/cli.mjs'`; `.agents/graph/build-corpus-graph.mjs` delegates to `tools/task-graph/build.mjs` |

## The two contract points the Coordinator sent mid-flight

Both were sent to the running lane and both are now true; the Coordinator verified each by measurement.

1. **The literal `no workspace artefacts`.** The module's operation-level detail read
   "no .agents/ corpus — nothing to measure". It now reads "workspace artefacts present: no workspace
   artefacts — nothing to measure", and `meta.degraded` is the literal string `no workspace artefacts`.
2. **`meta.degraded` describes the corpus, not the board.** With a good corpus and no board the module
   used to report `meta.degraded = "board unavailable"`. It now reports `meta.degraded = null` with
   `meta.artefacts.present = true`, and the board's absence is reported where it belongs — in the
   answer envelope's degradation checks ("board available: board unavailable"). Measured before and
   after:

   ```
   meta.degraded = null | artefacts.present = true
   op degraded = true | reason = board available: board unavailable (design §R4.2 degrade: "board unavailable")
   ```

## The count comparison

The prototype's baseline, measured at 14:41 on 2026-12-06 and recorded in the design doc, was
**469 nodes / 2097 edges** over this workspace with the board snapshot of that moment. The ported
module over the same workspace today reports **487 nodes / 2142 edges**:

```
nodes: {"work_item":14,"requirement":138,"task":10,"report":79,"historical_task":53,"file":79,"discovered_work":103,"decision":11}
edges: {"contains":198,"writes":344,"produces":10,"satisfies":8,"produced_by":116,"covers":358,"references":896,"discovers":103,"owns":15,"evidenced_by":61,"informs":28,"depends_on":5}
```

**Every difference is a difference in the corpus, not in the rules**, and the corpus moved because the
work itself moved: the requirement blocks went 128 → 138 (the Stage 1 requirement set added I1–I10),
the decisions went 10 → 11 (the read-budget decision), the discovered work went 97 → 103 and the write
edges 340 → 344 (the two new lane reports each name files they wrote). The rule count is unchanged at
23, and the rules were moved rather than rewritten.

A direct prototype-versus-package comparison is no longer possible: the prototype's source **was** the
package's source, and the prototype files are now wrappers. The honest statement of what was verified
is the one above: the rules were moved, the module honours its arguments, and the counts follow the
corpus.

## What the lane did not reach

- Its own report (the reason this file exists).
- Its tool-call count against the 20-call investigation budget — **unknown**, and it is not recoverable.
- Any contradiction it noticed between the contract and the prototype and did not report.
- `tools/task-graph/build.mjs` is present and writes the cache, but the Coordinator exercised it
  through `node tools/task-graph/build.mjs` and did not audit its error paths.
- The module has no test of its own inside `tools/`; the coverage lives in `test/swarm-graph.test.mjs`,
  which drives the module against a fixture workspace rather than against this repository's corpus.

## How the result was verified

| Check | Result |
|---|---|
| `node test/run.mjs` | `ALL SUITES PASSED (12 suites, 821 checks)`, exit 0 |
| `node tools/check-policy.mjs --self` | `RESULT: CLEAN`, exit 0 — 24 recorded sections, 0 drifted |
| module smoke test over this workspace | 487 nodes / 2142 edges; all five ops return the eight-key envelope |
| missing-corpus derivation | `meta.degraded = "no workspace artefacts"`, 0 nodes, no crash |
| failure proof A — `result: answer ?? {}` (the payload key wrong) | the suite fails exactly one check: "the graph tool answers the same question the same way"; exit 1; reverted |
| failure proof B — `const tasks = []` (the board is not read) | the suite fails three checks: "the graph tool reports no degradation on a complete answer", "the graph tool read the board as the calling member", "the graph tool reads the board on every call (reads: 0)"; exit 1; reverted |
