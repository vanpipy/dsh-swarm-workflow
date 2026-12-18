# T5 — the shipped suite's five-question assertions must assert values, not substrings

Requirement: `task-graph-establishment/T5` (board task `task-13`, revision 2).
Lane: `path-fixer` (Developer). Working copy: `D:\project\dsh-plugins\dsh-swarm-workflow`
(branch `004-graph-task-capability`). Write scope: `test/swarm-graph.test.mjs` and this
report — nothing else was touched.

---

## 1. What you established — which assertions could not fail, and why

### 1.1 The defect (finding F3, `docs/validation/graph-lab/expectation-vs-defects.md:82`)

Every one of the five-question assertions in the shipped suite searched the **whole
serialised answer** for a string, instead of reading the field its name talks about.
Pristine file, `test/swarm-graph.test.mjs` (the copy kept at
`%TEMP%\t5-probe\swarm-graph.test.mjs.orig`):

| old line | old assertion (exact) | why it cannot fail |
| --- | --- | --- |
| 274 | `check('the coverage answer names the requirement ids', coverageText.includes('F1') && coverageText.includes('F2'), …)` | `coverageText` is `JSON.stringify(coverage?.result ?? {})` — the ids only have to appear **somewhere** in the answer |
| 275 | `check('the coverage answer carries the denominator it divided by', typeof coverage?.denominator?.requirementBlocks === 'number')` | a `typeof` test: any number passes, and the envelope denominator is present whatever the result says |
| 279 | `check('the frontier answer names the task that is ready', frontierText.includes('task-1'), …)` | `task-1` also occurs inside `blockedTasks` — the answer can name it as *not ready* and the check still passes (F3 names exactly this: on the lab corpus `task-1` occurs only inside `blockedTasks` while `readyTasks` are `task-102`/`task-104`) |
| 280 | `check('the frontier answer names the requirement with no task', frontierText.includes('F2'), …)` | `F2` occurs in `requirementsWithATask` and in the per-item summaries too |
| 281 | `check('the frontier states the rule the board applies', /completed/i.test(String(frontier?.result?.readyMeaning ?? '')) && …)` | reads one field, but only asserts that a word appears in it |
| 285 | `check('the conflicts answer names the shared scope', conflictsText.includes('src/'), …)` | `src/` also occurs in `declaredScopes`, so an answer with **no intersection at all** passes |
| 288 | `check('the critical path says which source it used', typeof critical?.result?.source === 'string' && critical.result.source.length > 0, …)` | says nothing about the chain, the cycle or the gate it also reports |
| 291 | `check('the expansion answer counts the discoveries', typeof expansion?.denominator?.discoveredWorkNodes === 'number')` | `typeof` test: `0` passes |
| 344 (tool level) | `check('the graph tool names the ids it found', JSON.stringify(answer.result).includes('F1'))` | the same substring search, one level up |

### 1.2 The live proof, in the shipped suite's own fixture

While rewriting the tool-level assertion the new value assertion **failed** on the
pristine fixture — and the reason is the defect itself:

```
FAILED: the graph tool names the ids it found (expected one covered requirement 'F1' covered by 'task-1', got [])
```

The tool's own coverage answer had `coveredByTask: []` — **nothing was covered** — and
`uncovered: ["F1","F2"]`. The old check passed anyway, because `F1` occurred in the
*uncovered* list: the check that says "the graph tool names the ids it found" was green
on an answer that had found nothing.

Probe `%TEMP%\t5-probe\probe-tool.mjs` (the repository was not modified) shows why the
tool's board was empty and what shape it needs:

```
##### text only (the fixture as it is)
coveredByTask=[]
uncovered=["F1","F2"]
##### description only (the real board shape)
coveredByTask=[{"id":"F1",...,"tasks":["task-1"]}]
uncovered=["F2"]
##### both text and description
coveredByTask=[{"id":"F1",...,"tasks":["task-1"]}]
uncovered=["F2"]
```

The plugin's board reader reads the **real board's** `description` field; the suite's
board stub handed it the module's internal shape (`text`), so the tool path was
exercised with a board whose tasks describe nothing.

### 1.3 The answer that satisfies every old assertion

The doctored answer used in §3 (`T5_MUTATE=empty-fields`) empties the **named field**
of each answer while the answer still mentions the ids elsewhere:

* `coverage`: `coveredByTask = []`, `coverageCounts.coveredByTask = 0`, `F1` still named
  in `perWorkItem[0].coveredByTaskIds`;
* `frontier`: `readyTasks = []`, `blockedTasks = [task-1]`, `F2` still in
  `requirementsWithNoTask`;
* `conflicts`: `scopeIntersections = []`, `scopeIntersectionCount = 0`, `src/` still in
  `declaredScopes`;
