# Round 1 (V-02) — determinism: the same run must give the same answer

**Requirement:** `task-22` / V-02 — durable copy `.agents/requirements/verification-campaign.md:28-32`.
The board task's `check:` and `source:` agree with the durable file; the only difference is that the board task lists `test/lib/host-cordis.mjs` in the target list and the file's `check:` additionally demands the **per-suite / per-file result line** per run — that is captured below. No conflict to report.

**Role:** Tester. **Bundle:** `D:\project\dsh-plugins\dsh-swarm-workflow` (git HEAD `7653903`, the fix round is uncommitted).
**Canonical:** `D:\project\lazible-jcode` — read-only; `git status --porcelain` empty at the end (untouched).
**Environment:** Windows PowerShell 5.1 (Desktop), Node v24.21.0 from `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin` prepended to `$env:Path` in every shell (`node` is not on PATH by default). Other campaign lanes were running concurrently on this machine during every run.

---

## 1. The runs

Interleaved exactly as the requirement asks: **suite, guard, suite, guard, suite, guard**, then a fourth pair and one extra self-check.

Every command ran with the **bundle root as the working directory** (`Set-Location D:\project\dsh-plugins\dsh-swarm-workflow`).

| seq | surface | exact command | exit code | suites | checks reported | failing-check set |
|---|---|---|---|---|---|---|
| 1 | suite | `node test/run.mjs` | 0 | 7 | 363 per-check `ok` lines; `ALL CHECKS PASSED (79)`; `passed: 27 failed: 0 not comparable: 0 skipped: 2` | ∅ |
| 2 | guard | `node tools/check-policy.mjs` | 0 | — | `passed: 37 failed: 0 not comparable: 0 skipped: 0` | ∅ |
| 3 | suite | `node test/run.mjs` | 0 | 7 | identical to seq 1 | ∅ |
| 4 | guard | `node tools/check-policy.mjs` | 0 | — | identical to seq 2 | ∅ |
| 5 | suite | `node test/run.mjs` | 0 | 7 | identical to seq 1 | ∅ |
| 6 | guard | `node tools/check-policy.mjs` | 0 | — | identical to seq 2 | ∅ |
| 7 | suite | `node test/run.mjs` | 0 | 7 | identical to seq 1 | ∅ |
| 8 | guard | `node tools/check-policy.mjs` | 0 | — | identical to seq 2 | ∅ |
| 9 | guard (Self, extra) | `node tools/check-policy.mjs --self` | 0 | — | `passed: 27 failed: 0 not comparable: 0 skipped: 2` | ∅ |

Logs kept during the round (deleted with the scratch dir): `run1-suite.log` … `run4-suite.log`, `run1-guard.log` … `run4-guard.log`, `run4-self.log`.

### Per-suite result lines (identical in every suite run, seq 1/3/5/7)

