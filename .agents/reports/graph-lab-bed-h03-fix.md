# graph-lab bed — the H-03 fix

Work item: the executable test bed under `docs/validation/graph-lab/tools/`.
Board: task-3 (accepted as a delivery, then blocked by a defect in the bed itself).
Lane: `bed-builder` (Developer). Requirement set: `graph-lab/R-02` … `graph-lab/R-09`,
carried by task-3 and by `docs/validation/graph-lab/test-plan.md`.

---

## 1. The defect, and whether I agree with the diagnosis

The Lead reproduced it and reported it; I agree with the diagnosis, and the reproduction
is what the old assertion was measuring.

The old H-03 asserted `{ repoSwarmUnchanged: true, fixtureHashesUnchanged: true,
fixtureFileCountUnchanged: true }`, where `repoSwarmUnchanged` was a diff between a
snapshot of the repository's `.agents/` tree taken before the run and one taken after it.
That is "nothing in the repo `.agents/` changed while the bed ran", and R-09 asks for
"the bed writes nothing". The two are not the same proposition: the repository's
`.agents/` tree is the live corpus of a running swarm — every lane writes reports and
decisions into it — so the old assertion measured the silence of a tree that is never
silent, and failed whenever somebody else was working. The Lead's probe (write
`.agents/lead-concurrency-probe.tmp` into the repository during a background run) made
the run exit 1 with `H-03 UNEXPECTED-FAIL`.

A concurrent writer is not the bed. The fix therefore had to move the assertion from
"the tree stayed silent" to "this process did not write outside its own scratch space".

## 2. The mechanism, and why this one

**A write ledger, not a tree diff.** `docs/validation/graph-lab/tools/lib/write-tracker.js`
(96 lines, new) installs a patch on the shared CommonJS `node:fs` export object when
it is loaded — that is, before the bed writes anything. `import fs from 'node:fs'`
yields that shared object, so a property patch on it is seen by every module of the bed
that calls `fs.writeFileSync(...)` through the object: the bed, the mutation matrix and
the libraries alike. That was verified empirically rather than assumed: the bed, its
matrix children and the M-14 child all record their own writes (the M-14 child's
observed count is exactly 1 — §5).

The instrumented surface is the sync write API the Lead named — `writeFileSync`,
`appendFileSync`, `mkdirSync`, `rmSync`, `rmdirSync`, `unlinkSync`, `renameSync`,
`copyFileSync`, `cpSync` — and for each call the **resolved target path** is recorded
(`path.resolve`). For `renameSync`, `copyFileSync` and `cpSync` the destination is the
write, so the second argument is the recorded target; for the rest it is the first.
`mkdtempSync` is deliberately *not* instrumented: the bed creates its own temporary root
with it, and counting the root's own creation as a write outside itself would be wrong.

**The allowed set** is: everything below the bed's own temporary root
(`fs.mkdtempSync(path.join(os.tmpdir(), 'graph-lab-'))`, `run.mjs:202`, registered with
`setTempRoot` at `run.mjs:204`), plus explicitly named paths:

- the `--json=<file>` output path — the caller's own choice, which may live anywhere; it
  is excluded by an exact path (not a prefix rule), and the code says so at
  `run.mjs:79-82`;
- in the mutation harness only, the scratch directory it owns and hands to the M-14
  child — the harness's own create/remove of that directory is necessarily outside the
  parent's root, so the parent's ledger must not count its lifecycle. **The child gets
  no such allowance**: the one byte it writes there is outside its own root, and that
  asymmetry is exactly what the mutation injects.

Everything else that this process writes is counted.

## 3. H-03's exact new expected value

```json
{ "fixtureHashesUnchanged": true, "fixtureFileCountUnchanged": true, "writesOutsideTempRoot": 0 }
```

`checks.mjs:361-367` (expected) and `run.mjs:353-357` (observed). The two
fixture-side assertions are kept **exactly** as they were — they are what makes M-13
discriminate — and `repoSwarmUnchanged` is gone from H-03 entirely.

## 4. The repo `.agents/` diff, demoted to an observation

The diff is kept, but it can no longer fail the run:

- the count of changed files under the repository's `.agents/` is computed at the same
  moment the fixture snapshot is taken (`run.mjs:337-350`);
- it is reported on **stderr**, as `concurrent writer (R-09): N file(s) under the
  repository .agents/ changed while this run was in flight — an observation about other
  writers, not about the bed; the bed's own writes are asserted by H-03
  (writesOutsideTempRoot=0)` (`run.mjs:511-518`);
