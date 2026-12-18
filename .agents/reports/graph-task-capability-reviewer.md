# Independent review — the `swarm_graph` capability (branch `004-graph-task-capability`)

- **Requirement:** `task-1` (board task; durable copy `.agents/requirements/graph-task-capability.md`, blocks R2 / R3 / R5)
- **Subject:** `D:\project\dsh-plugins\dsh-swarm-workflow`, branch `004-graph-task-capability`, commit `c660e3c`
- **Role:** Reviewer (independent reader; the README's summary is treated as a claim, not a fact)
- **Date:** 2026-12-06

---

## 0. Verdict summary

| Operation | Verdict | The one-line reason |
|---|---|---|
| `coverage` | **partially evidenced** | The denominator and the definition are published and every id carries `file:line`, but the denominator **138** is not reproducible from the raw artefacts by any independent count I could apply, and the suite's coverage checks pass with **zero** coverage. |
| `conflicts` | **partially evidenced** | The live answer is anchored (board scopes, report `file:line`) and the overlap rule is simple enough to re-derive, but the suite's conflicts check passes with **zero** conflicts, and the CLI's board is a **snapshot file**, not the live board the prose calls "live". |
| `critical_path` | **partially evidenced** | The answer names its source, the fallback reason and a 3-node chain with per-edge `file:line`; but the suite's only critical-path assertion passes while the fixture chain is **empty** (the chain algorithm is never exercised), and `cycleDetected` is a hard-coded `false`. |
| `frontier` | **evidence-backed** | The readiness rule is published verbatim as the board's own rule, the denominator is published, the numbers are internally consistent **and** cross-consistent with `coverage` (138 − 130 = 8). Caveat: the suite's frontier check is a substring test that would pass with zero ready tasks. |
| `expansion` | **partially evidenced** | The discovery half is quantified (103 nodes, shape counts); the promotion half is `0/103` on this corpus — a constant, so the design's `promoted_to` rule has **no live example** here, and the suite asserts only `typeof … === 'number'`. |

**Overall:** the tool is real, read-only and reasonably careful; its **proof** is not. Two of the five operations are anchored well enough that a reader can re-derive them, and the other three cannot be reproduced from the artefacts or are not exercised by the suite. The branch's headline claim — "12 suites, 843 checks, all passing" — is **not** evidence for the five questions, because the five-question assertions in `test/swarm-graph.test.mjs` are substring and type checks that pass on empty answers (§2, §4).

---

## 1. What I ran (verbatim)

Node is not on `PATH`; every run used
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
with cwd `D:\project\dsh-plugins\dsh-swarm-workflow`.

```
& $node 'tools/task-graph/cli.mjs' coverage      "--root=D:\project\dsh-plugins\dsh-swarm-workflow"   # exit 0, 156,447 B
& $node 'tools/task-graph/cli.mjs' critical_path "--root=D:\project\dsh-plugins\dsh-swarm-workflow"   # exit 0,   9,079 B
& $node 'tools/task-graph/cli.mjs' conflicts     "--root=D:\project\dsh-plugins\dsh-swarm-workflow"   # exit 0,  61,412 B
& $node 'tools/task-graph/cli.mjs' frontier      "--root=D:\project\dsh-plugins\dsh-swarm-workflow"   # exit 0,  65,574 B
& $node 'tools/task-graph/cli.mjs' expansion     "--root=D:\project\dsh-plugins\dsh-swarm-workflow"   # exit 0, 106,938 B
& $node 'test/swarm-graph.test.mjs                                                               # SUITE CHECKS: 65 / ALL CHECKS PASSED / exit 0
```

Every CLI answer reported `degraded=false`, `degradedReason=null`, and both degradation checks green (`workspace artefacts present`, `board available`). The answers were saved to `%TEMP%\swarmgraph-rev\*.json` and re-read by a compact digest script (`%TEMP%\swarmgraph-rev\mini.mjs`, `probe.mjs`) that imports the **shipped** module by file URL — no re-implementation of the derivation.

**Vacuity probes** (`probe.mjs`): rebuild the suite's own fixture in a temp workspace and run the shipped `runOp` over three different boards —
- **probe A** = the suite's board (task-1 scope `src/`, task-2 scope `src/`),
- **probe B** = the same board with task-2's scope changed to `docs/` (no overlap),
- **probe C** = a board in which **no task names F1 or F2**.

**Fresh-clone experiment:** `index.js`, `package.json`, `tools/`, `test/` were copied **without** `.agents/` to `%TEMP%\freshclone-swarmgraph` and the suite was run there; then an **empty** `.agents/` was created in the copy root and the suite was run again.

---

## 2. The check that cannot fail

**`test/swarm-graph.test.mjs:285` — `check('the conflicts answer names the shared scope', conflictsText.includes('src/'))`.**

It is a substring test over the whole answer. Probe A gives `scopeIntersectionCount=1`; **probe B gives `scopeIntersectionCount=0` and the assertion is still true** — because `src/` also occurs in `declaredScopes` and in the fixture's `source:` line. The assertion therefore cannot distinguish *"a conflict was found and named"* from *"the string appears somewhere in the answer"*.

Two more of the same kind, both probe-proven:

| Line | Assertion | Probe | Result |
|---|---|---|---|
| `test/swarm-graph.test.mjs:274` | `coverageText.includes('F1') && coverageText.includes('F2')` | probe C | `coveredByTask=0`, `uncoveredByTask=2` — the ids are in the **uncovered** list, assertion still true |
| `test/swarm-graph.test.mjs:288` | `typeof critical?.result?.source === 'string' && length > 0` | probe A | `longestChain={length:0, path:[], edges:[]}`, `boardChainLength=0` — the chain algorithm is never exercised, only the label is |
| `test/swarm-graph.test.mjs:275` | `typeof coverage?.denominator?.requirementBlocks === 'number'` | — | passes for `0` |
| `test/swarm-graph.test.mjs:291` | `typeof expansion?.denominator?.discoveredWorkNodes === 'number'` | — | passes for `0` |

**Consequence.** Of the 65 checks, the only ones that *discriminate* are structural: importable (`:228`), exports (`:234-241`), node/edge shape and "the derivation wrote nothing into the workspace" (`:244-246`), determinism (`:248-252`), degraded envelope (`:254-261`), envelope keys (`:263-270`), "an operation prints nothing" (`:295-303`), and the tool-level read-only check (`writes.length === 0`, `:346`). **Not one of the five questions has a check that can fail.**

---

## 3. Per-question evidence

### 3.1 `coverage` — partially evidenced

*Published and right:* the answer carries its denominator `{requirementBlocks:138, requirementSets:14, boardTasks:10, writtenIds:134, derivedIds:4, laneReports:83}` and states its own definition (`coverageCounts.definition`): *"COVERED = a board task names the requirement id (design `covers`, task→requirement). `evidencedByReport` is reported separately and is never counted as coverage; every number here carries its denominator."* — matching `tools/task-graph/ops.mjs:350,366`. The split is honest: `coveredByTask=8`, `uncoveredByTask=130`, of which `uncoveredByTaskAndReport=73` and `uncoveredByTaskButEvidencedByReport=57`. Id collisions are surfaced rather than silently merged: `idCollisions[0] = {"id":"R1","count":5,"workItems":[…5 work items…]}`, `ambiguousIdCount=7`, `ambiguousIdOccurrences=28`. Each uncovered requirement carries `file` + `line` (e.g. `{"id":"V2-01","file":".agents/requirements/campaign-2.md","line":30}`).

*Not re-derivable:* the **138** itself. My independent counts over the raw artefacts (PowerShell, no tool involved) give **14** requirement files, **83** report files, **12** decision files — the first two match the tool exactly — but **119** headings carrying an id, **82** `check:` lines and **80** `source:` lines, none of which is 138. The figure is reachable only by applying the tool's own block parser (`tools/task-graph/derive.mjs:263-383`, headed mode vs the blank-line chunked fallback, plus derived ids `d01…d04` for blocks that carry no written id). That rule is not published as a spec, so the denominator of the headline ratio (8/138) is the one number in this op a reader cannot reproduce independently. **Finding F1.**

*Not proven by the suite:* see §2 (`:274`, `:275`).

### 3.2 `conflicts` — partially evidenced

*The live answer is well anchored.* On this corpus it reports exactly one board-scope overlap — `task-8` vs `task-9`, `sharedScopes: [".agents/graph/corpus-graph.json"]`, `kinds: ["prefix"]`, derived *"board write_scopes of task-8 and task-9 intersect (a directory prefix of the other)"* — plus one two-lane file claim (`tools/check-policy-sync.ps1`, claimed by `.agents/reports/adjust-guard.md:5` and `.agents/reports/fix-guard-in-bundle.md:304`, both quotes inlined) and one undeclared scope write (`task-5` names `.agents/reports/graph-memory-swarm-integration.md` while declaring only `.agents/reports/graph-memory-double-confirmation.md`). The overlap rule itself is small and published — `scopeOverlap(a,b)` at `tools/task-graph/ops.mjs:119-124`: equal → `exact`, directory-prefix → `prefix` — so a reader can re-derive the single conflict from the two tasks' `write_scopes`.

*The board is not the live board in a CLI run.* `tools/task-graph/build.mjs:24` — `export const BOARD_REL = path.join('.agents','graph','board-snapshot.json')` — and `loadBoard` (`:30-33`) reads that file, returning `null` when it is absent. The live board of this session (`team_task_list`) contains **one** task (`task-1`); the CLI answered about **ten**. So the CLI and the cached corpus (`.agents/graph/corpus-graph.json`) reason over a **snapshot**, while the host path (`index.js:1692-1709`) reads the live teams service. The conflicts evidence line therefore says *"live board write_scopes"* in a run where they are not live. **Finding F2.**

*Not proven by the suite:* `test/swarm-graph.test.mjs:285` passes with zero conflicts (probe B). **Finding F3.**

### 3.3 `critical_path` — partially evidenced

*What it says and why.* `source: "requirement-file dependency edges"`, with the reason printed in the answer; `denominator {boardTasks:10, boardTasksWithBlockers:0, boardDependencyEdges:0, requirementFileDependencyEdges:5}`; `boardChainLength = 0` (the live board carries no blocker edges — a fact about this corpus, stated rather than hidden); the chain itself is 3 nodes / 2 edges — `wi:dsh-capability-gap-fixes → wi:verification-campaign → wi:swarm-plugin-consistency-fixes` — each edge carrying its `source` file, `line` (`dsh-capability-gap-fixes.md:109`) and the quoted requirement text that creates it; `gatingItem` = `wi:swarm-plugin-consistency-fixes` with `{requirementBlocks:29, laneReports:12, downstreamWorkItems:1}` and one downstream item. A reader can open the cited line and see the dependency, so the shape of this answer is re-derivable.

*Not proven by the suite:* the fixture's chain is **empty** (probe A: `longestChain.length = 0`, `boardChainLength = 0`) and `test/swarm-graph.test.mjs:288` only asserts that `source` is a non-empty string. `longestChain` — the one genuinely hard piece of this op — is never executed by a non-trivial input in the shipped suite.

*The cycle promise is not implemented.* `tools/task-graph/ops.mjs:622` — `cycleDetected: false,` — is a literal constant; no code path can set it true, while the same answer carries the note *"the DAG is rejected rather than sorted if a cycle appears; this corpus has none"*. The implementation is a memoised DFS whose cycle guard is `stack.includes(nxt)` (`tools/task-graph/derive.mjs:199-218`), which **silently truncates** a cyclic branch instead of rejecting the graph. A corpus with a dependency cycle would therefore produce a confident, wrong chain and an unconditional "no cycle". **Finding F4 (latent).**

### 3.4 `frontier` — evidence-backed

`tools/task-graph/ops.mjs:695` publishes the rule verbatim — *"the board status is not completed and every blocker names a board task whose status is completed — the board's own rule, so the graph and the board never disagree about readiness. A blocker that names no task is not completed, so the task is not ready."* — and `ops.mjs:696` keeps *"a requirement with no task"* out of *"ready tasks"*, which is the distinction the README table draws (`README.md:99`). The answer's `denominator {boardTasks:10, completedTasks:4, readyTasks:6, blockedTasks:0, requirementBlocks:138, requirementsWithNoTask:130}` is internally consistent (4 + 6 + 0 = 10) and cross-consistent with `coverage` (138 − 130 = 8 = `coveredByTask`). Every one of the 130 requirements-with-no-task carries `file` + `line`. A reader can re-derive the split from the board alone.

*Caveat:* the suite's frontier check (`test/swarm-graph.test.mjs:279`, `frontierText.includes('task-1')`) is a substring test over the whole answer; the id occurs whether or not the task is ready. The evidence for this verdict comes from the live run and the published rule, not from the suite.

### 3.5 `expansion` — partially evidenced

The discovery half is quantified: `denominator {discoveredWorkNodes:103, unpromoted:103, promoted:0, liveBoardTasks:10, ghostTaskIds:53, laneReports:83}` and `discoveryShape.counts {discovery:54, heading:46, bare-marker:3}`; 94 ghost-task entries, each anchored to the report line that produced it. The cross-check `ghostTaskIds:53` = `nodesByType.historical_task:53` confirms the denominator counts distinct ghost **nodes** while the array counts ghost **edges** — consistent, but the two names are close enough to mislead.

The promotion half is **not demonstrated**: `promoted = 0`, `unpromoted = 103`. The rule is stated honestly (`promotionSignal`: *"a discovered_work node counts as promoted when its own text names a live task id … The design §R2.2 `promoted_to` edge has no native home in this corpus — no board task carries a `discovers:` token"*), but on this corpus the split is a constant, so no reader can see the rule work. The suite's only expansion assertion is `typeof … === 'number'` (`test/swarm-graph.test.mjs:291`), which passes for `0`.

---

## 4. Two most consequential weaknesses, ranked

### W1 (Material) — the suite's five-question assertions cannot fail, so "843 checks passed" is not proof of the capability

**Evidence:** §2 — probe B keeps `test/swarm-graph.test.mjs:285` green with `scopeIntersectionCount=0`; probe C keeps `:274` green with `coveredByTask=0`; probe A keeps `:288` green with an empty chain; `:275` and `:291` accept `0`.

**Why it matters:** the branch's claim to have "the suite actually proves it" rests on those 65 checks. A regression that broke conflict detection, coverage accounting, the critical-path chain or discovery counting would leave the suite green. The only discriminating checks are structural (imports, envelope, determinism, read-only-ness, key parity).

### W2 (Material) — the shipped suite fails in a fresh checkout, and its header claims the opposite

**Evidence** (fresh-clone experiment):

```
RUN 1  (copy of index.js + package.json + tools/ + test/, NO .agents anywhere)
       SUITE CHECKS: 65
       1 CHECK(S) FAILED
       FAILED: the root resolution finds the workspace it runs in (null vs C:\Users\leroy\AppData\Local\Temp\freshclone-swarmgraph)
       exit=1
RUN 2  (same copy, an EMPTY .agents/ created in the copy root)
       SUITE CHECKS: 65
       ALL CHECKS PASSED
       exit=0
```

The cause is `test/swarm-graph.test.mjs:308` (`resolveRoot(undefined).root` must equal the repo root) combined with `resolveRoot`'s rule (`tools/task-graph/index.mjs`: an explicit root always wins, otherwise walk up from cwd looking for `.agents/`). The suite's own header (`test/swarm-graph.test.mjs:16`) says *"Nothing here reads the repository's own .agents/ corpus, so the suite passes in a checkout that has no .agents/"* — the run above shows that statement is false. **The suite is coupled to the very corpus it claims not to read, and the plugin's own test command is red for anyone who installs this branch.** (Ironically, the failing check is the only one in the file that *is* discriminating — it fails when the workspace cannot be resolved.)

---

## 5. Findings (severity-ordered)

| # | Severity | Finding | Evidence |
|---|---|---|---|
| F1 | Material | The `coverage` denominator (138 requirement blocks) is not reproducible from the raw artefacts by an independent count; it exists only under the tool's own unpublished block-parsing rule (`derive.mjs:263-383`). | my counts 119 / 82 / 80 vs tool 138; 14 sets and 83 reports do match |
| F2 | Material | In CLI and cache runs the "board" is the file `.agents/graph/board-snapshot.json`, not the live board; the answer's own evidence line still says *"live board write_scopes"*. Two sources of truth for the same question. | `tools/task-graph/build.mjs:24,30-33`; `team_task_list` → 1 task vs CLI `boardTasks:10` |
| F3 | Material | The suite's five-question assertions pass on empty answers (W1). | probes B/C/A against `test/swarm-graph.test.mjs:274,275,285,288,291` |
| F4 | Material (latent) | `cycleDetected: false` is a hard-coded constant and the documented cycle rejection is not implemented — the DFS silently truncates a cyclic branch. | `tools/task-graph/ops.mjs:622`; `tools/task-graph/derive.mjs:199-218` (`stack.includes`) |
| F5 | Material | The suite fails in a fresh checkout while its header says otherwise (W2). | fresh-clone RUN 1 (exit 1) vs RUN 2 (exit 0); `test/swarm-graph.test.mjs:16,308` |
| F6 | Non-blocking | `expansion` reports two similarly named counts for the same thing — `denominator.ghostTaskIds:53` (nodes) vs `ghostTasks.length:94` (edges); only the node count matches `nodesByType.historical_task:53`. | CLI expansion answer |
| F7 | Non-blocking | `frontier`'s suite check (`:279`) and `coverage`'s (`:274`) are substring tests over the whole answer rather than over the named field, so ids that appear in `uncovered` / `requirementsWithNoTask` satisfy them. | `test/swarm-graph.test.mjs:274,279` |
| F8 | Out of scope | The design requirements R1, R4, R6 and R7 are about the *design* and the plugin's other capabilities (policy text, graph-memory port, durability), not about this implementation; I did not review them. | `.agents/requirements/graph-task-capability.md` |

---

## 6. Hand re-derivation (required check)

Independent counts taken directly from the artefacts, compared with what the tool printed:

| Number | Independent method | Tool | Match |
|---|---|---|---|
| requirement sets | 14 files under `.agents/requirements/` | `requirementSets: 14` | **yes** |
| lane reports | 83 files under `.agents/reports/` | `laneReports: 83`, `report: 83` | **yes** |
| decisions | 12 files under `.agents/decisions/` | `nodesByType.decision: 12` | **yes** |
| board tasks | `team_task_list` → **1** task live | `boardTasks: 10` (snapshot) | **no** — see F2 |
| requirement blocks | headings-with-id **119**, `check:` lines **82**, `source:` lines **80** | `requirementBlocks: 138` | **no** — see F1 |
| coverage arithmetic | 138 − 130 uncovered = **8** | `coveredByTask: 8` | **yes** (internal) |
| frontier arithmetic | 10 − 4 completed = **6**, blocked **0** | `readyTasks: 6`, `blockedTasks: 0` | **yes** (internal) |
| ghost tasks | `historical_task` node count **53** | `denominator.ghostTaskIds: 53` | **yes** |

**Two numbers could not be reproduced** (138 and the board's 10-vs-1); both are reported as F1 and F2 rather than smoothed over.

---

## 7. Not covered / unverified

1. **The chain's two upstream edges were not opened.** I verified the chain's shape, its `source` file and `line` anchors and the quoted requirement text in the answer, but I did not open `.agents/requirements/dsh-capability-gap-fixes.md:109` or `.agents/requirements/verification-campaign.md` to confirm those lines exist as quoted — budget exhausted. The chain's two edges are therefore **not demonstrated** by me directly.
2. **`tools/task-graph/build.mjs` is not in the frozen target list.** I read only its board path/loader (one targeted read, §8), not the rest of the builder.
3. **`tools/task-graph/derive.mjs` was read to line 1124 of ~1200**; the tail (the expansion/return block) was not read.
4. **`tools/task-graph/build.mjs`'s cache writer and `.agents/graph/corpus-graph.json`'s provenance** were not audited — I used the derived graph, never the cache.
5. **The host path was not exercised.** `swarm_graph` was never called through the running host (no browser/host control in this lane), so `index.js:1617-1709` (registration, lazy import, live-board relay, render) was read, not run. The tool-level checks of `test/swarm-graph.test.mjs` (which do drive `index.js` against a stub host) were **not** re-run in isolation by me — the suite run covers them.
6. **The other 11 suites / 778 checks** of the 843 were not re-run; I ran `test/swarm-graph.test.mjs` only. The brief's "12 suites, 843 checks" figure was taken as given and not re-verified.
7. **The CLI's `--from-json` cache path** and the `degraded` path for a missing board were not exercised end-to-end.
8. **No cycle was constructed** to observe `cycleDetected` misbehaving — F4 is read from the code, not reproduced.

---

## 8. Deviations from the brief (declared)

1. **One targeted read beyond the frozen target list** (licensed as the single exception that answers a named acceptance criterion): `tools/task-graph/build.mjs`, greped for the board loader, to determine whether the CLI's board is live or a snapshot — required to state the `conflicts` evidence accurately (§3.2, F2).
2. **One coordination read** (`team_task_list`), which the global policy classes as coordination rather than investigation: used for the hand re-derivation of the board count in §6. It revealed the live-board/snapshot divergence.
3. **Investigation budget:** 20 read/investigation tool calls (the stated ceiling), plus the two calls above. The CLI runs (5), the suite run, the three probes and the fresh-clone experiment are all inside that count.

---

## 9. Conclusion

The capability does what `README.md:87-107` says it does — it derives a graph from the session's own artefacts, writes nothing, and answers five questions with denominators and `file:line` anchors; `frontier` is genuinely re-derivable, and `coverage`, `conflicts`, `critical_path` and `expansion` are anchored well enough to be *checked*, though only `coverage`'s arithmetic reproduces internally. What the branch does **not** have is proof: every one of the five-question checks in `test/swarm-graph.test.mjs` is a substring or type test that passes on an empty answer (three of them probe-proven), and the suite itself fails in a checkout without `.agents/` while claiming the opposite. Treat the tool's answers as *drafts to verify*, not as facts, until the suite asserts on the named fields and the denominator's derivation rule is published.