* `critical_path`: `longestChain = {}`, the `source` string still there;
* `expansion`: `discoveredWorkNodes = 0`, `unpromotedDiscoveredWork = []`.

Against that answer the **pristine suite passes 65/65** (§3.2). That is the defect in
one sentence: the shipped suite could not tell an answer that found nothing from an
answer that found everything.

---

## 2. What you changed

All edits are in `test/swarm-graph.test.mjs` (98 insertions, 14 deletions — the only
tracked file this lane touched).

| new line | before (substring over the whole answer) | after (a value in a named field) |
| --- | --- | --- |
| 284-289 | `'the coverage answer names the requirement ids'` — `coverageText.includes('F1') && coverageText.includes('F2')` | `'the coverage answer names the requirement ids it found covered and left uncovered'` — `result.coveredByTask` ids `=== ['F1']`, `result.coveredByTask[0].tasks === ['task-1']`, `result.uncovered` ids `=== ['F2']` |
| 291-298 | `'the coverage answer carries the denominator it divided by'` — `typeof coverage?.denominator?.requirementBlocks === 'number'` | same name — `result.coverageCounts.denominator === 2`, `result.coverageCounts.coveredByTask === 1`, `.uncoveredByTask === 1`, `.uncoveredByTaskAndReport === 1`, envelope `denominator.requirementBlocks === 2` |
| 302-306 | `'the frontier answer names the task that is ready'` — `frontierText.includes('task-1')` | same name — `result.readyTasks` task ids `=== ['task-1','task-2']`, `result.denominator.readyTasks === 2` |
| 308-312 | `'the frontier answer names the requirement with no task'` — `frontierText.includes('F2')` | same name — `result.requirementsWithNoTask` ids `=== ['F2']`, `result.requirementsWithATask` ids `=== ['F1']` |
| 314-324 | `'the frontier states the rule the board applies'` — regex over `result.readyMeaning` only | `'the frontier states the rule the board applies and counts what it found'` — the rule regex over `result.readyMeaning` **plus** `result.denominator.{readyTasks,blockedTasks,completedTasks,requirementsWithNoTask}` each `===` the length of the list it counted |
| 326-333 | `'the conflicts answer names the shared scope'` — `conflictsText.includes('src/')` | `'the conflicts answer names the shared scope and the tasks that share it'` — `result.scopeIntersectionCount === 1`, `result.scopeIntersections[0].sharedScopes === ['src/']`, `result.scopeIntersections[0].tasks === ['task-1','task-2']` |
| 335-346 | `'the critical path says which source it used'` — `typeof source === 'string' && source.length > 0` | `'the critical path reports its source, its chain and its gate'` — `result.source` non-empty, `result.cycleDetected === false`, `result.longestChain.lengthInNodes === 0`, `result.longestChain.lengthInEdges === 0`, `result.gatingItem === null`, `result.denominator.boardDependencyEdges === 0` |
| 348-358 | `'the expansion answer counts the discoveries'` — `typeof denominator.discoveredWorkNodes === 'number'` | `'the expansion answer counts the discoveries and names them'` — `result.denominator.discoveredWorkNodes === 1`, `.unpromoted === 1`, `.promoted === 0`, `result.unpromotedDiscoveredWork[0].node === 'discovered:fixture-lane.md:5'`, `result.promotedDiscoveredWork === []`, `result.discoveryShape.counts.heading === 1` |
| 422-427 | `'the graph tool names the ids it found'` — `JSON.stringify(answer.result).includes('F1')` | same name — `answer.result.coveredByTask` has length 1, `coveredByTask[0].id === 'F1'`, `coveredByTask[0].tasks === ['task-1']` |
| 387-401 | the board stub returned the module's internal task shape (`text`) | the stub returns the **board's** shape (`description`), derived from the same fixture tasks — so the tool path is exercised against a board that describes what the tasks do. The direct-op path keeps using `FIXTURE_BOARD` unchanged. |

Two helpers were added at 277-278 (`idList`, `taskIdList`); every assertion compares
**values** (`===` / deep-equal on a JSON-normalised array), and no assertion searches
the rendered answer any more.

**Check count.** The suite had 65 checks before and has 65 checks after; the whole
repository still reports `843 checks executed`. Nothing was split, merged, dropped or
added — the task's wording ("the check count must not DROP … growing is fine") and the
lead's brief ("the total must stay 843") are both satisfied by keeping it at 843.

**Fields used.** Every field asserted is in the five pinned result-key sets
(`docs/validation/graph-lab/expected.json`): `coverageCounts`, `coveredByTask`,
`uncovered`, `denominator`, `perWorkItem`, `orphanTasks`, `ghostTasks`;
`scopeIntersectionCount`, `scopeIntersections`, `declaredScopes`, `denominator`;
`source`, `cycleDetected`, `longestChain`, `gatingItem`, `denominator`;
`readyTasks`, `blockedTasks`, `completedTasks`, `requirementsWithNoTask`,
`requirementsWithATask`, `denominator`, `readyMeaning`;
`denominator`, `unpromotedDiscoveredWork`, `promotedDiscoveredWork`, `discoveryShape`.
No new result key was introduced.