- it is **not** part of stdout, on purpose: stdout has to stay byte-identical between
  two runs for H-01 to hold, and that number is another writer's to move. A constant
  summary line names the observation, so the reader of the report knows the number is
  elsewhere.

## 5. M-14 — the new failure proof

`M-14` (`mutations.mjs:231-233`) is a negative control on the bed: the bed performs one
write to a path outside its own temporary root.

- the harness creates `path.join(os.tmpdir(), 'graph-lab-outside-<pid>')` — a sibling of
  the bed's own root in the system temp directory — removes it afterwards, and hands it
  to the child through `GRAPH_LAB_OUTSIDE_DIR` (`mutations.mjs:317-347`);
- the child writes one byte there (`run.mjs:221-229`) and never touches the repository;
- the child's own ledger counts that byte: observed `writesOutsideTempRoot: 1`, so H-03
  goes red.

Measured, by running the child by hand with the injection in the environment:

```
$env:GRAPH_LAB_INJECT='write-outside'; $env:GRAPH_LAB_OUTSIDE_DIR=<tmp>; node …/run.mjs --layer=D --json=<f>
exit=1
H-03 UNEXPECTED-FAIL [graph-lab/R-09] the bed wrote nothing outside its own temporary root, …
child JSON H-03: {"status":"UNEXPECTED-FAIL",
                  "expected":{"fixtureHashesUnchanged":true,"fixtureFileCountUnchanged":true,"writesOutsideTempRoot":0},
                  "observed":{"writesOutsideTempRoot":1,"fixtureHashesUnchanged":true,"fixtureFileCountUnchanged":true}}
outside dir: outside-write.txt  1 byte
```

The child observes exactly **1**, as required. M-14 discriminates, so it is **not**
registered in the matrix-level defect registry — the registry still holds KD-07, KD-09
and KD-10, and nothing was removed from it.

## 6. The seven acceptance criteria, measured

| # | Criterion | Command | Result |
|---|---|---|---|
| 1 | two consecutive runs, exit 0, byte-identical stdout, 43 checks | `node docs/validation/graph-lab/tools/run.mjs` ×2 | exit 0 / exit 0; stdout sha256 `7AC3152BDD914647BA9DD7402A64BCDC98650D7583C432CEF46AFD100EB3514D` both times, 39508 B both times; `checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP` |
| 2 | the concurrent-writer probe no longer fails the run | `Start-Process node …run.mjs` + write `.agents/lead-concurrency-probe.tmp` 8 s in | **process exit code 0**; `H-03 PASS`; stderr: `concurrent writer (R-09): 1 file(s) under the repository .agents/ changed while this run was in flight — an observation about other writers, not about the bed` (the probe file was removed afterwards; `git status` unchanged) |
| 3 | M-14 in the matrix and discriminating; the new pair count | the run's own SUMMARY | `mutation matrix (R-03): 14 mutations, 38 pairs — 34 discriminate, 4 known defects, 0 failures`; `M-14 PASS — make the bed write one byte outside its own temporary root` / `H-03: discriminates (PASS → UNEXPECTED-FAIL)` |
| 4 | M-13 still discriminates H-02 and H-03 | the run's own SUMMARY | `M-13 PASS — make the bed write one byte into the fixture` / `H-02: discriminates (PASS → UNEXPECTED-FAIL)` / `H-03: discriminates (PASS → UNEXPECTED-FAIL)` — the fixture-side assertions were not weakened |
| 5 | the frozen fixture still matches the manifest; no new git change | `node …run.mjs --layer=A --verify-manifest` ; `git status --porcelain` | `manifest: 8/8 files match, 0 mismatched` (exit 0); `git status` = ` M docs/validation/README.md`, `?? .agents/`, `?? docs/validation/graph-lab/` — exactly the three entries the Lead already had |
| 6 | the shipped suite still passes | `node test/run.mjs` | `ALL SUITES PASSED (12 suites, 843 checks)`, exit 0 |
| 7 | the matrix reports 0 failures and no new unregistered known defects | the run's own SUMMARY | `38 pairs — 34 discriminate, 4 known defects, 0 failures`; the 4 known-defect pairs are the already-registered KD-07 (M-04/G-13), KD-09 (M-07/G-05) and KD-10 (M-11/S-01, M-11/S-04) |

Assertion discipline stays green: `8 source file(s) scanned, 0 offender(s)`.

## 7. What changed on disk in this lane — and a concurrent-edit disclosure

