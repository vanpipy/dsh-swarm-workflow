# T1 refresh — `docs/graph-capability/README.md`

**Requirement:** `task-graph-establishment/T1` (requirement of record:
`.agents/requirements/task-graph-establishment.md`, block T1). The file wins over
the brief; this refresh found no disagreement between the brief and the T1
block — the refresh is a re-measurement of the same deliverable, and the T1
block's checks (vocabulary in one place; every name checkable by `file:line`;
the board snapshot labelled a cache) still hold.

**Lane:** `graph-definer`, follow-up refresh (2026-12-06).

---

## 1. What changed

One file: `docs/graph-capability/README.md` — 340 lines, 26,137 bytes, LF-only
(CR = 0), no trailing whitespace. No other file was edited in this refresh.
`git status --porcelain` (verbatim):

```
 M README.md
 M tools/task-graph/build.mjs
 M tools/task-graph/derive.mjs
?? .agents/
?? docs/graph-capability/
```

`README.md` and `tools/task-graph/build.mjs` are this lane's first-pass
changes, untouched here; `tools/task-graph/derive.mjs` is the parallel lane's.

### 1.1 The banner (`:8-15`)

**Before:** "`tools/task-graph/derive.mjs` was being edited in parallel by the
`id-reader` lane while this document was written, so the **symbol names** below
are the stable anchor and a line number may have drifted by a few lines. §7 and
§9 say plainly which behaviour is committed and which is a working-tree change."

**After:** the banner names both concurrent lanes ("one landed the `id:`-field
reader and the requirement-set path fix, one is implementing the promotion
path"), keeps the symbol names and the rule ids (`R-*`, `OP-*`) as the stable
anchor, and points at §7 / §9 / §10 as the three places that state what the
reader honours, what it does not, and the measured numbers behind both.

### 1.2 §7 — the id conventions table (`:182-187`) and the paragraph under it (`:189-194`)

**Row 1 — the requirement block `id:` field**

- Before (`:179`): "**Yes, in the working tree** — the `id-reader` lane's change
  was present but uncommitted when this document was written. … A block with no
  recognised id falls back to a positional id (`derive.mjs:408`)."
- After (`:184`): "**Yes.** The reader honours the field today, and the corpus
  now uses the convention: all 153 requirement blocks carry a written id, so a
  fresh derivation reports `writtenIds=153, derivedIds=0` — no block falls back
  to a positional id (§10). The three *other* fields are still read only as
  `requirement`, `check` and `source` (`FIELD_RE`, `derive.mjs:69`); a heading
  id (`HEADING_ID_RE`, `:67`) and a bare id line (`PLAIN_ID_RE`, `:68`) are read
  as well."
- The "where it is parsed" cell now names the precedence exactly:
  "`ID_FIELD_RE` (`derive.mjs:71`), read at `derive.mjs:321` (the heading
  branch), `:360` and `:384` (the two plain-text branches); the written value
  must match `ID_VALUE_RE` (`:73`); **a written id outranks the heading token**
  (`derive.mjs:324-325`), and the id line is metadata — it never becomes prose
  (`:330`); a block with no recognised id falls back to a positional id
  (`derive.mjs:409`, where the block id is `b.id` or the positional `#` plus the
  block number)".

**Row 2 — the task's set mention + id citation**

- Before (`:180`): "**Yes**, with one defect: the set path pattern matches
  forward slashes only (`derive.mjs:76`), so a task that writes
  `.agents\requirements\<set>.md` derives no edge."
- After (`:185`): "**Yes**, and the path separator no longer limits it:
  `REQ_SET_PATH_RE` (`derive.mjs:77`) matches either separator
  (`/\.agents[\\/]requirements[\\/][A-Za-z0-9._-]+\.md/g`). Measured on 2026-12-06:
  a one-task board naming `graph-task-capability.md` derives the same single
  `satisfies` edge (`R2`) in the POSIX form and in the Windows form; on the live
  board the covered set grew from 12 ids to 16 (`coveredByTask=16`), and the
  number of ambiguous ids did not change (`ambiguousIdCount=7`)."

**Row 4 — the promotion path**

- Before (`:182`): "**No.** The relation is *computed*, never stored
  (`ops.mjs:45-90`): no board task in the corpus carries a `discovers:` token,
  so every discovered finding is reported as unpromoted."
- After (`:187`): "**In flight — not in the reader yet.** No board task in the
  corpus carries a `discovers:` token, so the relation is still computed, never
  stored (`ops.mjs:45-90`): `promoted=0` against 115 discovered-work nodes
  (§10). The lane `task-9` / `task-graph-establishment/T4` is implementing it
  now, with the rule `discovers: disc:<report>#<n>` on a board task turning into
  a `promoted_to` edge. Until that lands, this row describes work in flight, not
  behaviour that exists."

