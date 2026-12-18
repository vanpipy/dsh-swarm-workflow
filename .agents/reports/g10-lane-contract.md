# G10 — Lane B: the five answers' JSON held byte-identical on a frozen corpus

- **Round:** G10 (the standing contract), board task **task-53**
- **Requirements of record:** `.agents/requirements/g10-measure-the-plugin.md` — **G10-5** and **G10-8** (verdicts in §8)
- **Files written by this lane (nothing else):**
  - `test/task-graph-ops.test.mjs` (new, 365 lines)
  - `test/fixtures/task-graph-answers.golden.json` (new, 40 843 bytes)
  - this report
- **Date:** 2026-12-09

## 1. What was built and why

The plugin answers five questions about its own task graph — `coverage`,
`conflicts`, `critical_path`, `frontier`, `expansion` — through
`runOp` in `tools/task-graph/ops.mjs` (`OP_NAMES` at `:28`, `runOp` at `:1271`).
Until now their JSON was compared by hand in the rounds that had a reason to
compare it, and the comparison was thrown away. This lane makes it a standing
check:

`test/task-graph-ops.test.mjs` builds the graph from a **frozen corpus fixture
it writes itself**, runs all five answers, and compares their JSON **byte for
byte** with `test/fixtures/task-graph-answers.golden.json` after exactly two
named normalisations.

A missing golden is **red**, never green: the suite prints the expected JSON,
the file it wrote outside the repository, and the exact command that copies the
file into place. The suite **never writes the golden** — check 11 reads the
golden's bytes before and after the run and fails if they differ. A change in
the answers is a contract change, and the round that makes it records the
before and after.

## 2. The frozen corpus fixture

The fixture is the suite's own, not the repository's live `.agents/`, which moves
every time a lane writes a report. Its three parts are literals in the suite:

| Part | Path in the throwaway workspace | Content |
| --- | --- | --- |
| `REQUIREMENT_SET` | `.agents/requirements/alpha.md` | `# Alpha`, then `## R-01 first requirement` and `## R-02 second requirement`, each with a 4-space `check:` and `source:` field |
| `REPORT` | `.agents/reports/alpha-report.md` | `# alpha report`, `Work done.`, and the line `covers: R-01` |
| `BOARD` | `.agents/graph/board-snapshot.json` | a captured board: two tasks (`task-1` in progress, `task-2` pending and blocked by `task-1`), both claiming the write scope `alpha.md`, so the conflicts answer has something to find |

The suite writes those files into a workspace under the OS temp directory,
derives the graph there, and reads the board from the fixture's own snapshot.
The repository's `.agents/` is never read, so a lane that writes a report
cannot move this check.

Two workspaces are built (check 6): the answers derived from the second must
be byte-identical to the answers derived from the first.

## 3. The five answers and what the comparison proves

`answers` holds the five answers keyed by their op names, in `OP_NAMES` order.
The canonical bytes are

```
Buffer.from(JSON.stringify(answers, null, 2) + '\n', 'utf8')
```

and the comparison is over those bytes — the whole file, not a field, not a
hash of a hash. The suite prints the sha256 of what it produced and of the
golden it read, so a human can see the two digests side by side.

What this proves is **byte-identity of the five answers on a frozen corpus**:
the derivation, the board read and the five ops produce the same JSON as when
the golden was recorded. What it does **not** prove is that an answer is
*correct* — that is the craft of the ops, not of this check.

The 11 checks:

1. the fixture holds the corpus it says it holds
2. the graph derives — node and edge counts and the node types
3. the board is read from the fixture snapshot
4. the five answers run and name themselves
5. no answer is degraded
6. two workspaces produce byte-identical answers
7. the answers name no path outside the workspace placeholder
8. the golden file is present and non-empty
9. the golden holds the five answers' JSON
10. the answers match the golden byte for byte
11. the suite did not rewrite the golden

## 4. The two normalisations, and why each is needed

They are the two G10-5 names, and nothing else is normalised.

1. **the volatile timestamps** — `withoutTimestamps(value)` drops the keys
   `generatedAt`, `derivedAt` and `capturedAt` wherever they appear. They are
   the moment the run happened; two runs a second apart differ in them by
   construction, so comparing them would make the check report on the clock.
2. **the absolute workspace root** — `withoutRoot(value, root)` replaces the
   absolute path of the throwaway workspace with the literal `<workspace>` in
   every string value and key. The workspace lives under the OS temp
   directory, whose name differs on every run; the root is machine-dependent
   by construction and is not part of the answers' contract.

Everything else compares byte for byte. Check 7 is the guard on the second
normalisation: the answers must contain no other path from the machine (no
temp directory name, no workspace path) — so the normalisation cannot quietly
hide a third source of drift.