The fix was **largely already on disk** when I took the lane over: the ledger module, the
`setTempRoot`/`allowPath` wiring in `run.mjs`, the new H-03 in `checks.mjs`, and M-14
with the outside-directory mechanism in `mutations.mjs` were present before my first
edit. My own edit attempts in `run.mjs` and `checks.mjs` failed with "old_string was
not found" precisely because the target text was already there.

Two things I found and handled:

1. **The M-14 injection block was present twice in `run.mjs`** when I read it at 18:12
   (lines 220-228 and 230-238). Duplicated, the child would have written two bytes and
   reported `writesOutsideTempRoot: 2` instead of the specified 1. My removal edit
   reported "old_string was not found" because the duplicate had already been removed by
   a concurrent writer; the state I verified (child observes exactly 1) is the state on
   disk now.
2. This lane was editing `run.mjs` / `checks.mjs` / `mutations.mjs` at the same time as
   the Lead, and I warned the Lead about the overlap before finishing. The files on disk
   at the end of this lane, with their sha256 prefixes:

```
docs\validation\graph-lab\tools\boards.mjs   4C51B13500FF   66 lines
docs\validation\graph-lab\tools\checks.mjs   A4B2F09B8297  431 lines
docs\validation\graph-lab\tools\mutations.mjs 2956732913F6  444 lines
docs\validation\graph-lab\tools\run.mjs      AD8EA19B6A40  531 lines
docs\validation\graph-lab\tools\lib\assert.js         5F572C3C8C32  102 lines
docs\validation\graph-lab\tools\lib/cycle-fixture.js  9C8542BA42FB   59 lines
docs\validation\graph-lab\tools\lib/derive.js         D0A6DAE0C9D0   48 lines
docs\validation\graph-lab\tools\lib/write-tracker.js  D64716FF15A0   96 lines  (new)
```

No file outside `docs/validation/graph-lab/tools/**` was touched by this lane, and the
only report this lane created is this one.

## 8. What the ledger does not cover, and what was not verified

Stated rather than hidden:

- **The instrumented surface is the sync write API only.** `fs.promises`,
  `fs.createWriteStream` and `fs.symlinkSync` are outside it, so a write performed
  through one of those surfaces would not be counted. The bed does not use them for
  anything it asserts about; the hole is in the mechanism, not in this run.
- **The ledger is per process.** A child process's writes are not in the parent's
  ledger. That is correct for the assertion (the parent must not write outside its own
  root) but it means the parent's number says nothing about what a child wrote — which
  is exactly why M-14 has to be run as a child and judged by that child's own count.
- **The `--json` path is excluded by name.** A caller who points `--json` at a path
  inside the repository gets a write there that the ledger does not count. That is the
  caller's own choice, but it is a hole by construction.
- **The M-14 scratch directory is allowed for the harness's lifecycle.** The parent's
  ledger ignores that exact path so that the harness's own create/remove is not read as
  a bed write; the child has no such allowance.
- **Not verified end-to-end**: a write through `fs.promises` or the stream API (no
  negative test exists for it), the bed's behaviour on a host where `os.tmpdir()` is not
  writable, and the `KNOWN-DEFECT` entries' fixes (they are the plugin's, not the
  bed's).
- **The observation line is stderr-only.** It is deliberately absent from stdout (for
  determinism) and therefore absent from the `--json` payload as well, which carries the
  43 check verdicts only.

## 9. The checks that can still not fail

13 of the 43 checks have **no mutation pair** at all: `B-01, B-02, B-07, G-02, G-04,
G-17, G-19, G-23, G-25, H-04, H-05, S-05, S-06`.

- `B-01, B-02, B-07, H-04, H-05` are the registered known defects (KD-01 … KD-06): they
  are red by construction, so a mutation cannot turn them green — the matrix's rule for
  a red base is "the observation changed", and no mutation moves them.
- The remaining eight are PASSing checks with no mutation coverage, and they are the
  real "check that cannot fail" residue of this bed: `G-02, G-04, G-17, G-19, G-23,
  G-25, S-05, S-06`. They assert structure (id and edge counts, a note string, empty
  arrays, an envelope key set, the cycle fixture's coverage census) that no current
  mutation touches. Closing them needs new mutations, not new assertions — the honest
  next step, and it belongs to the plan, which the Lead owns.

## 10. The one-line answer

H-03 now fails only when the bed itself writes: the assertion is the bed's own write
ledger (`writesOutsideTempRoot: 0`), the concurrent-writer diff is an observation that
cannot fail the run, and the new check has a mutation that turns it red (M-14, observed
value 1).