---

## 3. Evidence

### 3.1 The suite, after the change

```
$ & 'C:\Program Files\Volta\node.exe' test/swarm-graph.test.mjs
SUITE CHECKS: 65
ALL CHECKS PASSED
EXIT=0

$ & 'C:\Program Files\Volta\node.exe' test/run.mjs
  swarm-graph.test.mjs     65 checks
  11 test suites, 843 checks executed (the policy self-check is step 12 of 12 and prints its own counters)

ALL SUITES PASSED (12 suites, 843 checks)
EXIT=0
```

### 3.2 The probe: the empty answer fails the new assertions and passed the old ones

Probe `%TEMP%\t5-probe\probe.mjs`: it copies the bundle to
`%TEMP%\t5-probe-copy`, replaces `tools/task-graph/index.mjs` with a wrapper that
mutates the answer, and runs the suite twice in that scratch copy — once with the
pristine suite file, once with the fixed one. **The repository is never modified.**
Modes: `none` (control), `empty-fields` (the named field is empty, the answer still
mentions the ids), `empty-result` (`result = {}`).

```
##### PRISTINE suite (before the fix) [T5_MUTATE=none] exit=0
##### tail: SUITE CHECKS: 65 | ALL CHECKS PASSED
##### failing checks (0):

##### PRISTINE suite (before the fix) [T5_MUTATE=empty-fields] exit=0
##### tail: SUITE CHECKS: 65 | ALL CHECKS PASSED
##### failing checks (0):          <-- the defect: an answer that found nothing passes 65/65

##### PRISTINE suite (before the fix) [T5_MUTATE=empty-result] exit=1
   FAILED: the coverage answer names the requirement ids ({})
   FAILED: the frontier answer names the task that is ready ({})
   FAILED: the frontier answer names the requirement with no task ({})
   FAILED: the frontier states the rule the board applies
   FAILED: the conflicts answer names the shared scope ({})
   FAILED: the critical path says which source it used
   FAILED: the graph tool names the ids it found

##### FIXED suite (after the fix) [T5_MUTATE=none] exit=0
##### tail: SUITE CHECKS: 65 | ALL CHECKS PASSED
##### failing checks (0):

##### FIXED suite (after the fix) [T5_MUTATE=empty-fields] exit=1
   FAILED: the coverage answer names the requirement ids it found covered and left uncovered (expected covered ['F1'] (by task-1) and uncovered ['F2'], got covered=[] uncovered=[{"id":"F2",…
   FAILED: the coverage answer carries the denominator it divided by (expected coverageCounts {denominator 2, coveredByTask 1, uncoveredByTask 1, uncoveredByTaskAndReport 1}, got {"coveredByTask":0,"uncoveredByTask":1,"uncoveredByTas…
   FAILED: the frontier answer names the task that is ready (expected ready tasks ['task-1','task-2'], got [])
   FAILED: the conflicts answer names the shared scope and the tasks that share it (expected one intersection over ['src/'] between task-1 and task-2, got count=0 intersections=[])
   FAILED: the critical path reports its source, its chain and its gate (expected a named source, no cycle, an empty chain (0 nodes / 0 edges) and no gate, got {"source":"requirement-file dependency edges",…,"longestChain":{},"gatingItem":null,…})
   FAILED: the expansion answer counts the discoveries and names them (expected 1 discovered work node, unpromoted and named, got {"discoveredWorkNodes":0,"unpromoted":0,…} / [])
   FAILED: the graph tool names the ids it found (expected one covered requirement 'F1' covered by 'task-1', got [])

##### FIXED suite (after the fix) [T5_MUTATE=empty-result] exit=1
   FAILED: the coverage answer names the requirement ids it found covered and left uncovered (expected covered ['F1'] (by task-1) and uncovered ['F2'], got covered=undefined uncovered=undefined)
   FAILED: the coverage answer carries the denominator it divided by (expected coverageCounts {denominator 2, coveredByTask 1, uncoveredByTask 1, uncoveredByTaskAndReport 1}, got undefined)
   FAILED: the frontier answer names the task that is ready (expected ready tasks ['task-1','task-2'], got undefined)
   FAILED: the frontier answer names the requirement with no task (expected F2 with no task and F1 with one, got noTask=undefined withTask=undefined)
   FAILED: the frontier states the rule the board applies and counts what it found (expected the denominator to match the lists it counted, got undefined)
   FAILED: the conflicts answer names the shared scope and the tasks that share it (expected one intersection over ['src/'] between task-1 and task-2, got count=undefined intersections=undefined)
   FAILED: the critical path reports its source, its chain and its gate (expected a named source, no cycle, an empty chain (0 nodes / 0 edges) and no gate, got {})
   FAILED: the expansion answer counts the discoveries and names them (expected 1 discovered work node, unpromoted and named, got undefined / undefined)
   FAILED: the graph tool names the ids it found (expected one covered requirement 'F1' covered by 'task-1', got undefined)

===== SUMMARY =====
pristine: exit=0 failing=0
pristine-empty-fields: exit=0 failing=0
pristine-empty-result: exit=1 failing=8
fixed-none: exit=0 failing=0
fixed-empty-fields: exit=1 failing=8
fixed-empty-result: exit=1 failing=10
```

