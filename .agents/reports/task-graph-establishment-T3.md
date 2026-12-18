# T3 — the `covers` edge survives the host's own path style

**Requirement:** `task-graph-establishment/T3`
**Requirement file:** `.agents/requirements/task-graph-establishment.md` (block T3) — the requirement file wins over the brief; it and the brief **agree**, no disagreement to report.
**Lane:** Developer (`path-fixer`), board task `task-8`
**Repo:** `D:\project\dsh-plugins\dsh-swarm-workflow`, branch `004-graph-task-capability`, HEAD `03d4030`
**Files changed:** `tools/task-graph/derive.mjs` only. No commit, no branch, no push, no test file touched.

---

## 1. What changed (file:line, final state)

| file:line | change |
| --- | --- |
| `tools/task-graph/derive.mjs:76-77` | the requirement-set path pattern now matches **either** separator: `const REQ_SET_PATH_RE = /\.agents[\\/]requirements[\\/][A-Za-z0-9._-]+\.md/g;` (was forward-slash-only; the requirement file cites the pattern at `derive.mjs:72`, in the tree I started from it sat at `:76` after task-7's id-reader landed) |
| `tools/task-graph/derive.mjs:525` | new helper `const stemOf = (m) => m.replace(/^.*[\\/]/, '').replace(/\.md$/, '');` — the stem extraction strips either separator, so `D:\…\.agents\requirements\graph-task-capability.md` yields the stem `graph-task-capability`, not `requirements\graph-task-capability` |
| `tools/task-graph/derive.mjs:526-527` | the reader keeps **all** distinct set mentions: `const setMentions = [...new Set(boardText(t).match(REQ_SET_PATH_RE) || [])];` and `const namedStems = [...new Set(setMentions.map(stemOf))];` (was one `setMention` + one `stem`) |
| `tools/task-graph/derive.mjs:532-553` | the covers rule scopes the id candidates to **every set the task names**: `const scoped = candidates.filter((r) => namedStems.includes(r.stem));` and resolves the edge only when exactly one named set carries the id (`scoped.length !== 1` → no edge, recorded as an ambiguous mention). The invariant *"a token never resolves to more than one block"* is preserved — it is now enforced against the union of the named sets rather than against one arbitrary mention |
| `tools/task-graph/derive.mjs:539-545` | the ambiguity note names the sets actually named: `the task names ${named}.md but ${scoped.length} blocks in that set carry the id ${token}` (one set) or `… but no named set carries the id ${token}` / `… but N blocks in the named sets carry the id ${token}` (several) |
| `tools/task-graph/derive.mjs:555,565` | the edge's evidence names the mention that actually names the **resolved** set (`resolvedMention`), not the first mention the task happened to make |
| `tools/task-graph/derive.mjs:561` | the rule label follows the named sets: `rule: namedStems.length ? 'R-SATISFIES-FILE' : 'R-SATISFIES-ID'` |
| `tools/task-graph/derive.mjs:1191` | the "requirement set that no board task names" probe matches either separator: `.some((p) => p.endsWith(`/${f}`) || p.endsWith(`\\${f}`))` |

**Why the second half was needed (it is still one requirement):** the requirement says a task "that serves a requirement names that requirement's id **and the requirement set it belongs to**, in a form that survives the host's own path style **and resolves to exactly one requirement block**". `task-8`'s own description names `.agents/requirements/graph-lab.md` first (as a quoted example in its check paragraph) and `.agents/requirements/task-graph-establishment.md` second (its own `source:` line). A reader that takes the first mention therefore resolves `task-8`'s `T3` against `graph-lab.md`, finds nothing there, and emits no edge — the block stays uncovered even though the task names the right set. Scoping against the union of the named sets fixes that and still refuses to resolve when the union is ambiguous (two named sets both carrying the id → `scoped.length === 2` → no edge, reported).

---

## 2. Probe values, before and after

Both runs used **one corpus snapshot** (requirement corpus SHA-256 prefix `5dbdd41731c4bbad`, 16 requirement files). The corpus drifted during the lane (task-11 / `corpus-writer` was writing `.agents/requirements`), so the "before" state was produced by running a **copy** of `derive.mjs` with the change reverted by four asserted string replacements — not by an earlier run against a different corpus.

### 2.1 Controlled one-task probe (identical task, only the separator differs)

| scenario | before | after |
| --- | --- | --- |
| POSIX mention `.agents/requirements/graph-task-capability.md` + id `R2` | **1** covered (`R2=[p-posix]`) | **1** covered (`R2=[p-posix]`) |
| **Windows** mention `D:\…\dsh-swarm-workflow\.agents\requirements\graph-task-capability.md` + id `R2` | **0** covered — reason: *"id exists in 5 requirement sets (dsh-policy-adaptation, fix-cold-boot-and-doc-drift, fix-policy-resync, graph-task-capability, plugin-orientation) and the task names no set to disambiguate it"* | **1** covered (`R2=[p-win]`) |
| POSIX mention of a set that does not exist (`no-such-set-xyz.md`) + `R2` | 0 covered, *"the task names no-such-set-xyz.md but 0 blocks in that set carry the id R2"* | 0 covered, same reason — **no false positive** |
| Windows mention of a set that does not exist + `R2` | 0 covered, but for the **wrong** reason (the set was not recognised at all, so the id fell back to the "names no set" ambiguity) | 0 covered, *"the task names no-such-set-xyz.md but 0 blocks in that set carry the id R2"* — right reason, still no edge |
| no set named + ambiguous id `R2` | 0 covered, *"id exists in 5 requirement sets … and the task names no set to disambiguate it"* | 0 covered, identical reason — **disambiguation unchanged** |
| a real set that does not carry the id (`graph-lab.md` + `R2`) | 0 covered, *"the task names graph-lab.md but 0 blocks in that set carry the id R2"* | 0 covered, identical reason |

Criterion 1 (same covered set for both separators) and criterion 4 (a mention of a set that does not exist still yields no edge) are met on this evidence.

### 2.2 Disambiguation

Corpus-level `ambiguousIdCount` = **7 before, 7 after**, in every scenario above (the seven ids that exist in more than one set: `R1`, `R2`, `R3` in five sets, `R4` in four, `R5`, `R6`, `R7` in three). No scenario resolves an id to more than one block: the edge is made only when `scoped.length === 1`, and every other outcome is recorded as an ambiguous mention (criterion 3).

---

## 3. The live board, before and after

Measured with the same corpus snapshot, using the board captured from the live team board (11 tasks).

**Covered ids — before (12):** `R-01, R-02, R-03, R-04` (task-3) · `R-05` (task-4) · `R-07` (task-3) · `R-09` (task-3, task-5) · `R-10` (task-3) · `T1` (task-6) · `T2` (task-7, task-11) · `T4` (task-9) · `T5` (task-10)
**Covered ids — after (16):** the same twelve **plus** `R2` (task-1) · `R3` (task-1) · `R5` (task-1) · `T3` (task-8)

**Tasks whose edge changed:** `task-1` (0 → 3 edges: `R2`, `R3`, `R5` — its description names the set with **Windows backslashes**) and `task-8` (0 → 1 edge: `T3` — its description names its set second, behind a quoted example of another set). No other task's edges changed; no edge was removed anywhere.

**Per work item:**

| work item | before | after |
| --- | --- | --- |
| `graph-lab` | 8/10 | 8/10 |
| `graph-task-capability` | *absent (0 edges)* | **3/7** (`R2`, `R3`, `R5`) |
| `task-graph-establishment` | 4/5 | **5/5** (`T1`…`T5`) |

**Ambiguous mentions on the live board — before (8) → after (4).** Removed: `task-1/R2`, `task-1/R3`, `task-1/R5` (were *"id exists in N requirement sets … and the task names no set to disambiguate it"*), and `task-8/T3` (was *"the task names graph-lab.md but 0 blocks in that set carry the id T3"*). Kept (correct): `task-5/H-03`, `task-5/H-02`, `task-5/M-13`, `task-5/M-14` — *"no requirement with this id in the corpus"*; `task-5` names no requirement set and those ids exist nowhere.

Criterion 2 is met: the live board's own descriptions now produce the covers edges they should, and every task whose edge changed is named above.

---

## 4. Verbatim output of the two commands (final state, after the rename)

```
> node test/run.mjs
  11 test suites, 843 checks executed (the policy self-check is step 12 of 12 and prints its own counters)
ALL SUITES PASSED (12 suites, 843 checks)
exit=0
```

```
> node docs/validation/graph-lab/tools/run.mjs
  checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  exit: 0 — every check passed or reproduced a registered known defect
exit=0
```

Both counts match the brief exactly (`ALL SUITES PASSED (12 suites, 843 checks)`; `checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP`). No test file, no bed file and no `docs/validation/` file was edited, re-based or touched.

```
> git status --porcelain
 M README.md
 M tools/task-graph/build.mjs
 M tools/task-graph/derive.mjs
?? .agents/
?? docs/graph-capability/
```

Identical to the pre-edit status. `README.md`, `tools/task-graph/build.mjs`, `.agents/` and `docs/graph-capability/` are other lanes' uncommitted work (task-6 / `graph-definer` owns `build.mjs` and `docs/graph-capability/`; task-11 / `corpus-writer` owns `.agents/requirements/`). `tools/task-graph/derive.mjs` is my file; `.agents/reports/task-graph-establishment-T3.md` is my one report. Criterion 7 is met.

---

## 5. Failures encountered (exact text)

None in the final state. Two mistakes were mine and were corrected before the measurements above were taken; they are recorded because they cost calls:

1. `node -e '...'` under Windows PowerShell 5.1 stripped the inner double quotes of the JS string, so node reported `SyntaxError: Unexpected token '.'` (the source it saw began `const fs=require(fs)`). Fixed by running the probe from a script file.
2. A dynamic import of an absolute Windows path failed with `Error [ERR_UNSUPPORTED_ESM_URL_SCHEME]: Only URLs with a scheme in: file, data are supported by the default ESM loader. On Windows, absolute paths must be valid file:// URLs.` Fixed with `pathToFileURL(...).href`.

No check was weakened, re-based or skipped to make anything pass.

---

## 6. Not covered (and why)

- **Other separator-sensitive sites in the same file** — report paths at `derive.mjs:578` (`/\.agents\/reports\/([A-Za-z0-9._-]+\.md)/g`) and `:593` (`/\.agents\/requirements\/([A-Za-z0-9._-]+\.md)/g`), the write-scope→report-node test at `:493` (`/^\.agents\/reports\//.test(scope)`), the `.agents/` prefix skips at `:713` and `:740` (`if (p.startsWith('.agents/')) continue;`), and the dead constant `REPORT_PATH_RE` at `:75` (defined, never used anywhere). They are different rules (report nodes, write scopes), not the covers edge T3 names, and T3's requirement is about the set-mention path; I left them alone and report them here for whoever owns those rules.
- **The rule catalogue text at `derive.mjs:36-37`** — it describes `R-SATISFIES-ID` as *"the board task text names the requirement id while a requirement set file is also named"*, but the code assigns that label when **no** set is named (`:561`). Pre-existing, unrelated to the separator defect, and the shipped catalogue is read by other lanes; I did not change its wording.
- **The live GUI / `swarm_graph` capability in a running DSH session** — the graph answers were exercised through `derive.mjs` + `ops.mjs` directly (probe) and through the shipped suite, not through a live GUI session.
- **`docs/graph-capability/`** (task-6's deliverable) — I did not read it for statements about the covers edge, so a doc there that still describes the old first-mention behaviour would not have been caught by me.
- **The requirement corpus itself** — it was moving under me (task-11 was writing `.agents/requirements/`); my before/after pair is pinned to one snapshot (`5dbdd41731c4bbad`, 16 files), so a later corpus change can shift the numbers without any change of mine.
- **The other requirements in the set (T1, T2, T4, T5)** — out of my assignment; task-9 is the next lane on this file and owns the dependency/promotion edges.

## 7. Conclusion

`task-graph-establishment/T3` is **met**: a requirement-set mention in the host's Windows path style now produces the same `covers` edge as the POSIX style (probe: `coveredByTask=0` → `1`; live board: `task-1` 0 → 3 edges, `task-8` 0 → 1 edge, no edge lost anywhere), the stem extraction handles both separators, a mention of a set that does not exist still yields no edge, an id that exists in several sets still resolves to exactly one block only when the task names its set, the corpus-level ambiguous count is unchanged at 7, and both the shipped suite (`ALL SUITES PASSED (12 suites, 843 checks)`) and the graph-lab bed (`checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP`) are green with exit 0.