## 5. The red proof — the golden changed by one byte

The proof was made on a **copy outside the repository**:
`D:\project\g10\control-golden\` holds a copy of `tools/` and `test/`, and its
golden was changed by one byte with `D:\project\g10\patch-golden.mjs`.

**The discriminating case** — one byte changed *inside a string*, so the
golden stays valid JSON and only the byte-for-byte check can fail:

```
patched byte 6091: R (0x52) -> X (0x58)
the file is still 40843 bytes

produced bytes: 40843
produced sha256: ac88a393e161f8049be62878a5660ebfcb2460a621f6274c3a4436c976865d35
golden sha256: 107e2eaf55217a35a394136016e4bb0b69ba968c1bde133e0767556caec77ecf
SUITE CHECKS: 11
1 CHECK(S) FAILED
FAILED: the five answers' JSON matches the golden byte for byte (first difference at byte 6091; produced 40843 bytes, golden 40843 bytes)
EXIT=1
```

Exactly one check fails, it is the byte-for-byte check, and it names the byte
that differs. The check discriminates: it is not a JSON-parse proxy.

**The blunt case** — one whitespace byte changed (offset 1234, `0x20` → `0x30`),
which also breaks the JSON: exit 1, two checks failed (`the golden file holds
the five answers' JSON` and the byte-for-byte check, `first difference at byte
1234`). Both proofs leave the repository's own golden untouched — its digest
after both was `AC88A393E161F8049BE62878A5660EBFCB2460A621F6274C3A4436C976865D35`.

## 6. The green runs

```
$ node test/task-graph-ops.test.mjs
produced bytes: 40843
produced sha256: ac88a393e161f8049be62878a5660ebfcb2460a621f6274c3a4436c976865d35
golden sha256: ac88a393e161f8049be62878a5660ebfcb2460a621f6274c3a4436c976865d35
SUITE CHECKS: 11
ALL CHECKS PASSED
EXIT=0
```

Two consecutive runs printed the same digest — the golden is not
machine-dependent.

**How the golden came to exist.** The suite does not write it. With no golden
present the suite printed the expected JSON, the file it wrote outside the
repository, and the command that copies it into place:

```
node -e "const fs=require('node:fs'),path=require('node:path');const dest=path.resolve('test/fixtures/task-graph-answers.golden.json');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(process.argv[1],dest)" "C:\Users\leroy\AppData\Local\Temp\swarm-task-graph-answers.expected-ac88a393e161.json"
```

That command was run by hand (exit 0); the expected file's name carries the
first twelve characters of its digest, so a stale file cannot be copied by
mistake.

**A run writes nothing into the repository.** `git status --porcelain` was
captured before and after two runs: 9 lines before, 9 lines after, the two
identical (`STATUS IDENTICAL AFTER THE RUNS: True`). The status is the
repository's, other lanes' edits included:

```
 M .agents/designs/plugin-global-design.md
 M README.md
 M test/run.mjs
?? .agents/decisions/2026-12-09-the-plugin-measures-itself.md
?? .agents/designs/g10-measure-the-plugin.md
?? .agents/requirements/g10-measure-the-plugin.md
?? test/fixtures/
?? test/task-graph-ops.test.mjs
?? tools/health.mjs
```

## 7. The repository's own runner

```
$ node test/run.mjs
  task-graph-build.test.mjs    37 checks
  task-graph-ops.test.mjs      11 checks
  16 test suites, 1538 checks executed
