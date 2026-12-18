# Corpus task graph — findings (R5 · board task `task-8`)

**Lane:** `corpus-graph` · **Requirement:** `graph-task-capability` → **R5** (feasibility on the repository's own corpus), with evidence for **R2** (task-graph model over existing artefacts).
**Deliverables:** `.agents/graph/build-corpus-graph.mjs` (the extractor), `.agents/graph/corpus-graph.json` (the graph), this report.

---

## 0. How the graph is produced (re-runnable)

The extraction is a script, not hand-built JSON. Every node and every edge carries `derived: { rule, source, line }`, so any element can be walked back to the artefact it came from.

```powershell
cd D:\project\dsh-plugins\dsh-swarm-workflow
node .agents\graph\build-corpus-graph.mjs
```

Output of the committed run (identical on every re-run — the script excludes its own findings report, `SELF_REPORT = 'corpus-graph-findings.md'`, so the graph never ingests its own output):

```
corpus-graph: 466 nodes, 2090 edges
nodes: {"work_item":13,"requirement":128,"task":8,"report":77,"historical_task":55,"file":79,"discovered_work":97,"decision":9}
edges: {"contains":188,"writes":337,"produces":8,"satisfies":8,"produced_by":107,"covers":355,"references":887,"discovers":97,"owns":15,"evidenced_by":60,"informs":24,"depends_on":4}
coverage: 128 requirement blocks / 13 sets; 8 satisfied by a board task; 56 evidenced by a report; 64 covered by neither
  tasks with no requirement link: task:task-5, task:task-6, task:task-7, task:task-8
dangling report pointers: 1; dangling task references: 97
  req:campaign-2:V2-09 -> report:campaign-2-audit  (.agents/requirements/campaign-2.md:125)
board write-scope collisions: 0; files written by >1 report: 33
  index.js  writes=28 reports=28
  prompt-overlay.md  writes=27 reports=27
  runtime-note.md  writes=22 reports=22
  README.md  writes=21 reports=21
  swarm-prompt.md  writes=18 reports=18
  test/method.test.mjs  writes=17 reports=17
  docs/host-adaptation.json  writes=16 reports=16
  test/run.mjs  writes=15 reports=15
critical path (board): length 0; (derived work items): wi:dsh-capability-gap-fixes -> wi:verification-campaign -> wi:swarm-plugin-consistency-fixes
follow-up markers: 97 in 53/76 reports
historical task ids cited by reports: 55 (live board has 8)
requirement sets with no board task: 12/13
written: .agents/graph/corpus-graph.json
```

**Inputs read** (all inside this repo, plus one read-only board query): `.agents/requirements/*.md` (13 files), `.agents/reports/*.md` (76 files), `.agents/decisions/*.md` (9 files), and one `team_task_list` read of the live board (snapshot embedded in the script; `--board=<file>` overrides it with a fresh read for a live run).

## 1. Counts

| | |
|---|---|
| **Nodes** | **466** — work_item 13 · requirement 128 · task 8 · report 77 · historical_task 55 · file 79 · discovered_work 97 · decision 9 |
| **Edges** | **2090** — contains 188 · references 887 · covers 355 · writes 337 · produced_by 107 · discovers 97 · evidenced_by 60 · informs 24 · depends_on 4 · produces 8 · satisfies 8 · owns 15 |
| **Corpus size** | 13 requirement files · 76 lane reports · 9 decision records · 8 live board tasks · 20,065 lines of lane report text (avg 264 lines/report) |

Node types map 1:1 onto artefacts that already exist (`requirement`←`.agents/requirements/<set>.md`, `report`←`.agents/reports/<lane>.md`, `decision`←`.agents/decisions/*.md`, `task`←the board, `file`←a repository path). Edge types name where they are stored — `satisfies` is stored in the board task text, `evidenced_by` in the requirement's `source:` field, `covers` in requirement-id tokens inside a report, `discovers` in follow-up markers, `owns` in an ownership statement, `depends_on` in `blocked_by` / in a requirement's `source:`. That is the R2 model, instantiated and measured.

---

## 2. Findings

### F1 — Coverage: 64 of 128 requirement blocks are attached to nothing (half the requirement corpus)

| requirement set | blocks | by task | by report | **uncovered** |
|---|---|---|---|---|
| `.agents/requirements/swarm-plugin-consistency-fixes.md` | 29 | 0 | 29 | 0 |
| `.agents/requirements/swarm-plugin-consistency-audit.md` | 15 | 0 | 0 | **15** |
| `.agents/requirements/dsh-capability-gap.md` | 15 | 0 | 0 | **15** |
| `.agents/requirements/plugin-parts-campaign.md` | 12 | 0 | 12 | 0 |
| `.agents/requirements/campaign-2.md` | 9 | 0 | 9 | 0 |
| `.agents/requirements/plugin-orientation.md` | 9 | 8 | 0 | 1 (`R8`) |
| `.agents/requirements/dsh-capability-gap-fixes.md` | 7 | 0 | 6 | 1 (`CF-05`) |
| `.agents/requirements/dsh-policy-adaptation.md` | 7 | 0 | 0 | **7** |
| `.agents/requirements/verification-campaign.md` | 7 | 0 | 0 | **7** |
| `.agents/requirements/graph-task-capability.md` | 7 | 0 | 0 | **7** |
| `.agents/requirements/fix-policy-resync.md` | 4 | 0 | 0 | **4** |
| `.agents/requirements/orientation.md` | 4 | 0 | 0 | **4** |
| `.agents/requirements/fix-cold-boot-and-doc-drift.md` | 3 | 0 | 0 | **3** |

*Uncovered* = no board task claims it (`satisfies`) and no report names it in the block's `source:` field (`evidenced_by`). Named examples: `req:dsh-capability-gap:C-01` … `C-15`, `req:swarm-plugin-consistency-audit:R-A1` … `R-B5`, `req:dsh-policy-adaptation:R1` … `R7`, `req:verification-campaign:V-01` … `V-07`, `req:fix-policy-resync:R1` … `R4`, `req:orientation:#1` … `#4`, `req:fix-cold-boot-and-doc-drift:R1` … `R3`, `req:graph-task-capability:R1` … `R7`.

Two structural causes, both visible only in the graph:

* **12 of 13 requirement sets have no board task at all.** The only set the board references is `.agents/requirements/plugin-orientation.md` (task-1…task-4). Every other campaign's requirement set is orphaned from the board, because each campaign's board was reset when the campaign closed.
* **10 blocks in one file do not carry the required `check:`/`source:` fields.** `.agents/requirements/dsh-capability-gap.md:76` (`C-06`), `:83` (`C-07`), `:87` (`C-08`), `:104`–`:112` (`AC-1`…`AC-7`) parse as text chunks with no source pointer — so nothing can link them to an artefact by pointer at all. The blocks that *do* carry a `source:` field in that file point at *host packages* (`dsh-tools`, `dsh-commands`, …) or at bundle files (`index.js`, `client.js`, `runtime-note.md`) — never at a report.

**Orphan tasks:** `task-5`, `task-6`, `task-7`, `task-8` satisfy no requirement block — their descriptions name no requirement id and no requirement set. `task-6`/`task-7`/`task-8` are this work item's own lanes, so the gap is self-inflicted: the coordinator writes requirement blocks and lanes, but nothing binds them.

### F2 — Write-scope conflict: the board's write scopes never name a file that actually collides

* **On the live board: 0 collisions — and that is the problem.** The 9 declared write scopes are all distinct, and every one of them is a `.agents/` artefact (8 report files + `.agents/graph/corpus-graph.json`). No board task in this corpus has ever declared a scope on a real repository file.
* **In the corpus: 33 files are rewritten by more than one lane** — `index.js` (28 reports), `prompt-overlay.md` (27), `runtime-note.md` (22), `README.md` (21), `swarm-prompt.md` (18), `test/method.test.mjs` (17), `docs/host-adaptation.json` (16), `test/run.mjs` (15), and 25 more. **None of the 33 appears in any board write scope**, so a scope check would have passed on every one of them.
* **Four files carry an explicit, two-lane ownership claim** (exact text, not a heuristic):
  * `test/gating.test.mjs` — `.agents/reports/adjust-skill-sync.md:7` "Role: Developer. Files owned and written: `index.js`, `test/gating.test.mjs`" (board task-31) **vs** `.agents/reports/adjust-syncfail.md:98` "**One file changed: `test/gating.test.mjs`** (CRLF preserved: CR=601, LF=601)." (board task-34). Two lanes in the same campaign, same test file, no recorded dependency.
  * `swarm-prompt.md` — `.agents/reports/dsh-policy-adaptation-briefing-lane.md:4` "**File owned:** `swarm-prompt.md` (one file, nothing else)." **vs** `.agents/reports/fix-briefing-and-runtime-note.md:7` "Files changed: `swarm-prompt.md`, `runtime-note.md` (both in the bundle root)."
  * `skills/swarm-engineering/swarm-engineering.md` — `.agents/reports/dsh-policy-adaptation-skill-lane.md:4` "**File owned:** `skills/swarm-engineering/swarm-engineering.md` (one file)." **vs** `.agents/reports/fix-skill-headings.md:7` "Owned files (the only two written): `skills/swarm-engineering/swarm-engineering.md`, `test/verbatim.test.mjs`."
  * `tools/check-policy-sync.ps1` — `.agents/reports/adjust-guard.md:5` "**Files I own:** `tools/check-policy-sync.ps1`, `tools/check-policy.mjs`." **vs** `.agents/reports/fix-guard-in-bundle.md:304` "- In the bundle, the files I own are: `tools/check-policy-sync.ps1` (new),".

**What the graph buys here:** the board can only compare scopes *within one campaign*. The collision that matters — the same file owned by two lanes in *different* campaigns — is invisible to any single board, because the board that recorded the first claim no longer exists. The corpus-wide `owns` edges put both claims on one node, and the file node fans out to both reports.

### F3 — Critical path: the live board has no dependency structure at all

* **Board chain length 0.** `blocked_by` is empty on all 8 tasks. The board's dependency field has never been used in this corpus, so a critical path over the board is not computable — it is not zero-cost, it is *absent*. The graph records this as `findings.criticalPath.boardChainNote`: "the live board carries no blocked_by edge at all".
* **The dependency structure the corpus actually implies is one level down, in the requirement files** — 4 edges, longest chain **length 2**:

  `wi:dsh-capability-gap-fixes` → `wi:verification-campaign` → `wi:swarm-plugin-consistency-fixes`

  | edge | evidence |
  |---|---|
  | `dsh-capability-gap-fixes` → `dsh-capability-gap` | `.agents/requirements/dsh-capability-gap-fixes.md:15` (requirement `CF-01` cites `.agents/reports/dsh-capability-gap.md`) |
  | `dsh-capability-gap-fixes` → `verification-campaign` | `.agents/requirements/dsh-capability-gap-fixes.md:109` (requirement `CF-06` cites `.agents/requirements/verification-campaign.md`) |
  | `verification-campaign` → `swarm-plugin-consistency-fixes` | `.agents/requirements/verification-campaign.md:22` (requirement `V-01` cites `.agents/requirements/swarm-plugin-consistency-fixes.md`) |
  | `swarm-plugin-consistency-fixes` → `swarm-plugin-consistency-audit` | `.agents/requirements/swarm-plugin-consistency-fixes.md:20` (requirement `F-01` cites `.agents/reports/audit-summary.md`) |

  **What it gates:** `swarm-plugin-consistency-fixes` — 29 requirement blocks, the largest set in the corpus, 12 lane reports, and the fixes for the consistency audit — sits behind `verification-campaign`, which sits behind `dsh-capability-gap-fixes`. Those two upstream campaigns have **zero** `blocked_by` edges on any board, so a coordinator reading the board would not know the ordering exists.

### F4 — Discovery latency: 38 requirement blocks and 97 follow-ups are reachable only by reading a report

* **38 requirement blocks** are linked to reports **only** by prose: their `source:` field names no artefact (or names a host package), and only a requirement-id token inside a report body connects them. Example: `req:dsh-capability-gap:C-01` is cited in `.agents/reports/gap-a-host-plugin-api.md:3` and `.agents/reports/gap-d-bundle-footprint.md:121`, while its own `source:` field reads "host packages `dsh-tools`, `dsh-commands`, …". To map C-01…C-15 to the lanes that addressed them in prose you must sweep **76 reports / 20,065 lines**; in the graph it is one edge query (`report → covers → requirement`), and each of the 38 blocks answers it with a single edge.
* **97 follow-up markers** in **53 of 76** reports are first-class `discovered_work` nodes carrying report path + line. Example: `.agents/reports/audit-adaptation-record.md:213` — "- **Recommendation:** decide the column's definition and write it into `docs/host-adaptation.md:45-46`". In prose this is one line inside one long report that you only reach at the end of reading it; in the graph it is a node you can filter on.
* **A pointer that resolves to nothing:** `.agents/requirements/campaign-2.md:125` (requirement `V2-09`, "Closing audit (round I)") has `source: `.agents/reports/campaign-2-audit.md`` — **that report does not exist**; the corpus holds `.agents/reports/campaign-2-closing-audit.md` instead. The graph lists it under `findings.danglingPointers.reportPointers` (1 pointer). In prose you find it only by reading `campaign-2.md` and then reconciling the name against 76 filenames by eye.

### F5 — Expansion: the corpus proves lanes discover work that never becomes a task

* **55 task ids** are cited by reports but are absent from the live board (`task-9` … `task-68`), producing **97 dangling `produced_by` edges**. The board holds 8 tasks; the corpus references 63.
* **97 `discovered_work` nodes, 0 of them attached to a live board task.** Example: `.agents/reports/audit-adaptation-record.md:213` recommends writing a column definition into `docs/host-adaptation.md:45-46`; there is no task node for it, and no node anywhere saying who owns it.
* **18 lane reports belong to no work item** — including `adjust-suite.md`, `adjust-syncfail.md`, `coverage-measurement.md`, `graph-memory-swarm-integration.md`, `policy-resync-review.md`, `prompt-coverage.md`, `prompt-effect-followup.md`, `prompt-effect-on-agent-workflow.md`, `round-1-engine.md`, `round-10-testbed.md`, `round-11-closing-audit.md`, `round-2-client-packaging.md`, `round-3-overlay.md`, `round-5-briefing.md`, `round-7-craft-files.md`, `graph-memory-double-confirmation.md`, `corpus-graph-findings.md`. Their lane produced evidence that no requirement set and no task tracks — the exact "prose in a report" failure mode this work item is about.

---

## 3. How a live run extends the schema (no new schema needed)

The schema is artefact-shaped, so a live session adds nodes and edges with the *same* rules:

| live event | graph effect | rule |
|---|---|---|
| coordinator creates a board task mid-flight | `task` node + `writes` edges for each `write_scopes` entry + `depends_on` edges for each `blocked_by` entry | `R-BOARD-TASK`, `R-WRITE-SCOPE`, `R-DEP-BLOCKED` — unchanged |
| coordinator writes a requirement block | `requirement` node in the set file; a `satisfies` edge appears only if the task text names the id. **If it does not, the requirement shows up as uncovered — exactly the F1 gap.** | `R-REQ-BLOCK`, `R-SATISFIES-ID` |
| a lane discovers work mid-flight | `discovered_work` node + `discovers` edge from the lane's report; promoting it adds a `task` node plus `produces`/`satisfies` edges — that promotion is the "expansion" operation the design must specify (R3b) | `R-REPORT-FOLLOWUP` |
| a lane writes its report | `report` node + `produced_by` edge to its task id (task-ids that are not on the board become `historical_task` nodes) | `R-HIST-TASK-REF` |
| a decision is recorded | `decision` node + `informs` edges to the artefacts it names | `R-DECISION-INFORMS` |

The only thing a live run must change is the **board input**: the embedded snapshot is replaced by a fresh `team_task_list` read (`--board=<file>`), and the derivation rules do not change. Two edge types the corpus cannot demonstrate because they have no native home on the board today — `covers`, `discovers`, `owns`, `evidenced_by`, `informs` — live only in the JSON; the board schema (`subject`, `description`, `blocked_by`, `write_scopes`) has no field for them, which is the cost R2 asks to be stated.

---

## 4. Risks and limits

* **`.agents/` is neither tracked nor git-ignored.** `git check-ignore -v .agents` exits 1 and `git ls-files .agents` returns 0 files, so `git clean -fd` would delete the requirements, decisions, reports **and these three deliverables** (including the extractor script, which lives inside `.agents/graph/`). Nothing was changed to protect this — `.gitignore` is not this lane's scope — but the design (R7) has to decide where machine-written graph state lives before this prototype is relied on.
* **Write detection is a heuristic.** `writes` edges come from a path token on a line carrying an edit verb, with false positives (a line that *mentions* a path next to an edit verb elsewhere on the page). The 33-file multi-writer list is therefore an upper bound. The `owns` edges (15) are the precise signal — an explicit ownership statement — and their multi-claim list (4 files) is exact.
* **The board snapshot is point-in-time** (read 2026-12-06 14:15 +08:00, read-only). The live board moved during the lane's run; a live run re-reads it.
* **The historical boards are gone**, so the cross-campaign conflicts in F2 cannot be checked against the `blocked_by` that existed at the time. The graph shows that the *record* does not exist, not that no dependency existed.
* **23 of 76 reports contain no follow-up marker**; their open items (if any) are not in the graph.

## 5. Not covered

* 10 requirement blocks in `.agents/requirements/dsh-capability-gap.md` (`:76`, `:83`, `:87`, `:104`–`:112`) lack `check:`/`source:` fields → parsed as text chunks, ids synthesised, no pointer to link.
* `.agents/requirements/orientation.md`'s 4 blocks carry no id token → ids synthesised as `#1`…`#4`.
* The 9 `decision` records are linked only by artefact-name mentions; no decision→requirement semantics were derived.
* No board mutation was performed (read-only), so no `blocked_by` edge could be created to test the live path; the chain length 0 is a property of the corpus, not a bug in the script.
* Not read (out of scope): `D:\project\graph-memory`, `D:\project\lazible-jcode\config\prompt-overlay.md`, `D:\project\lazible-jcode\config\swarm-prompt.md`.

## 6. Requirement verdicts

* **R5 — met.** `.agents/graph/corpus-graph.json` exists and parses with `JSON.parse`; it carries node and edge arrays with per-element derivation provenance (`derived.rule` + `derived.source` + `derived.line` for all 466 nodes and 2090 edges). The counts are in §1 and five findings with their artefact paths are in §2 — at least one coverage-or-conflict finding (F1, F2) and at least one critical-path-or-discovery-latency finding (F3, F4), plus F5 and the dangling pointer.
* **R2 — evidence contributed.** `schema.nodeTypes` names the artefact each node type is derived from; `schema.edgeTypes` names where each edge is stored and read; the board's `blocked_by` is accounted for explicitly (`R-DEP-BLOCKED`) including that it yields **0** edges in this corpus (F3) and that the richer edge types have no native home on the board today (§3).

**One line:** the corpus says a graph view is not a nicer index of the swarm — it is the only place where "the same file was owned by two lanes", "this requirement is attached to nothing", "the board records no dependency at all" and "this follow-up never became a task" become visible at all; three of those four are invisible in the artefacts when read as prose.