(The "failing=8 / failing=10" counters in the summary count the `N CHECK(S) FAILED`
summary line as well as the `FAILED: …` lines; the real counts are 7 checks for
`empty-fields` and 9 checks for `empty-result`.)

Under `empty-fields` the fixed suite fails **7 of the 9 rewritten assertions**; the two
that stay green are the two whose field the doctored answer leaves truthful
(`requirementsWithNoTask` still names F2, and the frontier's denominator still agrees
with the lists it counted) — reported as they are, not papered over.

### 3.3 The repository state

```
$ git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain
 M README.md
 M test/swarm-graph.test.mjs          <-- this lane
 M tools/task-graph/build.mjs         <-- another lane, in flight
 M tools/task-graph/derive.mjs        <-- another lane, in flight
 M tools/task-graph/ops.mjs           <-- another lane, in flight
?? .agents/
?? docs/graph-capability/
?? docs/validation/graph-lab/fixtures/conventions/
?? docs/validation/graph-lab/tools/probe-fixtures.mjs

$ git -C D:\project\dsh-plugins\dsh-swarm-workflow diff --stat -- test/swarm-graph.test.mjs
 test/swarm-graph.test.mjs | 112 ++++++++++++++++++++++++++++++++++++++++------
 1 file changed, 98 insertions(+), 14 deletions(-)
```

`test/swarm-graph.test.mjs` is the only tracked file this lane changed; the other
entries are the in-flight work of the other lanes (README.md, tools/task-graph/*,
docs/graph-capability/, docs/validation/graph-lab/*) and were not touched.

---

## 4. What you did NOT cover

* **The lab bed** (`docs/validation/graph-lab/**`) — owned by another lane that is
  running; not read beyond the two files quoted above (`expectation-vs-defects.md`,
  `expected.json`), not edited, and the bed's numbers may move under this lane.
* **The other suites** — `test/run.mjs` was run end to end, but only
  `test/swarm-graph.test.mjs` was read and changed; the other eleven suites were not
  audited.
* **`tools/task-graph/**` and `index.js`** — read at most for the board shape the tool
  expects (empirically, through the probe); not modified, not reviewed.
* **The `docs/validation/graph-lab/expected.json` key sets beyond the five op result
  key sets** — the per-op *envelope* keys and the board variants in that file were not
  used as an oracle.
* **The graph-lab fixture corpus** (`docs/validation/graph-lab/fixtures/**`) — the
  probe uses the suite's own fixture workspace, not the lab corpus, so no claim is made
  about how the lab's own assertions behave.
* **`node test/run.mjs` under a second runtime** — the suite runner was run once, with
  the host's default model; no separate model matrix was exercised.
* **The check at `test/swarm-graph.test.mjs:305-308`** (the root resolution that needs
  a repository `.agents/`) was left as it is: it is environment-dependent, it is not one
  of the five questions, and the scratch copy in the probe carries a `.agents/`
  directory so it was not disturbed.

---

## 5. Failures

**One real failure was hit and fixed while working** (it is the defect, caught by the
new assertion):

```
$ & 'C:\Program Files\Volta\node.exe' test/swarm-graph.test.mjs
SUITE CHECKS: 65
1 CHECK(S) FAILED
FAILED: the graph tool names the ids it found (expected one covered requirement 'F1' covered by 'task-1', got [])
EXIT=1
```

Cause: the board stub returned the module's internal task shape (`text`), which the
plugin's board reader does not read — so the tool's answer covered nothing. Fixed by
the stub change at `test/swarm-graph.test.mjs:387-401`; the suite is green again (§3.1).

The same run also reported the whole repository as failing, because of this one check:

```
$ & 'C:\Program Files\Volta\node.exe' test/run.mjs
  swarm-graph.test.mjs     65 checks
  11 test suites, 843 checks executed …
1 of 12 SUITE(S) FAILED (843 checks executed)
EXIT=1
```

**No other failure occurred.** Every other red run in this report is a deliberate
mutation inside the scratch copy (§3.2), and the scratch copy is deleted by the probe
itself; the repository was never mutated by the probe.
