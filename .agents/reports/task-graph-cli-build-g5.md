# G5 part 1 — the CLI parser fix and the two behavioural suites

Requirement: **task-23** (board), durable copy `.agents/requirements/global-design.md` T4.
Round: G5 part 1 of `.agents/designs/plugin-global-design.md` §4 — *the two gaps the gate cannot see today*.
Lane: Developer. Repo: `D:\project\dsh-plugins\dsh-swarm-workflow` (branch `main`, HEAD `d4c147b`).
Report written by the Developer lane for **G5 part 1 only**. The three splits (`ops.mjs`, `derive.mjs`,
`index.js`) and the residual provenance strings are later parts of G5 and are **not** touched here.

---

## 1. Verdict

**Part 1 is complete and proved.** The parser defect is fixed, the two suites exist, both are green
against the shipped tree, and every one of the three fault classes I injected is caught by a *named*
check with a non-zero exit. The five answers' JSON are **byte-identical before and after** the fix on
both corpora, so the baseline the three later splits must compare against is already taken and is
recorded below.

| The requirement's check, read for this part | Verdict | Evidence |
| --- | --- | --- |
| the space-separated value is no longer read as an operation | **met** | §4 injection A: the pre-fix parser fails 20 named checks, exit 1; the fixed CLI answers `coverage` in both spellings |
| the parser accepts `--flag value` as well as `--flag=value` | **met** | `tools/task-graph/cli.mjs:36` (`VALUE_FLAGS`), `:54` (`parseArgs`), `:97` (`missingValue`), `:116` (the error path in `main`) |
| the parser fails loudly | **met** | a missing value exits 1 and names the flag and both ways to give it (`cli.mjs:97-101`); a value flag with no value is never silently boolean |
| `cli.mjs` has a behavioural suite | **met** | `test/task-graph-cli.test.mjs` — 230 lines, **44 checks**, green |
| `build.mjs` has a behavioural suite | **met** | `test/task-graph-build.test.mjs` — 263 lines, **37 checks**, green |
| the CLI suite covers both flag forms | **met** | the two spellings are asserted to answer the same, on two corpora (`§4 A1` shows the check fails when the space form is broken) |
| the build suite asserts what the cache writer writes | **met** | the written bytes, the path, the directory creation, the label — `§4 B1`, `B2` show the checks fail when either is broken |
| the build suite asserts how it labels itself | **met** | `the snapshot is labelled as the cache it is`, `the label names the snapshot path`, `the graph carries the board label` — all three fail under B1 |
| the five answers' JSON is byte-identical before and after this change | **met** | §5: 10/10 answers identical, pre-fix CLI (git `HEAD` blob) against the fixed CLI |
| `node test/run.mjs` is green with a higher check count | **met** | the Lead registered the two suites while this lane was still running: `node test/run.mjs` → `ALL SUITES PASSED (14 suites, 910 checks)`, exit 0 — up from 12 suites / 825 checks before this lane. §6 carries the recipe that was proved in a copy first |

---

## 2. What changed

Three files, all inside this lane's write scope. Nothing else was written, in the repo or anywhere.

### 2.1 `tools/task-graph/cli.mjs` — the parser

The defect: `parseArgs` treated **every** `--flag` without `=` as a boolean and pushed the next token
into the positional list, so `--board <file> coverage` answered `unknown op: …board-snapshot.json`
and exited 1. `VALUE_FLAGS` already existed in the file — the parser simply never consulted it.

| Where | What |
| --- | --- |
| `cli.mjs:36` | `const VALUE_FLAGS = { root: {...}, board: {...} }` — each entry names the flag, what the value is, and the placeholder to show |
| `cli.mjs:54` | `function parseArgs(argv)` — now returns `{ flags, positional, error }` and understands `--flag=value`, `--flag value`, `--flag` with an empty value, a flag in a value's place, and flags that come after the operation |
| `cli.mjs:97` | `function missingValue(name)` — the message says what to do next: `missing value for --board (board snapshot file): use --board=<file> or --board <file>` |
| `cli.mjs:102` | `usage()` gained a second line: `a value flag also takes its value as the next argument: --root <dir>, --board <file>` |
| `cli.mjs:116-121` | `main()` reads `error` from `parseArgs`, prints it and the usage, and **returns 1** — the parse failure is loud, on stderr, with a non-zero exit |