**The paragraph under the table**

- Before (`:184-186`): "**The convention the current reader does not honour is
  the promotion path** (the last row): the graph can name a discovery and can
  name the tasks that exist, but nothing on disk records that one became the
  other, so the link is never a fact."
- After (`:189-194`): "**The reader honours three of the four conventions
  today.** The fourth — the promotion path — is not a fact on disk yet: the
  graph can name a discovery and can name the tasks that exist, but nothing
  records that one became the other. The relation stays computed
  (`ops.mjs:45`, `EDGE_VOCABULARY`; `promoted_to` is listed among the
  prototype-only edges at `ops.mjs:93`) until the in-flight lane lands the
  stored form."

### 1.3 §9 — the reader's current limits (`:232-286`)

**Dropped (the two limits that no longer exist):**

- the backslash `satisfies` limit ("A requirement set path written with
  backslashes derives no `satisfies` edge (`derive.mjs:76`); the corpus measures
  8 `satisfies` edges for the forward-slash form and 0 for the backslash form");
- the "`id:` field is honoured in the working tree but is not yet committed"
  limit.

**Kept, with the current numbers:**

- the promotion limit (now marked in flight with the task and the rule it will
  implement);
- `conflicts` and `promoted_to` are computed relations, never edges.

**Added (`:243-286`):**

- the **open** write-scope separator limit: "a board whose write scope names
  `.agents\reports\x.md` derives 0 report nodes and 0 `produces` edges, while the
  POSIX form `.agents/reports/x.md` derives 1 and 1. This limit is **open**";
- the **union-scoping** behaviour the path fix introduced: "The id resolves only
  when exactly one *named* set carries it, and naming a set that does not carry
  the id yields no edge rather than a wrong one (`derive.mjs:532-549`); the rule
  id becomes `R-SATISFIES-FILE` (`:561`). Measured 2026-12-06: a task naming two
  sets, one id from each, derives 2 `satisfies` edges and each id resolves to
  exactly one block, with `ambiguousIdCount` unchanged at 7. The consequence to
  know: a task that names a set for context and cites an id from another set now
  derives **no** edge (and is reported as ambiguous) where the old
  first-mention-wins reader derived one.";
- the served tool answers with the reader the host imported (`index.js:1275-1283`
  memoises the import), with the two numbers side by side and the `149/4` one
  labelled as the served reader, not the corpus;
- the served tool's root is not the CLI's root (measured: `requirementBlocks=0,
  laneReports=0` when the served tool is called without a root, against 153
  blocks and 90 reports from the CLI over the same repository);
- a new subsection "**Fixed since this document was first written (2026-12-06)**"
  listing the three fixed items (the `id:` field, the requirement-set separator,
  the corpus wrapper's use of `loadBoard`).

### 1.4 §10 — new: the measured snapshot (`:288-318`)

The five denominators, verbatim, plus the graph shape, the date and the command
that reproduces them.

### 1.5 §11 — the check commands (renumbered from the old §10, `:320-340`)

Now also states that `--board` takes the `=` form, and that without `--board`
the CLI answers from the board-snapshot **cache** (§8).

---

## 2. The measured numbers behind every claim

All measured on 2026-12-06 against the working-tree reader, with the module
imported fresh by each run (never the served `swarm_graph`).

**Corpus / id state** — fresh CLI over the repository's own `.agents/`:

```
{"requirementBlocks":153,"requirementSets":16,"boardTasks":11,"writtenIds":153,"derivedIds":0,"laneReports":90}
```

**The five denominators, verbatim** (`node tools/task-graph/cli.mjs <op>
--board=<captured board file>`; all five answered `degraded=False`):

```
coverage       {"requirementBlocks":153,"requirementSets":16,"boardTasks":11,"writtenIds":153,"derivedIds":0,"laneReports":90}
conflicts      {"boardTasks":11,"declaredWriteScopes":14,"filesWithOwnershipClaims":12,"filesWrittenByAnyReport":47}
critical_path  {"boardTasks":11,"boardTasksWithBlockers":4,"boardDependencyEdges":5,"requirementFileDependencyEdges":5}
frontier       {"boardTasks":11,"completedTasks":8,"readyTasks":2,"blockedTasks":1,"requirementBlocks":153,"requirementsWithNoTask":137}
expansion      {"discoveredWorkNodes":115,"unpromoted":115,"promoted":0,"liveBoardTasks":11,"ghostTaskIds":64,"laneReports":90}
```

**The graph those answers came from, verbatim** (`inputs.graph`, identical for
all five):

```
{"nodes":555,"edges":2451,"nodesByType":{"work_item":16,"requirement":153,"task":11,"report":90,"historical_task":64,"file":92,"discovered_work":115,"decision":14},"edgesByType":{"contains":224,"writes":378,"produces":5,"depends_on":10,"satisfies":18,"produced_by":174,"covers":419,"references":983,"discovers":115,"owns":16,"evidenced_by":61,"informs":48}}
```

`coverage` also reports `coveredByTask=16`, `ambiguousIdCount=7`, `uncovered=137`.

**Set-path probe** (one-task board naming `graph-task-capability.md` and id
`R2`): POSIX form → 1 `satisfies` edge; Windows form → 1 `satisfies` edge;
`ambiguousIdCount` = 7 in both.

**Write-scope probe**: POSIX write scope → 1 report node, 1 `produces` edge;
Windows write scope → 0 report nodes, 0 `produces` edges.

**Two-set probe** (a task naming `graph-task-capability.md` + `R2` **and**
`task-graph-establishment.md` + `T3`): 2 `satisfies` edges, each resolving to
exactly one block; `ambiguousIdCount` unchanged at 7.

**Served tool vs fresh reader, same corpus**: the served
`swarm_graph coverage --root=<this repository>` reported
`requirementBlocks=153, requirementSets=16, boardTasks=12, writtenIds=149,
derivedIds=4, laneReports=90`; the fresh CLI over the same corpus reported
`requirementBlocks=153, requirementSets=16, boardTasks=11, writtenIds=153,
derivedIds=0, laneReports=90`. The corpus agrees (153 blocks, 90 reports); the
readers do not — the served module is the one the host imported at start-up.
Called without a root, the served tool reported `requirementBlocks=0,
laneReports=0` ("no workspace artefacts").

**`inputs.board` before and after** (unchanged by this refresh — the loader
side of the cache marker landed in the first pass):
`capturedAt=2026-12-06T14:44:00+08:00`,
`capturedBy=corpus-graph lane, team_task_list (read-only) — refreshed for the
task-9 ops lane`, `tasks=10`; the loader publishes it as
`board snapshot cache (not a live board): .agents/graph/board-snapshot.json —
captured 2026-12-06T14:44:00+08:00 by corpus-graph lane, team_task_list
(read-only) — refreshed for the task-9 ops lane`.

---

## 3. Validation (run after the final edit)

From `D:\project\dsh-plugins\dsh-swarm-workflow`, node = `C:\Program Files\Volta\node.exe`:

```
& "C:\Program Files\Volta\node.exe" test\run.mjs
```

verbatim summary line, exit code 0:

```
ALL SUITES PASSED (12 suites, 843 checks)
```

```
& "C:\Program Files\Volta\node.exe" docs\validation\graph-lab\tools\run.mjs
```

verbatim summary lines, exit code 0:

```
  checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  exit: 0 — every check passed or reproduced a registered known defect
```

No known defect flipped to PASS, and nothing was re-baselined; the bed was not
edited. The bed's stderr carried one observation about other writers, not a
failure:

```
concurrent writer (R-09): 1 file(s) under the repository .agents/ changed while this run was in flight — an observation about other writers, not about the bed; the bed's own writes are asserted by H-03 (writesOutsideTempRoot=0)
```

---

## 4. Anchors corrected (old → current)

Every `file:line` in the document was re-checked against the working tree; the
symbol is now named beside every line number.

**`tools/task-graph/derive.mjs`** — `deriveGraph` `:224` → `:225`; `nodeTypes`
`:166` → `:167`; `edgeTypes` `:176` → `:177`; `schema.rules` `:190` → `:191`;
`buildSchema` `:154` (new); `addNode` `:239`, `addEdge` `:252` (new);
node creation — requirement `:440` → `:441`, work_item `:433` → `:434`, task
`:474` → `:475`, historical_task `:696` → `:712`, report-from-file `:650` →
`:666`, report-from-write-scope `:494` → `:495`, decision `:815` → `:831`,
file-from-mention `:718` → `:734`, file-from-ownership `:745` → `:761`,
discovered_work `:762` → `:778`; edge creation — contains→requirement `:455` →
`:456`, contains→report `:661` → `:677`, satisfies `:540` → `:556`,
depends_on(task) `:507` → `:508`, depends_on(work item) `:890` → `:906`,
writes(task) `:487` → `:488`, produces `:499` → `:500`, produced_by `:688`/`:701`
→ `:704`/`:717`, evidenced_by `:791`/`:798` → `:807`/`:814`, covers `:676` →
`:692`, informs `:833`/`:845`/`:858` → `:849`/`:861`/`:874`, references `:725` →
`:741`, discovers `:770` → `:786`, owns `:750` → `:766`; patterns —
`REQ_SET_PATH_RE` `:76` → `:77` (either separator), `FOLLOWUP_RE` `:77` → `:78`,
`WRITE_VERB_RE` `:79` → `:80`, `OWN_RE` `:84` → `:85`, `ID_FIELD_RE.exec`
`:320`/`:359`/`:383` → `:321`/`:360`/`:384`, the "a written id outranks the
heading token" comment `:323` → `:324-325`, the positional-id fallback `:408` →
`:409`; new anchors named — `ID_VALUE_RE` `:73`, `requirementSetMention` `:481`,
`stemOf` `:525`, `setMentions` `:526`, `namedStems` `:527`, `idTokens` `:528`,
the union-scoping block `:529-553`.

**`tools/task-graph/ops.mjs`** — no drift. `OP_NAMES` `:28`,
`DESIGN_EDGE_ENUM` `:39`, `EDGE_VOCABULARY` `:45`, `PROTOTYPE_ONLY_EDGES`
`:93`, `requirementIdentities` `:129`, `promotionSignal` `:168`,
`discoveryShape` `:177`, `createOps` `:200`, `opCoverage` `:227` (denominator
`:342`), `opConflicts` `:390` (`:506`), `opCriticalPath` `:527` (`:592`),
`opFrontier` `:630` (`:682`), `opExpansion` `:703` (`:752`), `envelope` `:790`,
`vocabulary` `:800`, `inputs` `:806` (graph source `:812`), `denominator` `:821`,
`result` `:822`, `resultKeys` `:826`, `commonChecks` `:833`, `runOp` `:859`.

**`tools/task-graph/build.mjs`** — `CACHE_REL` `:23` (new), `BOARD_REL` `:26`,
`BOARD_CACHE_MARKER` `:29`, `loadBoard` `:44`, the marker assembly `:55`,
`buildGraph` `:97`, the default board `:102`, the cache write path `:104`.

**`tools/task-graph/cli.mjs`** — the usage line `:45` (new), `--board` `:77-78`,
the cache fallback `:80`, `--from-json` `:84`, `deriveGraph` `:92`, `runOp`
`:95`.

**`index.js`** — the tool registration `:1616-1775` → `:1617`; the module load
`:1694`; the board relay → `:1699-1713`; the memoised loader `:1275-1283`
(unchanged).

---

## 5. Not covered

- The design file's anchors (`.agents/designs/swarm-graph-task-design.md` §R2
  `:95`, `:103-118`, `:120-160`, `:162-213`, `:215-247`) were verified earlier
  today, before this refresh; the design file is outside this follow-up's read
  budget, so they are not re-verified here.
- `tools/task-graph/**` was not touched. The promotion path and the
  write-scope separator are as measured; the lane `task-9` /
  `task-graph-establishment/T4` is editing that area, so both may change.
- The board I measured against was captured from the live team board into a
  file outside the repository and has since grown (the served tool saw 12
  tasks, my capture holds 11); `boardTasks=11` is a dated measurement, and the
  corpus counts move as lanes write reports.
- The served tool's rendered text was read for the denominator lines only; the
  rest of its answer was not audited.
- The graph-lab's own known defects (B-01, B-02, B-05, B-07, S-01…S-04, H-04,
  H-05) were not re-examined against this document; the bed's counts did not
  move and the bed was not re-baselined.
- The root `README.md` pointer paragraph (`:136-140`) was read for pointer
  integrity only and left as it is; it names no section number, so the §10/§11
  renumbering does not dangle.

**Throwaway probes** (not deliverables, outside the repository):
`D:\project\.tmp-graph-probe\extract-board.mjs` and
`D:\project\.tmp-graph-probe\measure.mjs`.

---

## 6. Failures, with their exact text

One, and it is a usage trap worth recording in the document:

```
Error: ENOENT: no such file or directory, open 'D:\project\dsh-plugins\dsh-swarm-workflow\true'
    at Object.readFileSync (node:fs:624:20)
    at main (file:///D:/project/dsh-plugins/dsh-swarm-workflow/tools/task-graph/cli.mjs:78:27)
```

`node tools/task-graph/cli.mjs coverage --board <file>` parses `--board` as a
boolean and the path as a positional argument, so it tries to read a file named
`true`. The working form is `--board=<file>` (`cli.mjs:45`); the document now
says so (§10). No other command failed.