2 of 17 SUITE(S) FAILED (1538 checks executed)
```

My suite is registered and passes (11 checks). Two suites fail, and neither
is this lane's file:

- `method.test.mjs` — `FAIL inventory: the README claims no unmodified
  shipping of the shipped text -> 1 paragraph(s) claim unmodified shipping
  without naming .agents/decisions/`. That check reads `README.md`, which the
  other lane of this round has modified; the lane that owns it owns the fix.
- `module-coverage.test.mjs` — `Error: Cannot find module
  'D:\project\dsh-plugins\dsh-swarm-workflow\test\module-coverage.test.mjs'`.
  The file does not exist yet; it belongs to the other lane.

For the module-coverage check this lane's suite contributes the reference it
looks for: the literal `tools/task-graph/ops.mjs` appears at
`test/task-graph-ops.test.mjs:6` (the header) and at `test/task-graph-ops.test.mjs:47`
(the import). That the check then passes is the other lane's verification to
run, not this lane's to claim.

## 8. Requirement verdicts

**G10-5 — the five answers are a standing contract, not a per-round promise.**
**met.** Evidence: the suite builds the graph from a frozen corpus fixture it
writes itself (`§2`), runs the five answers, and compares their JSON byte for
byte with `test/fixtures/task-graph-answers.golden.json` after exactly two
named normalisations (`§4`); a missing golden is red (`§6`, the first run
before the golden existed reported `3 CHECK(S) FAILED` and `golden sha256:
none (the golden is missing)`); the suite never writes the golden (check 11,
and the git status is identical before and after a run — `§6`); the suite is
green (`ALL CHECKS PASSED`, exit 0) and is proved red when the golden changes
by one byte on a copy outside the repository (`§5`).

**G10-8 — the round changes only what it says it changes.** **met for this
lane's share; not demonstrated for the round as a whole.** This lane added
exactly the two files G10-8 names for it — `test/task-graph-ops.test.mjs` and
`test/fixtures/task-graph-answers.golden.json` — plus this report, and
touched nothing else (`§6`, the git status: the two paths appear as untracked,
and no tracked file of this lane's appears as modified). G10-8's own check —
"`git status --porcelain` lists exactly the files above; `node test/run.mjs` is
green with two more suites than before" — is the round's check: the other
lane's `test/module-coverage.test.mjs` does not exist yet, so `node
test/run.mjs` is not green for the round and cannot be, from this lane.

## 9. What I saw as risky, and how it shaped the work

- **The golden is a contract, and a wrong golden is worse than no golden.**
  So the suite never writes it, and the write is a human step whose command the
  suite prints. This is also why the red proof was made on a *copy* outside
  the repository: proving red must not damage the golden it proves against.
- **A normalisation can hide drift.** Two are allowed and both are named and
  justified; check 7 exists so that a third source of machine-dependence
  cannot slip in behind the second one.
- **A comparison that cannot fail is theatre.** The red proof was run twice,
  once on a byte that keeps the JSON valid — so the failing check is the
  byte-for-byte comparison itself, not the JSON parse.
- **The fixture is the contract's other half.** If the fixture moved with the
  repository's live `.agents/`, every lane that wrote a report would turn the
  check red for a reason that is not a contract change. The fixture is
  therefore written by the suite into a throwaway workspace.

## 10. How the work was organised

The suite follows the house pattern of `test/task-graph-build.test.mjs`: a
`check(name, ok, detail)` helper, a `SUITE CHECKS: N` footer, an
`ALL CHECKS PASSED` line, `FAILED: <name> (<detail>)` lines, and a non-zero
exit when a check fails. The graph is derived with `deriveGraph` from
`tools/task-graph/derive.mjs`, the board is read with `loadBoard` from
`tools/task-graph/build.mjs`, and the answers are produced by `runOp` from
`tools/task-graph/ops.mjs` — the three shipped modules the check needs, none
of them modified.

The proof work happened outside the repository, in `D:\project\g10\`: the
patch script (`patch-golden.mjs`) and the copy of `tools/` + `test/` used for
the red proof (`control-golden/`). Nothing under `D:\project\g10\` is a
deliverable.

## 11. What was deliberately not done, and what could not be verified

- **Not done by design:** the repository's live `.agents/` corpus is never
  compared. It moves whenever a lane writes a report, so comparing it would
  make the standing check report on the lanes instead of on the contract.
- **Not done (other lanes' files):** `tools/health.mjs`,
  `test/module-coverage.test.mjs`, `test/fixtures/health-baseline.json`,
  `package.json`, `test/run.mjs` (the runner registration of this suite was
  done by the coordinator; `test/run.mjs` is modified in the working tree and
  is not this lane's file), `tools/task-graph/**`, `craft/`, `skills/`,
  `index.js`.
- **Not verified:** that the five answers are *correct* — this check proves
  byte-identity, not correctness; that the other lane's module-coverage suite
  passes with this suite's reference in it (the file does not exist yet);
  that the round's `node test/run.mjs` is green (it is not, for the two
  reasons in §7, both owned elsewhere).
- **Not read in full:** `tools/task-graph/ops.mjs` — the lane used its
  published surface (`OP_NAMES`, `runOp`) and the five op names in the
  requirement of record, and did not audit the ops' internals.
- **The lead's own measurements** (craft corpus 70 701 bytes against the
  72 403 cap; 6 190 lines of shipped JavaScript across nine modules) were
  taken as reference only; this lane did not re-measure them, because they
  belong to the instrument lane.

## 12. The statement about my own prompt

My prompt carried the global policy section **"Code Health and Change Risk
Policy"** (sections 7.0–7.7 of the global execution policy), which says, among
other things: *"Code Health informs implementation strategy, delegation,
verification, and acceptance. It does not replace the task's functional
requirements or justify unrelated refactoring."* and, on strategy: *"Low risk:
focused implementation. Parallel work is acceptable when tasks and file
ownership are independent."* This lane's change is low risk and independent
(its own two files), and the policy is why the change stayed at two new files
with no edit to a shipped module.