Failure channel (the craft's §3.3): a parse failure is an exit code plus a diagnostic on **stderr**;
nothing is written to stdout, so a caller that parses stdout never reads a half-answer.

### 2.2 `test/task-graph-cli.test.mjs` — 44 checks (new)

Drives the CLI the way a user does: a child process (`spawnSync`), so the exit code, the stdout and
the stderr are the real ones. A temporary workspace under `os.tmpdir()` holds one requirement set, one
requirement block, one report and a two-task board file.

Covered: both flag spellings; the space form must not read the value as the operation; the two
spellings must answer the same; a value flag with no value (exit non-zero, names the flag, prints the
usage, no stdout, and never says "unknown op"); an empty value; a flag is not taken as a value; the
operation may come after the flags; all five operations with and without a board; the envelope's keys;
`degraded` true without a board and false with one; the usage text; `--help`; an unknown operation;
`--from-json` with and without a cache; an unknown flag is ignored.

### 2.3 `test/task-graph-build.test.mjs` — 37 checks (new)

Imports the builder and asserts what it writes and how it labels itself: the returned
`{ graph, out, root }`; the cache path; the file exists; the file's bytes equal the returned graph;
the pretty-printed form and the trailing newline; the directory is created; the schema's labels; the
meta block; the node and edge counts of the fixture; `loadBoard` returning `null` with no snapshot and
a labelled snapshot with one; the label carrying the cache marker **and** the snapshot's path; the
graph carrying that label; the task, file and `depends_on` counts; `outJson` honoured and the default
path *not* written when another path is named; `printSummary`'s lines; nothing written outside the
root; two builds differing only in their timestamps.

House style follows the bundle's other suites: a `checks` list, a `check(name, ok, detail)` helper, a
`SUITE CHECKS: N` line the runner reads, `FAILED: <name> (<detail>)` per failure, and a non-zero exit.

---

## 3. Commands (verbatim)

```
$node = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'

& $node test\task-graph-cli.test.mjs
& $node test\task-graph-build.test.mjs
& $node test\run.mjs
& $node "$env:TEMP\dsh-campaign-r3-cli\inject.mjs"        # the three fault injections
& $node "$env:TEMP\dsh-campaign-r3-cli\baseline.mjs"       # the five answers' hashes
& $node "$env:TEMP\dsh-campaign-r3-cli\prefix-check.mjs"   # the pre-fix CLI against the same hashes
& $node "$env:TEMP\dsh-campaign-r3-cli\register-check.mjs" # the runner recipe, in a copy of the repo
git status --porcelain
```

Results, in the order they were taken:

| Command | Result |
| --- | --- |
| `node test\task-graph-cli.test.mjs` | `SUITE CHECKS: 44` · `ALL CHECKS PASSED` · exit **0** |
| `node test\task-graph-build.test.mjs` | `SUITE CHECKS: 37` · `ALL CHECKS PASSED` · exit **0** |
| `node test\run.mjs` (before the two suites are registered) | `12 test suites, 825 checks executed` · `ALL SUITES PASSED (12 suites, 825 checks)` · exit **0** |
| `node inject.mjs` | A0/B0 green; A1/B1/B2 red — see §4 |
| `node baseline.mjs` | 10 answers, all exit 0, hashes in §5 |
| `node prefix-check.mjs` | 10/10 `IDENTICAL` |
| `node register-check.mjs` | `14 test suites, 906 checks executed` → after the README count moves: `ALL SUITES PASSED (14 suites, 906 checks)` · exit **0** |

---

## 4. Failure proofs — the checks discriminate

Every injection runs against a **copy** of `tools/` in `%TEMP%`; the shipped tree is never modified.
The copy is laid out exactly like the repo (`<dst>/tools/task-graph/…`, `<dst>/test/…`) so the copied
suite exercises the copied module.

### A — the parser as it was (`inject-cli`)

The pre-fix `parseArgs` (963 characters of the fixed parser) was put back, keeping the
`{ flags, positional, error: null }` shape so the run stays well-formed and the failure is the
*behaviour*, not a crash.

```
FAILED: the space spelling of a value flag answers the operation (exit 1: node:fs:483
FAILED: the space spelling names the operation it answered
FAILED: the space spelling and the = spelling answer the same (the two answers differ)
FAILED: the space spelling reads the board file it was given
FAILED: the board the space spelling read counts its tasks
FAILED: the board the space spelling read counts in the denominator
FAILED: the two spellings of --root answer the same (the two answers differ)
FAILED: the operation may come after the flags (exit 1: unknown op: C:\Users\leroy\AppData\Local\Temp\swarm-graph-cli-board-3SN0Gp\board.json (known ops: coverage, conflicts, critical_path, frontier, expansion)
FAILED: a value flag with no value names the flag (node:fs:483
FAILED: a value flag with no value prints the usage (node:fs:483
FAILED: a value flag with no value says how to give the value (node:fs:483
FAILED: a missing --root value exits non-zero and names the flag
FAILED: an empty value exits non-zero and names the flag
FAILED: a flag is not taken as the value of the flag before it (node:fs:483
FAILED: the coverage operation answers with a board (exit 1: node:fs:483
FAILED: the conflicts operation answers with a board (exit 1: node:fs:483
FAILED: the critical_path operation answers with a board (exit 1: node:fs:483
FAILED: the frontier operation answers with a board (exit 1: node:fs:483
FAILED: the expansion operation answers with a board (exit 1: node:fs:483
FAILED: a run with a board is not degraded
```

**20 named checks fail, exit 1.** The shipped tree: `SUITE CHECKS: 44`, `ALL CHECKS PASSED`, exit 0.

### B1 — the cache stops labelling itself (`inject-build-label`)

`${BOARD_CACHE_MARKER}: ${rel}` → `live board` in the copy.

```
FAILED: the snapshot is labelled as the cache it is ("live board — captured 2026-12-09T00:00:00.000Z")
FAILED: the label names the snapshot path ("live board — captured 2026-12-09T00:00:00.000Z")
FAILED: the graph carries the board label ("live board — captured 2026-12-09T00:00:00.000Z")
```

**3 named checks fail, exit 1.**

### B2 — the builder writes where it was told (`inject-build-out`)

`outJson ? path.resolve(outJson) : path.join(resolved.root, CACHE_REL)` → `path.join(resolved.root, CACHE_REL)`.

```
FAILED: the cache goes where the caller said (C:\Users\leroy\AppData\Local\Temp\swarm-graph-build-alt-JM1nJq\.agents\graph\corpus-graph.json)
FAILED: the default cache path is not written when another path is named (C:\Users\leroy\AppData\Local\Temp\swarm-graph-build-alt-JM1nJq\.agents\graph\corpus-graph.json)
```

**2 named checks fail, exit 1.** The shipped tree: `SUITE CHECKS: 37`, `ALL CHECKS PASSED`, exit 0.

---

## 5. The five answers — the baseline the later splits compare against

The requirement's acceptance for the splits is a **byte-identical comparison of the five answers' JSON
on a frozen corpus**. That comparison is only worth anything if the answer is deterministic, so it was
measured first.

**Determinism.** The harness was run twice over both corpora: **10 of 10 raw SHA-256 hashes identical**
across the two runs. The answers carry no run-time timestamp; the repo corpus's only timestamp is the
`capturedAt` stored *in the file* `.agents/graph/board-snapshot.json`, which is a constant of the corpus.

**The pre-fix CLI answers the same.** The pre-fix `cli.mjs` was taken from git (`cat-file blob
HEAD:tools/task-graph/cli.mjs`, 3342 bytes), dropped into a copy of `tools/`, and asked the same ten
questions: **10/10 `IDENTICAL`**. The parser fix changes no answer.

| corpus | op | bytes | sha256 (raw, stable) |
| --- | --- | --- | --- |
| repo `D:\project\dsh-plugins\dsh-swarm-workflow` | coverage | 223 992 | `f62926f7e60d02369a0ea541183a324b9c02fbe7ea2889ece41057c768ccb208` |
| repo | conflicts | 56 102 | `9abf4a280c690ae19e90740482a7e4d79b58fa2893e7d4e6863aa53fe744c976` |
| repo | critical_path | 18 024 | `011900728f0b5fc1ac3e1c5899d9d00fb8f7dde01cd1940c1dbb64a0d64389a1` |
| repo | frontier | 85 614 | `af3297ce4709bae192f040c110148e71847e1c907b2715534e11109402ff3808` |
| repo | expansion | 270 619 | `5458cf1e12b30ff87125c8b1245e2b4acb17451a4a3cc1bfb26a3b5999d97858` |
| lab `D:\project\swarm-lab` | coverage | 22 814 | `c3e1ae95d80e1ce8afb6da939bb772261215eed9209210cd2282eb7de5156794` |
| lab | conflicts | 5 341 | `c940d9060803bbeea1e74525d05c42d70a6b0ce633caa0b2e10becafc1050c9d` |
| lab | critical_path | 7 596 | `4fd957892b34e0cb222f1ecc07cd7fb01c4034776a11d68f9b3ee4f4a621b56a` |
| lab | frontier | 11 392 | `c2725ec8cf05afd55c1892cae4141f1cc032510f9e7353641a2542800eb90d8e` |
| lab | expansion | 14 997 | `dd7d37ae0943a3027dff0bea5b4c8a2c6494703edd9c2a69371824a8f964d3c0` |

**Which corpus is the frozen one — demonstrated, not asserted.** While this lane was still running,
another lane added `.agents/reports/craft-truth-g1.md` to the repo's `.agents/`. The harness was run
again and compared against the hashes recorded above:

```
CHANGED  repo/coverage      IDENTICAL  lab/coverage
CHANGED  repo/conflicts     IDENTICAL  lab/conflicts
CHANGED  repo/critical_path IDENTICAL  lab/critical_path
CHANGED  repo/frontier      IDENTICAL  lab/frontier
CHANGED  repo/expansion     IDENTICAL  lab/expansion
```

The **lab** answers did not move by a byte; every **repo** answer did. So the lab is the frozen
corpus and the repo's own `.agents/` is not: every lane that writes a report into `.agents/reports/`
moves the repo answers, and they are 10–100× larger. Use the lab for the before/after comparison of
the three splits; re-baseline the repo corpus only if a split is expected to touch it. (The repo hashes
in the table above are the ones captured at the moment of this lane's measurement; they are already
stale for the repo corpus, which is the point.)

**Which corpus is the frozen one:** the **lab**. `D:\project\swarm-lab\.agents` is a fixed set of seven
files with no board snapshot and no timestamp anywhere in its answers, so its bytes change only when
the corpus changes. The repo's own `.agents/` is *not* frozen — every lane that writes a report into
`.agents/reports/` changes the repo corpus, and the repo's answers are 10–100× larger. Use the lab for
the before/after comparison; re-baseline the repo corpus only if a split is expected to touch it.

The harness (which produced the table and can produce it again after any split) is at
`%TEMP%\dsh-campaign-r3-cli\baseline.mjs`, with the captured answers and `baseline.json` under
`%TEMP%\dsh-campaign-r3-cli\baseline\`. Its source is in the appendix, so a later lane can rebuild it
even if `%TEMP%` is wiped.

---

## 6. What the Lead has to do to land the requirement's first check

`test/run.mjs` and `README.md` are **outside this lane's write scope**, so they were not touched.
The recipe was proved in a copy of the repo (`%TEMP%\dsh-campaign-r3-cli\repo-copy`):

1. `test/run.mjs:27-40` — add two names to the `suites` array:

   ```js
   'task-graph-cli.test.mjs',
   'task-graph-build.test.mjs',
   ```

   The copy then reports `14 test suites, 906 checks executed` — and **`method.test.mjs` fails**
   (exit 1), because the method suite checks that the suite count the README states is the count the
   runner runs.

2. `README.md:469` — `(12 suites, N checks)` → `(14 suites, N checks)`.

3. The copy with both changes: **`ALL SUITES PASSED (14 suites, 906 checks)`**, exit **0**.

So the required check — *`node test/run.mjs` is green with a higher check count* — is satisfied by
those two edits, and each of them is proved, not predicted.

**Landed while this lane was finishing.** The Lead made both edits: the repo's runner now reads
`14 test suites, 910 checks executed` and `ALL SUITES PASSED (14 suites, 910 checks)`, exit 0. (910
rather than the copy's 906 because the `craft-truth` suite grew by four checks in between; the
registration itself is the same two lines.) For one run in between, the runner read
`1 of 14 SUITE(S) FAILED (910 checks executed)` — the `method.test.mjs` check of the README's suite
count, which is what §6 step 2 is about.

---

## 7. Findings

| # | Severity | Where | Finding |
| --- | --- | --- | --- |
| F1 | **Material → resolved by the Lead during this lane** | `test/run.mjs:27-40` | The two new suites were not registered in the runner, so the requirement's first check ("`node test/run.mjs` is green with a higher check count") did not hold in the repo: the runner reported 12 suites / 825 checks, the same as before this lane. `test/run.mjs` is outside this lane's write scope. The Lead registered the two suites while this lane was finishing; the runner now reports `ALL SUITES PASSED (14 suites, 910 checks)`, exit 0. The recipe and the failure it would have caused are in §6. |
| F2 | Non-blocking → resolved by the Lead during this lane | `README.md:469` | The README states the suite count, and the method suite enforces it. Registering the two suites without moving the count makes `method.test.mjs` fail — proven in the copy (§6) and observed live: for one run the runner reported `1 of 14 SUITE(S) FAILED (910 checks executed)`, and the run after the count moved is green. |
| F3 | Non-blocking | `.agents/` (repo corpus) | The repo's own corpus is **not** frozen, and this lane watched it move: another lane's `.agents/reports/craft-truth-g1.md` changed all five repo answers while all five lab answers stayed byte-identical (§5). The byte-identity comparison for the later splits must use `D:\project\swarm-lab`, or re-baseline the repo corpus each time. |
| F4 | Non-blocking | `test/task-graph-cli.test.mjs` | The CLI suite references `tools/task-graph/cli.mjs` **by path** and runs it as a child process — it is a runtime reference, not a static import. `build.mjs` is statically imported by the build suite. If the module-coverage check (a later part of G5) looks for an `import` statement rather than a path reference, `cli.mjs` would read as untested; adding `import { main } from '../tools/task-graph/cli.mjs'` would settle it. Flagged, not changed. |
| F5 | Non-blocking | the requirement's line references | `parseArgs` was at `cli.mjs:28-42` before this change and is at `cli.mjs:54` after it; the requirement's ranges for the later parts (`ops.mjs:230-1190`, `derive.mjs:339-1482`, `index.js:1286-1961`) were **not** re-measured against the current tree. |
| F6 | Non-blocking | the working tree | `git status --porcelain` shows changes that are **not** this lane's: `README.md`, `skills/swarm-engineering/languages/{go,java,python,rust,typescript}.md`, `test/run.mjs`, `test/craft-truth.test.mjs`, `.agents/reports/craft-truth-g1.md` — another lane's work in progress. This lane's own footprint is exactly `tools/task-graph/cli.mjs` (modified), `test/task-graph-cli.test.mjs` (new), `test/task-graph-build.test.mjs` (new). No git write command was run. |

**Failures this lane caused:** none that are still open. The `register-check.mjs` harness failed its
first run on a line-ending assumption (`\n` against a CRLF file) and was corrected; the shipped tree
was never involved.

---

## 8. Not covered — what a later part of G5 still has to do

* The three splits: `createOps` (`ops.mjs`), `deriveGraph` (`derive.mjs`), `buildSwarmToolDefinitions`
  and `apply` (`index.js`). Untouched. Each must show the five answers byte-identical against the §5
  baseline.
* The residual provenance strings: `derive.mjs:605` and `:966` (`live team board (${board.capturedBy})`)
  and the wording at `derive.mjs:35, :183, :194, :225, :246, :253, :1450`. Not read, not touched.
* The module-coverage check and the `craft-examples` gate of design §3.5 — see F4 for the one thing
  that would trip them.
* `test/run.mjs` and `README.md` — the Lead's files; §6 carries the recipe.
* No `npm` on this host: `npm pack`, `npm test` and the published-package checks were not run. The
  runner was driven directly with `node`, which is what `npm test` runs.

**Tool calls:** 24 in the investigation phase (closed on *target exhausted* — the frozen target list
was fully read), 29 in the implementation and verification phases, plus the context-management calls,
which are not work. No target-set change was needed after the freeze.

**Scratch:** everything lived under `%TEMP%\dsh-campaign-r3-cli\` — the four harnesses, the three
injection copies and the repo copy. The copies of repo files are deleted; the harnesses and the
captured baseline are kept until G5 is finished.

---

## 9. Requirement id and task id

* Requirement: **task-23** — board task, revision 4, owner `lead`; write scopes
  `tools/task-graph`, `test/swarm-graph.test.mjs`, `test/task-graph-cli.test.mjs`,
  `test/task-graph-build.test.mjs`, `index.js`.
* Durable requirement of record: `.agents/requirements/global-design.md` **T4**.
* This lane's slice of T4: *the two gaps the gate cannot see today* — the `cli.mjs` parser and the
  two behavioural suites.
* Files written: `tools/task-graph/cli.mjs` (modified), `test/task-graph-cli.test.mjs` (new),
  `test/task-graph-build.test.mjs` (new), and this report.

---

## Appendix — the byte-identity harness

```js
// %TEMP%\dsh-campaign-r3-cli\baseline.mjs
// node baseline.mjs  -> the five answers' raw sha256 for every corpus
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const REPO = 'D:\\project\\dsh-plugins\\dsh-swarm-workflow';
const CLI = path.join(REPO, 'tools', 'task-graph', 'cli.mjs');
const OUT = path.join(process.env.TEMP, 'dsh-campaign-r3-cli', 'baseline');
const OPS = ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion'];
const CORPORA = [
  { label: 'repo', root: REPO },
  { label: 'lab', root: 'D:\\project\\swarm-lab' },
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

const rows = [];
for (const corpus of CORPORA) {
  for (const op of OPS) {
    const res = spawnSync(process.execPath, [CLI, op, `--root=${corpus.root}`], { encoding: 'utf8' });
    const stdout = res.stdout ?? '';
    const file = path.join(OUT, `${corpus.label}-${op}.json`);
    fs.writeFileSync(file, stdout, 'utf8');
    const row = { corpus: corpus.label, op, exit: res.status,
      bytes: Buffer.byteLength(stdout, 'utf8'),
      rawHash: sha(Buffer.from(stdout, 'utf8')), file };
    rows.push(row);
    console.log(`${row.corpus}\t${row.op}\t${row.exit}\t${row.bytes}\t${row.rawHash}`);
  }
}
fs.writeFileSync(path.join(OUT, 'baseline.json'), `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
```

After each split, run it again and compare `baseline.json` with the copy taken before the split: the
`rawHash` of every row must be unchanged.
