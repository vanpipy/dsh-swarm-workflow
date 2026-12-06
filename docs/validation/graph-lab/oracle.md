# graph-lab corpus oracle — independent denominators and the cycle-detection gap

> **Provenance.** This is the repository-committed copy of the read-only oracle lane's
> report, written to `.swarm/reports/graph-lab-corpus-oracle.md` (board task `task-2`).
> It is committed because the expected values of this lab must stay reproducible after the
> lab's own scratch space is gone — the same reason the other three beds are not in this
> repository. Nothing in it was edited except this banner.

**Work item:** graph-lab (test design for the plugin's graph capability)
**Fixture project:** `D:\project\swarm-lab`
**Code under test:** `D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\` (branch `004-graph-task-capability`, commit `c660e3c`)
**Lane:** read-only analyst. Board task: `task-2`.

## 0. Method (and why the numbers below are not the plugin's numbers)

The plugin prints its own denominators. A number the plugin prints is not evidence about
itself, so **every "expected" number in §3 was computed by reading the corpus files** and
applying the derivation rules stated in §2, and only then compared with what the plugin
prints.

How the derivation was performed: a throwaway script (`%TEMP%\graph-oracle-lab\oracle.mjs`,
deleted after the run — see §8) re-implements the rules of `derive.mjs` from scratch and
counts over the corpus, printing `file:line` for every hit. Every headline number was then
re-checked by a second, independent method: a separate one-liner that counts distinct
requirement ids, distinct `task-NN` references and distinct requirement-id mentions per
report directly from the raw files, and a directory glob over the whole `.swarm/` tree.

The two methods agree on every headline number. One of them (the script) had a defect on
its first run — it did not de-duplicate edges, so it reported 251 "edges" (one per
mention) where the plugin reports 76 (one per `type|from|to` triple). That difference is
itself evidence that the check discriminates: the *mention* count and the *edge* count are
different numbers, and only the de-duplicated one is the edge count.

Reference points that were **given** and **not** re-derived here: the plugin's own
output as measured by the Coordinator, and the note that the CLI needs `--root=<dir>`
(space form silently degrades). All CLI runs below use the `--root=` form.

---

## 1. Verdict for `task-2`

**`met`.**

* Denominators: independently computed for all five ops on `D:\project\swarm-lab`, every
  expected number derived from the corpus with `file:line` evidence — **§3** (and §3.1 for
  the node/edge census). All five ops' denominators **MATCH** the plugin's output.
* Cycle gap: **§5** — the corpus cannot produce a cycle (and I say why, with the rule and
  the corpus evidence); the minimal synthetic fixture that does produce one is specified
  file-by-file; the plugin was run on it and its actual behaviour is reported.
* Parsing rule: **§2**.
* Behaviours the corpus cannot exercise: **§6**.

What is *not* demonstrated is stated in **§7**.

---

## 2. The requirement-block parsing rule, in my own words

**Rule (stated independently of the code, then checked against it).** A requirement file is
a sequence of *blocks*. A block opens when a line carries an id and that id is followed by
a title: either a Markdown heading of level 2–4 whose first token is an id-shaped token
(`R-01`, `A-1`, `B12` — one to three capitals, an optional `-X` tail, an optional dash, an
optional capital, and one or two digits), or a plain line that *starts* with an id-shaped
token. A heading that carries no id **closes** the block that was open. Inside a block, a
line of the form `requirement:` / `check:` / `source:` (optionally bulleted, optionally
bolded, `:` or `：`) starts the corresponding field; **every following non-field,
non-heading line continues the field that was last started**. A block's fields are
therefore *accumulated*, not overwritten. The block's id is the id token; its title is the
rest of the heading. A block with no `requirement:` field falls back to the file preamble
plus its title. A block with no id at all gets a positional id `#<n>`.

**Where the code says it** (`tools/task-graph/derive.mjs`):

| element | derive.mjs |
|---|---|
| id-shaped token for a heading (`HEADING_ID_RE`), plain-line id (`PLAIN_ID_RE`), id token in prose (`ID_TOKEN_RE`) | 66–68 |
| the three field names and their line syntax (`FIELD_RE`) | 69 |
| field accumulation / continuation inside a block | 317–327 |
| a non-id heading closes the open block; an id heading opens one | 299–315 |
| block with no `requirement:` field → preamble + title | 365–367 |
| positional id `#<n>` when a block has no id | 369 |
| node id `req:<stem>:<id>`, work-item id `wi:<stem>`, one `contains` edge per block | 393–398, 400, 416 |
| mode selection (headed vs plain) | 290–297 |

**Can an independent reader reproduce the count? Yes.** The rule is fully derivable from
the code and from the file, and the count for this corpus is a plain fact about the file:
`textmetrics-lab.md` has **14** id-bearing `##` headings, at lines **31, 53, 82, 92, 120,
129, 141, 167, 176, 182, 191, 207, 225, 233**, with ids `R-01 … R-14`. No other id-bearing
heading exists in the file. (A reader who counts `requirement:` lines instead gets **18** —
the four blocks R-01, R-04, R-07 and R-12 carry a second `requirement:`/`check:`/`source:`
triple in their "increment" paragraphs, at lines 43–51, 107–118, 150–165 and 214–223.
The field-accumulation rule is what makes the answer 14 and not 18. This is the one place
where a naive oracle and the plugin's rule disagree, and the rule is stated above so the
next reader can check it.)

---

## 3. Expected vs observed — the five ops on `D:\project\swarm-lab`

"Expected" = counted from the corpus. "Observed" = what
`node tools/task-graph/cli.mjs <op> --root=D:\project\swarm-lab` printed
(all five runs exited **0**).

### 3.0 corpus facts used as the oracle's inputs

| fact | expected value | how it was derived (evidence) |
|---|---|---|
| requirement sets | **1** | `.swarm/requirements/` holds exactly one `.md`: `textmetrics-lab.md` (glob over the whole `.swarm/` tree returns 7 files, listed in §7) |
| requirement blocks | **14** | `textmetrics-lab.md` lines 31, 53, 82, 92, 120, 129, 141, 167, 176, 182, 191, 207, 225, 233 (`## R-01` … `## R-14`); 18 `requirement:` lines exist but only 14 blocks (see §2) |
| requirement ids | **14**, all unique corpus-wide | ids `R-01`…`R-14`; no id occurs twice (duplicate check over all blocks → none) |
| `id:` fields | **0** | scan of every line of `textmetrics-lab.md` for an `id:` field → none; every id is written literally in its heading ⇒ all 14 ids are *written*, 0 are *derived* |
| lane reports | **3** | `.swarm/reports/` → `lab-acceptance-r5.md`, `lab-metrics.md`, `lab-review-r3.md` (the two self-describing files `corpus-graph-findings.md` / `graph-ops-prototype.md` excluded by `derive.mjs:524`, and neither is present) |
| decisions | **1** | `.swarm/decisions/2026-11-26-textmetrics-lab-design.md` |
| board tasks | **0** | there is **no** `.swarm/graph/` directory and no board snapshot file anywhere under `.swarm/` (the whole tree is the 7 files in §7); no `--board=` file was passed, so the board is absent ⇒ `derive.mjs:92–99` normalises it to `tasks: []` |
| historical / ghost task ids | **8** | `task-70` (`lab-metrics.md:39`), `task-71` (`:40`), `task-72` (`:40`), `task-73` (`:41`), `task-74` (`:41`, `lab-review-r3.md:4`), `task-75` (`lab-metrics.md:42`), `task-76` (`lab-acceptance-r5.md:8`, `lab-metrics.md:43`, `lab-review-r3.md:88`), `task-77` (`lab-metrics.md:43`) |
| discovered-work (follow-up) markers | **2** | `lab-acceptance-r5.md:520` — `## Lead's follow-up (written after this report, by the Coordinator)` (matches `follow-up`); `lab-review-r3.md:148` — `- **R-07 / R-11 / R-12 / R-14** — the known-open items assigned to task-76; …` (matches the substring `open item` inside `known-open items`). Both lines are longer than 12 characters after whitespace normalisation, which the rule requires. |
| repository files the reports name (and exist on disk) | **1** — `README.md` | `REPO_FILE_RE` only recognises `md/mjs/js/json/yml/yaml/ps1/svg/txt/html/ts/cjs/mts` (`derive.mjs:81–82`), so `pyproject.toml`, `src/textmetrics/*.py` and `tests/*.py` are invisible to the graph. `README.md` is named at `lab-acceptance-r5.md:88,89`, `lab-metrics.md:247`, `lab-review-r3.md:32,149`. |
| files a report claims to have **written** | **1** — `README.md`, by `lab-acceptance-r5.md` | the write verb is on the line at `lab-acceptance-r5.md:88` and on the *previous* line for `:89` (`derive.mjs:684–685` accepts the verb on the current or the preceding line) ⇒ one `writes` edge `lab-acceptance-r5 → README.md`. The other two reports mention `README.md` without a write verb ⇒ `references` edges (`lab-metrics.md:247`, `lab-review-r3.md:32,149` → one edge each). |
| ownership claims (`owns` edges) | **0** | `OWN_RE` *does* match `lab-acceptance-r5.md:51` (`Files written by me: **this report only**.`) and `lab-review-r3.md:5` (`**Only file written:** this report`), but neither line names a repository file, so no `owns` edge is created |
| work-item `depends_on` edges | **0** | the rule is: *a requirement set of work item B cites, in its `source:` field, a report or a requirement set that belongs to work item A* (`derive.mjs:829–860`). The 18 `source:` lines of `textmetrics-lab.md` (41, 51, 80, 90, 105, 118, 127, 139, 148, 164, 174, 180, 189, 195, 212, 223, 231, 238) contain **no** `.swarm/reports/*.md` and **no** `.swarm/requirements/*.md` pointer — they cite bare ids (`R-01`, `R-04`, `R-11`), prose, or source paths (`src/textmetrics/core.py`, `src/textmetrics/cli.py`). **Near-miss:** `textmetrics-lab.md:18` mentions `.swarm/reports/lab-review-r3.md` and "the task-73 report", but that line is preamble prose, not a `source:` field, so it creates no edge. |

### 3.1 the table

**`coverage`** — denominator `{requirementBlocks, requirementSets, boardTasks, writtenIds, derivedIds, laneReports}`

| expected field | expected | derivation (file:line) | observed | verdict |
|---|---|---|---|---|
| requirementBlocks | 14 | `textmetrics-lab.md:31,53,82,92,120,129,141,167,176,182,191,207,225,233` | 14 | **MATCH** |
| requirementSets | 1 | only `.md` under `.swarm/requirements/` is `textmetrics-lab.md` | 1 | **MATCH** |
| boardTasks | 0 | no `.swarm/graph/`, no board snapshot, no `--board` file | 0 | **MATCH** |
| writtenIds | 14 | every id is literally in its `## R-NN` heading; no `id:` field exists | 14 | **MATCH** |
| derivedIds | 0 | no `id:` field anywhere in the requirement set | 0 | **MATCH** |
| laneReports | 3 | the three files in `.swarm/reports/` | 3 | **MATCH** |
| coverageCounts.coveredByTask / denominator | 0 / 14 | no board task names any id ⇒ every requirement is uncovered | 0 / 14 | **MATCH** |
| uncovered | 14 | same | 14 | **MATCH** |
| ghostTasks.count | 8 | `task-70`…`task-77` (first sightings above) | 8 | **MATCH** |

**`conflicts`** — denominator `{boardTasks, declaredWriteScopes, filesWithOwnershipClaims, filesWrittenByAnyReport}`

| expected field | expected | derivation | observed | verdict |
|---|---|---|---|---|
| boardTasks | 0 | no board | 0 | **MATCH** |
| declaredWriteScopes | 0 | no board task ⇒ no declared scope | 0 | **MATCH** |
| filesWithOwnershipClaims | 0 | the two `OWN_RE` lines (`lab-acceptance-r5.md:51`, `lab-review-r3.md:5`) name no repository file | 0 | **MATCH** |
| filesWrittenByAnyReport | 1 | `README.md`, written by `lab-acceptance-r5.md:88–89` | 1 | **MATCH** |
| twoLaneFileClaimCount / multiWriterFileCount / scopeIntersectionCount | 0 / 0 / 0 | one report owns the only file; no board | 0 / 0 / 0 | **MATCH** |

**`critical_path`** — denominator `{boardTasks, boardTasksWithBlockers, boardDependencyEdges, requirementFileDependencyEdges}`

| expected field | expected | derivation | observed | verdict |
|---|---|---|---|---|
| boardTasks | 0 | no board | 0 | **MATCH** |
| boardTasksWithBlockers | 0 | no board task exists | 0 | **MATCH** |
| boardDependencyEdges | 0 | no board | 0 | **MATCH** |
| requirementFileDependencyEdges | **0** | no `source:` field names another work item's report or requirement set (18 source lines enumerated in §3.0) | 0 | **MATCH** |
| longestChain | length 0, path `[]` | zero `depends_on` edges ⇒ no chain | `{"length":0,"lengthInNodes":0,"lengthInEdges":0,"path":[],"edges":[]}` | **MATCH** |
| cycleDetected | `false` | no cycle exists | `false` | **MATCH (but vacuous — see §5)** |

**`frontier`** — denominator `{boardTasks, completedTasks, readyTasks, blockedTasks, requirementBlocks, requirementsWithNoTask}`

| expected field | expected | derivation | observed | verdict |
|---|---|---|---|---|
| boardTasks | 0 | no board | 0 | **MATCH** |
| completedTasks / readyTasks / blockedTasks | 0 / 0 / 0 | no board task ⇒ no task is ready, blocked or completed | 0 / 0 / 0 | **MATCH** |
| requirementBlocks | 14 | as above | 14 | **MATCH** |
| requirementsWithNoTask | 14 | no board task names any id ⇒ every requirement has no task | 14 | **MATCH** |

**`expansion`** — denominator `{discoveredWorkNodes, unpromoted, promoted, liveBoardTasks, ghostTaskIds, laneReports}`

| expected field | expected | derivation | observed | verdict |
|---|---|---|---|---|
| discoveredWorkNodes | 2 | `lab-acceptance-r5.md:520`, `lab-review-r3.md:148` | 2 | **MATCH** |
| unpromoted | 2 | neither marker names a live task id, and there is no live board | 2 | **MATCH** |
| promoted | 0 | same | 0 | **MATCH** |
| liveBoardTasks | 0 | no board | 0 | **MATCH** |
| ghostTaskIds | 8 | `task-70`…`task-77` | 8 | **MATCH** |
| laneReports | 3 | the three report files | 3 | **MATCH** |
| discoveryShape.counts | `{discovery:1, heading:1, bare-marker:0}` | `:520` is a heading-shaped marker, `:148` is a content line | same | **MATCH** |

### 3.2 node and edge census (the graph-level numbers)

| expected | derivation | observed | verdict |
|---|---|---|---|
| **30 nodes** `{work_item:1, requirement:14, report:3, historical_task:8, file:1, discovered_work:2, decision:1}` | 1 requirement file ⇒ 1 work item; 14 blocks ⇒ 14 requirement nodes; 3 report files; 8 distinct `task-NN`; 1 existing repo file named by a report (`README.md`); 2 follow-up markers; 1 decision file | 30, identical breakdown | **MATCH** |
| **76 edges** `{contains:17, covers:42, produced_by:11, writes:1, discovers:2, references:2, informs:1}` | `contains` = 14 (wi→requirement, one per block) + 3 (wi→report) = 17; `covers` = 14 distinct ids named × 3 reports = 42; `produced_by` = distinct (report, task) pairs = 1 (`lab-acceptance-r5`→`task-76`) + 8 (`lab-metrics`→70…77) + 2 (`lab-review-r3`→74, 76) = 11; `writes` 1 (`lab-acceptance-r5`→`README.md`); `references` 2 (`lab-metrics`→`README.md`, `lab-review-r3`→`README.md`); `discovers` 2; `informs` 1 (decision → `wi:textmetrics-lab`) | 76, identical breakdown | **MATCH** |
| all five ops `degraded: true`, reason `board unavailable` | no board ⇒ the "board available" check fails (`ops.mjs:846–851`) | `degraded: true` in all five | **MATCH** |

**One wording observation, not a mismatch:** the `degradedReason` string the plugin prints is
`board available: board unavailable (design §R4.2 degrade: "board unavailable")` — the
check is *named* "board available" while reporting `ok: false`, so the sentence reads
backwards. If a test pins this string, it must pin **this** string, not a tidier one
(`ops.mjs:791–798`, `ops.mjs:846–851`).

---

## 4. The corpus is a sound fixture — with one blind spot

The corpus exercises the *artefact* side of the graph well: three reports with different
owners, three different report styles, a decision file, requirement blocks with a
two-paragraph (increment) shape, a requirement id that appears in every report, and a
report that writes a file another report only mentions. Every denominator the five ops
report is reproducible by hand from the corpus, with no board and no plugin output
involved. That is the property `task-2` asks for, and it holds.

The blind spot is structural, and it is the same one the cycle question runs into: **the
corpus has exactly one work item, so it can produce no work-item dependency edge at all.**
Everything that depends on that edge — a non-empty chain, a gating item, downstream
gating counts, `evidenced_by`, and any cycle — is unreachable from this corpus.

---

## 5. The cycle-detection gap

### 5.1 can this corpus produce a dependency cycle? **No.**

The only edges that can form a cycle here are work-item `depends_on` edges
(`derive.mjs:829–860`), because the board is empty and therefore contributes no
`blocked_by` edges at all. The rule is:

> a requirement set of work item B cites, in its **`source:` field**, a report or a
> requirement set that **belongs to work item A** ⇒ edge `wi:B --depends_on--> wi:A`;
> the edge is skipped when A and B are the same work item, and duplicates are collapsed
> per `B->A` pair (`derive.mjs:847–850`).

Applied to this corpus: there is **one** work item (`textmetrics-lab`, the only
requirement set), and **none** of the 18 `source:` fields of
`.swarm/requirements/textmetrics-lab.md` (lines 41, 51, 80, 90, 105, 118, 127, 139, 148,
164, 174, 180, 189, 195, 212, 223, 231, 238) contains a `.swarm/reports/*.md` or
`.swarm/requirements/*.md` pointer. So the derived edge set is empty — the plugin agrees:
`requirementFileDependencyEdges: 0`. With zero (or, by the rule above, only
self-referential) edges, a cycle is not merely unlikely, it is **unreachable**.

The corpus does contain a **near-miss** that must stay a near-miss:
`.swarm/requirements/textmetrics-lab.md:18` names `.swarm/reports/lab-review-r3.md` and
"the task-73 report", but that line is preamble prose, not a `source:` field, and the
requirement file is not scanned for `task-NN` references at all (only reports are,
`derive.mjs:604–669`). If a future fixture "fixes" this by moving the reference into a
`source:` field, the corpus would suddenly grow a self-referential work-item edge — which
the rule explicitly suppresses (`derive.mjs:847`).

### 5.2 the minimal synthetic fixture that does produce a cycle

Two work items, two requirement sets, two reports — **four files**, nothing else. The
edge is created by the *source:* field of each requirement set pointing at the *other*
work item's report.

Location (throwaway, deleted after the run):
`%TEMP%\graph-oracle-lab\cycle-fixture\` (i.e.
`C:\Users\leroy\AppData\Local\Temp\graph-oracle-lab\cycle-fixture\`)

```
cycle-fixture/.swarm/requirements/alpha.md
    # Alpha

    ## A-1 Alpha requirement

    requirement: alpha must hold
    check: the alpha check
    source: `.swarm/reports/beta-report.md`

cycle-fixture/.swarm/requirements/beta.md
    # Beta

    ## B-1 Beta requirement

    requirement: beta must hold
    check: the beta check
    source: `.swarm/reports/alpha-report.md`

cycle-fixture/.swarm/reports/alpha-report.md
    # Alpha report

    Work item: alpha

    alpha did the alpha work.

cycle-fixture/.swarm/reports/beta-report.md
    # Beta report

    Work item: beta

    beta did the beta work.
```

Why this is minimal and why it works:

* `alpha.md` gives work item `alpha` (the stem of the requirement file is the work-item
  name, `derive.mjs:390–394`); `beta.md` gives work item `beta`.
* `alpha.md`'s `source:` names `.swarm/reports/beta-report.md`; that file exists, so it is
  a report pointer (`derive.mjs:539, 542–547`) and its owner is `beta`, because the report
  file name starts with the stem `beta` (`derive.mjs:564–572`, rule R-WORKITEM-PREFIX) ⇒
  edge `wi:alpha --depends_on--> wi:beta`.
* `beta.md`'s `source:` names `.swarm/reports/alpha-report.md` (owner `alpha`) ⇒ edge
  `wi:beta --depends_on--> wi:alpha`.
* The report bodies only have to exist and say which work item they belong to; the
  file-name prefix already decides ownership, so the `Work item:` line is redundant but
  harmless (and keeps the fixture readable if the prefix rule ever changes).

### 5.3 what the plugin actually did with it

Command (all five ops were run, every one exited **0**, no crash, no stack trace, no
warning):

```
node D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\cli.mjs critical_path --root=<fixture>
```

Plugin output for `critical_path` on the cycle fixture (verbatim from the run):

```
inputs.graph.nodesByType = {work_item:2, requirement:2, report:2}
inputs.graph.edgesByType = {contains:4, evidenced_by:2, depends_on:2}
denominator = {boardTasks:0, boardTasksWithBlockers:0, boardDependencyEdges:0,
               requirementFileDependencyEdges:2}
source       = "requirement-file dependency edges"
sourceReason = "the live board carries 0 blocked_by edges across 0 tasks — the board has no
                dependency structure at all — so the requirement-file dependency edges
                (2 edges, rule R-WORKITEM-DEP) are the only depends_on edges that exist"
allDependencyEdges = [
  {from:"wi:alpha", to:"wi:beta",  via:"requirement A-1 cites .swarm/reports/beta-report.md",
   source:".swarm/requirements/alpha.md", line:3},
  {from:"wi:beta",  to:"wi:alpha", via:"requirement B-1 cites .swarm/reports/alpha-report.md",
   source:".swarm/requirements/beta.md", line:3}]
longestChain = {length:1, lengthInNodes:1, lengthInEdges:0, path:["wi:alpha"], edges:[]}
cycleDetected = false
note = "the DAG is rejected rather than sorted if a cycle appears; this corpus has none"
gatingItem = {node:"wi:alpha", label:"alpha", type:"work_item",
              gates:{requirementBlocks:1, laneReports:1, downstreamWorkItems:2},
              downstream:["wi:beta","wi:alpha"]}
```

**This is the material gap, and it is four separate defects in one answer:**

1. **`cycleDetected: false` is hardcoded.** `ops.mjs:622` is a literal `false`; the note on
   `ops.mjs:623` is a literal string. A grep for `cycle` across the whole
   `tools/task-graph/` directory returns **exactly two hits** — `ops.mjs:622` and
   `ops.mjs:623` — so no cycle detection exists anywhere in the module (checked by me
   across `cli.mjs`, `derive.mjs`, `ops.mjs`, `build.mjs`, `index.mjs`).
2. **The note is a false statement on a corpus that has a cycle.** It says "this corpus has
   none" while the same answer lists the two edges that form one.
3. **The chain is silently truncated, not rejected.** The note claims "the DAG is rejected
   rather than sorted if a cycle appears" — but nothing rejects it. `longestChain`
   (`derive.mjs:199–218`) walks the adjacency with a DFS stack and simply *skips* a
   neighbour that is already on the stack (`if (stack.includes(nxt)) continue;`,
   `derive.mjs:205`), so the back-edge is dropped and the walk returns a finite path. The
   answer reports `lengthInEdges: 0` — **a zero-edge chain** — while its own
   `sourceReason` states that two dependency edges exist. A consumer reading
   `longestChain.length` sees "1" and believes it has found a critical path.
4. **The gating item gates itself.** `gatingItem.downstream` is `["wi:beta","wi:alpha"]`
   and `gates.downstreamWorkItems` is `2` — the answer says `wi:alpha` is the item every
   other item waits for, and lists `wi:alpha` itself among the items downstream of it. The
   downstream walk (`ops.mjs:560–572`) has no visited-set guard, so it walks the cycle
   forever until it revisits a node.

None of this is an error the caller can see: exit code 0, valid JSON, `degraded: true`
only because the board is missing — the *same* degradation every corpus without a board
produces, so it carries no signal that something is wrong.

The other four ops on the cycle fixture are equally silent: `coverage`, `frontier`,
`expansion` and `conflicts` all exit 0 and report their ordinary denominators
(`requirementBlocks:2`, `requirementSets:2`, `boardTasks:0`, …); nothing anywhere reports
that the graph is cyclic.

### 5.4 what a test should assert (the Coordinator's job, stated as the oracle)

* `cycleDetected` must become a computed value, and on the §5.2 fixture it must be `true`.
* The op must not report a chain for a cyclic graph without saying so: the honest answer is
  either "no critical path — the dependency graph contains a cycle" or an explicit
  `cycleDetected: true` plus the cycle's members.
* The claim on `ops.mjs:623` ("this corpus has none") is a constant dressed as a finding.
  A test that only ever runs against a corpus without cycles cannot tell it apart from a
  real detection — that is exactly the check that cannot fail.

---

## 6. Behaviours this corpus CANNOT exercise (candidates for synthetic fixtures)

Everything in this list is unreachable from `D:\project\swarm-lab` as it stands. Each item
names the fixture shape that would reach it.

**Board-dependent (the whole board half of the design):**
1. a `task:` node and `covers` edges from a board task to a requirement (`coverage.coveredByTask`, `coverage.orphanTasks`) — needs a `--board` file whose task `description` names `R-01`.
2. readiness: `frontier.readyTasks` / `blockedTasks` / `completedTasks`, including the rule "a blocker that names no task is not completed, so the task is not ready" (`ops.mjs:695`).
3. `coverage.uncoveredByTaskButEvidencedByReport` and `coverage.uncoveredByTaskAndReport` — the difference between *task-covered* and *report-evidenced*.
4. board write scopes: `conflicts.declaredWriteScopes`, `scopeIntersections`, `intraTaskPrefixScopes`, `undeclaredScopeWrites`, `boardTaskActualWrites` — needs two tasks with intersecting `writeScopes`.
5. board dependency edges (`blocked_by`) → `critical_path` takes its **board** branch (`useBoard = true`, `ops.mjs:531–533`), which this corpus never reaches, plus `boardChainLength`.
6. promotion of a discovered-work marker to a live board task (`expansion.promoted`, `promotedDiscoveredWork`) and the `discovers:` token convention the promotion signal looks for (`ops.mjs:760`).
7. a report naming a **live** board task id → `produced_by` to `task:` instead of `histtask:`. In this corpus all 11 `produced_by` edges are ghost edges.
8. a decision file citing a board task id → an `informs` edge to that task (`derive.mjs:814–825`); the corpus decision cites `task-73`/`task-74` but there is no board.
9. `degraded: false` — every one of the five ops is degraded here, so the *non-degraded* envelope and its `degradationChecks` are untested.

**Work-item / multi-work-item dependent:**
10. **any** work-item `depends_on` edge ⇒ a non-empty chain, a `gatingItem`, `gates.*` counts, `downstream`, and (with two work items) a cycle — the corpus has one work item.
11. `evidenced_by` edges (a `source:` field that names a report) — 0 in this corpus; the §5.2 fixture produces 2.
12. a second work item in the corpus at all ⇒ `perWorkItem` breakdowns, `coverage.perWorkItem`, `frontier` per-work-item views.

**Corpus-shape dependent:**
13. ambiguous requirement ids (the same id in two work items) → `coverage.idCollisions`, `ambiguousIdCount` — this corpus has 14 unique ids.
14. *derived* ids (the `id:` line convention) → `coverage.idOrigins.derived` is 0 here by construction.
15. two reports claiming/writing the same file → `conflicts.filesWithOwnershipClaims`, `twoLaneFileClaims`, `multiWriterFiles` (this corpus has exactly one file node, written by one report).
16. a report that names no work item → `expansion.reportsWithoutWorkItem` (all three reports name theirs).
17. the self-report exclusion (`derive.mjs:524`) — neither `corpus-graph-findings.md` nor `graph-ops-prototype.md` exists in this corpus.
18. a `source:` pointer to a file that does not exist → the dangling-evidence path.
19. non-`.md` artefacts — `REPO_FILE_RE` (`derive.mjs:81–82`) does not match `.py` or `.toml`, so `pyproject.toml`, `src/textmetrics/*.py` and `tests/*.py` can never become `file:` nodes; a fixture cannot exercise them either, and that blindness should be asserted rather than assumed.
20. a follow-up marker in the "bare-marker" shape — the corpus has 1 heading-shaped and 1 content-shaped marker, 0 bare-marker (`ops.mjs:763–766`).
21. a requirement file with no id-bearing heading (the plain/positional-id mode, `derive.mjs:290–297, 369`) — the corpus is entirely in headed mode.

---

## 7. What I could NOT determine

* **I did not read** `test\swarm-graph.test.mjs`, `cli.mjs`, `build.mjs`, `index.mjs`, the rest of `derive.mjs` (1125–1194), the two probes under `.swarm/probes/`, or the whole of `textmetrics-lab.md` beyond the lines cited. The probes are `.py` and cannot enter the graph (the extension list of `REPO_FILE_RE` excludes `.py`), so they are irrelevant to the denominators; I did not verify that claim by reading them.
* **The `written` vs `derived` id-origin rule was not read in the code.** The expected values (14 written / 0 derived) were derived from the corpus (ids appear literally in headings; no `id:` field exists) and confirmed against the plugin's output, but the code that assigns the origin lives in `ops.mjs`/`derive.mjs` in a range I did not read. If the plan needs that rule stated exactly, it is unverified here.
* **I did not re-derive the CLI's `--root <dir>` mis-parse** (given as known evidence). All my runs used `--root=<dir>`, and all five exited 0 with a correct `root` in `inputs.graph.root`.
* **I did not verify the board path.** I did not run the plugin with a synthetic `--board` file, because the ACs ask for a *cycle* fixture and a board is not needed to produce one; the board-dependent behaviours in §6 are listed from the code, not demonstrated by a run. A fixture with a board is still needed before those items can be asserted.
* **Line-count conventions:** where I cite a corpus line (e.g. `lab-review-r3.md:148`) the number is the 1-based index of the line in the file as split on line breaks; the plugin's `report.lines` property counts the trailing empty element as well, so it differs by one from a plain "number of lines" reading. Every cited line is a real line of the file.
* **One caveat about my own method:** my re-implementation of the derivation initially did not de-duplicate edges (251 instead of 76); the numbers in §3 are the de-duplicated ones, cross-checked by a second independent counting method (distinct requirement ids per report, distinct `task-NN` per report) that agreed on every headline value.

---

## 8. Reproduction

```powershell
# five ops on the real corpus (all exit 0)
node D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\cli.mjs coverage     --root=D:\project\swarm-lab
node D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\cli.mjs conflicts    --root=D:\project\swarm-lab
node D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\cli.mjs critical_path --root=D:\project\swarm-lab
node D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\cli.mjs frontier     --root=D:\project\swarm-lab
node D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\cli.mjs expansion    --root=D:\project\swarm-lab

# the cycle fixture of §5.2 (four files, content given verbatim above)
node D:\project\dsh-plugins\dsh-swarm-workflow\tools\task-graph\cli.mjs critical_path --root=<fixture>
#   => cycleDetected: false, longestChain.lengthInEdges: 0, gatingItem.downstream contains wi:alpha itself
```

Everything I created lives under `%TEMP%\graph-oracle-lab\` (the counting script
`oracle.mjs`, the five captured op outputs, the fixture directory). **That directory was
deleted when the lane finished.** Nothing under `D:\project\swarm-lab\` was modified, and
nothing in the plugin repository was modified except this report file.