| suite | per-check `ok` lines | result line the suite prints |
|---|---|---|
| `render-prompt.test.mjs` | 153 | `ALL CHECKS PASSED` |
| `method.test.mjs` | 165 | `ALL CHECKS PASSED` |
| `swarm-tools.test.mjs` | 0 | `ALL CHECKS PASSED (79)` |
| `gating.test.mjs` | 0 | `ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar)` |
| `verbatim.test.mjs` | 45 | `ALL CHECKS PASSED` |
| `skill-stamp.test.mjs` | 0 | `ALL CHECKS PASSED` |
| `policy self-check` | 0 | (the guard's Self counters) `passed: 27 failed: 0 not comparable: 0 skipped: 2` |
| **total** | **363** | `ALL SUITES PASSED (7)` |

The suite **list** was the same seven suites in the same order in every run.

### Guard summary (identical in every guard run, seq 2/4/6/8)

```
POLICY DRIFT CHECK: mode Check | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 37   failed: 0   not comparable: 0   skipped: 0
```

The `canonical @ <sha>` line was **constant** across all four guard runs — `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`, equal to HEAD — so the canonical did not move under the round.

---

## 2. Verdict

**Do any two runs differ?** In **verdict, exit code, suite count, check count and failing-check set: no.** All nine runs returned exit code 0, the same seven suites, the same per-suite result lines, the same 363 per-check lines, the same guard counters, and an empty failing-check set.

In **raw output bytes: yes — exactly one line**, in the suite's stdout only (finding N-1 below). No reported count changes.

**Conclusion: the suite and the drift guard are deterministic in this round.** Nine runs, four interleaved pairs, no count ever moved.

---

## 3. Findings

### N-1 — Non-blocking — the suite's stdout is not byte-reproducible: one line carries a per-run random temp path

Evidence (line-by-line diff of the captured logs): run1 vs run2 → **1 differing line of 623**; run2 vs run3 → 1; run3 vs run4 → 1. The line is the host-runtime path the gating suite prints:

```
host runtime: file:///C:/Users/leroy/AppData/Local/Temp/dsh-cordis-XocAmV/node_modules/@deepseek-ai/cordis/lib/index.js
host runtime: file:///C:/Users/leroy/AppData/Local/Temp/dsh-cordis-R59CUV/node_modules/@deepseek-ai/cordis/lib/index.js
host runtime: file:///C:/Users/leroy/AppData/Local/Temp/dsh-cordis-kMwA83/node_modules/@deepseek-ai/cordis/lib/index.js
host runtime: file:///C:/Users/leroy/AppData/Local/Temp/dsh-cordis-0f7DUD/node_modules/@deepseek-ai/cordis/lib/index.js
```

Cause: `test/lib/host-cordis.mjs:123` — `const target = mkdtempSync(join(tmpdir(), 'dsh-cordis-'))` gives every run a fresh directory name; `test/lib/host-cordis.mjs:126` removes it again in a `process.on('exit')` handler.

Impact: **no count and no verdict changes** — the two sides of every diff are the same path with a different random suffix. What it does mean:

* "the suite's output is byte-identical between runs" is **not** available as a determinism oracle; the per-run numbers are the oracle.
* the printed path points at a directory that no longer exists once the run ends, so a reader following it finds nothing.

### N-2 — Non-blocking — the suite prints no total check count

V-02's check asks for "the exact number of suites and checks reported". The suite reports a count for only two of its seven parts — `swarm-tools.test.mjs` prints `(79)`, and the `policy self-check` part prints the guard's own counters (`27/0/0/2`). The other five print a bare `ALL CHECKS PASSED`, and `skill-stamp.test.mjs` prints neither per-check lines nor a number. The "363" in the table above is therefore a **derived** number (the count of per-check `ok` lines in the log), not a reported one. It was identical in all four suite runs, so the determinism conclusion is unaffected — but the suite cannot currently be compared by a machine on a single reported total.

*Recommendation (the Lead owns the change): have `test/run.mjs` print a total check count next to `ALL SUITES PASSED (n)`.*

### N-3 — Non-blocking (positive observation) — the guard's Check-mode output is byte-identical across runs

The four guard logs have the same SHA-256 (`4B84261D7C5AD65F…`) and differ in **0 lines**. Whatever the suite does between guard runs, it does not perturb the guard.

### State-leak checks (the requirement's own list)

| what the requirement names | observation | verdict |
|---|---|---|
| leftover state in the OS temp directory | `dsh-cordis-*` directories in `$env:TEMP`: **0 before** the last suite run, **0 after** it | no leftover |
| a cached `app.asar` extraction carried between runs | the arm extracts into a **fresh** `mkdtemp` directory on every run (`host-cordis.mjs:123`) and deletes it on exit (`:126`); the four runs used four different directories | no cache, no carry-over |
| run order (suite ⇄ guard interleaving) | all four interleaved pairs produced identical numbers | no order dependence |
| a wall-clock assumption | the suite logs contain **0** timestamp-like lines (search for `\d{4}-\d{2}-\d{2}` / `\d{2}:\d{2}:\d{2}` → 0 matches); 622 of 623 lines are byte-identical across runs | no clock dependence |
| files the suite writes into the bundle tree | newest mtime of any bundle file is **00:40:20** (`.agents/requirements/verification-campaign.md`, written by the Lead); **no** bundle file has an mtime inside the run window (00:44:14–00:47:xx) | the suite writes nothing into the tree |
| `git status` before/after the runs | 25 lines, exactly the expected paths — the fix round's 21 modified files plus `?? .agents/`, `?? docs/host-adaptation.json`, `?? docs/host-adaptation.md`, `?? test/lib/asar.mjs`, `?? tools/` — unchanged by the round | tree untouched by the round |
| canonical repository | `git -C D:\project\lazible-jcode status --porcelain` → empty | canonical untouched |

### Machine load

Every run in this round executed while other campaign lanes were active on the machine. **No run failed and no count differed**, so **no isolated re-run was necessary**; the only difference observed (N-1) is a random directory name, not a count, and it appeared in every run — under load and in every interleaved position. The report therefore records no "differs under load" / "differs in isolation" pair: there was nothing to re-run.

### The requirement's own `source:` — the fix round's acceptance criteria 2 and 4

* **Criterion 2** (`swarm-plugin-consistency-fixes.md:199`): *"The full suite (`node test/run.mjs`) is green on the local model and green on the real cordis extracted from the packed `app.asar`, with the `[host runtime]` arm running by default."* — met in every suite run: exit 0, `ALL SUITES PASSED (7)`, and the gating suite printed `ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar)` — the arm **ran**; it did not print *skipped*.
* **Criterion 4** (`swarm-plugin-consistency-fixes.md:201`): *"The guard runs from the bundle root, exits 0, and reports 0 drifted / 0 failed."* — met: the guard was invoked with the bundle root as cwd, exit 0, `0 drifted`, `failed: 0`.

---

## 4. What this round did **not** cover

1. **No fault injection.** Nothing here shows that a check can fail — that is V-04. A green, stable run says the oracle is stable, not that it discriminates.
2. **`--self` mode was run once** (seq 9), as a baseline confirmation of the Lead's stated numbers. It is also exercised inside every suite run (the `policy self-check` part), and its counters were identical in all four suite runs (`27/0/0/2`).
3. **The canonical-moving state** (the pinned revision ≠ HEAD) was not exercised — that is V-05(b). Every run here compared against the pinned revision `f301fe05…`, which happened to equal HEAD.
4. **Windows PowerShell 5.1 only** — no PowerShell 7, no Linux, no macOS. The wrapper's shell-fallback order was not varied.
5. **The six suite files were not read** beyond the target list (`test/run.mjs`, `test/lib/host-cordis.mjs`); the per-suite counts are read from their output.
6. **Load was ambient, not induced.** The runs coincided with other lanes; no deliberate stress was applied.
7. **The scratch dir `$env:TEMP\dsh-campaign-r1\`** held the captured logs during the round and was deleted at the end of it.

---

## 5. Cleanup

* `$env:TEMP\dsh-campaign-r1\` — deleted at the end of the round (verified absent afterwards).
* No file in the bundle was created, modified or deleted by this round except this report, `.agents/reports/round-1-determinism.md`.
* The canonical repository was not written to at any point.
