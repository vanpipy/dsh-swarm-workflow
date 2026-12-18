# Review report — graph-changes-audit R1 and R4

Lane: reviewer `graph-consistency-review` (read-only), 2026-12-07, HEAD 7109ff5. Persisted by the coordinator from the lane's final report; the lane wrote no files.

**Scope:** R1 (`.agents/requirements/graph-changes-audit.md:6-8`) and R4 (`graph-changes-audit.md:18-20`) only, at HEAD `7109ff5` in `D:\project\dsh-swarm-workflow`. Read-only lane: no file written, no git mutation, no install. R2/R3/R5 not in scope.

**Commands run:**
- `node test/run.mjs` (full re-run, lane's own process) → `10 test suites, 705 checks executed`, `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED ... - SUITES PASSED (10 suites, 705 checks)`. Per-suite: render-prompt 88, method 172, swarm-tools 107, swarm-graph 65, gating 71, verbatim 61, skill-stamp 104, encoding 5, capability-probe 22, client-registration 10 (sum = 705). Matches the coordinator baseline exactly.
- `git log -1 --format=%B 7109ff5` → message line 45: `Verification: node test/run.mjs -> ALL SUITES PASSED (10 suites, 744 checks)`.
- `git show --stat` for `816cec6`, `7822207`, `8331623`; `git show 8331623 -- GRAPH-CAPABILITY.md client.js`.
- Greps and targeted reads as cited below. `tools/check-policy.mjs --self` **not run: the file was deleted in 816cec6** (confirmed by its `--stat` and `ls tools/` → only `task-graph/`).

## R1 — the 744 vs 705 gap: **met** (fully accounted for)

**The one environment-conditional block:** `test/gating.test.mjs:623-643`. `loadHostCordis()` (:623) returns null when no installed host is found; `if (host !== null)` (:625) runs `scenarios()` a second time against the real host runtime (:629-633); the local-model arm (:639-643) always runs. Detection logic: `test/lib/host-cordis.mjs:31-43` (`DSH_INSTALL_ROOT`, `DSH_HOME`, hardcoded roots `D:/software/dsh`, `C:/Program Files/DeepSeek Harness`, `C:/Program Files/dsh`), `:49-56` (`DSH_APP_ASAR`), `:62-65` (`DSH_CORDIS_MODULE`), `:113-134` (returns null when none exists).

**Check count of one `scenarios()` arm = 39**, counted by hand from `test/gating.test.mjs:117-479`:
A :130 (1) · B :143,148 (2) · C :159 (1) · D :172 (1) · G :187,190 (2) · H :209,212 (2) · I :226 (1) · J :261-264 (4) · K :308-313 (6) · L :360-364 (5) · M :407-411 (5) · N :449-452 (4) · E/F3 :468,471,473,476,477 (5).

**Second derivation (independent of the hand count):** static checks outside `scenarios()` = F4 :489-492 (4) + F4b :503-506 (4) + F4b-unclosed :516-517 (2) + V1 :529-532 (3) + V2 :551-553 (3) + V3 :561-600 (12) + V4 :608-615 (4) = **32**. Observed gating total on this machine = **71** = 32 + 39 (one arm). With the host arm: 32 + 39 + 39 = 110, and 705 − 71 + 110 = **744**. Both methods agree.

**Arithmetic: 705 + 39 = 744, exactly one skipped host-runtime arm.** Consistency of the recorded claim: `test/run.mjs:82-86` prints `ALL SUITES PASSED` only when `skippedArms` is empty, so the 7109ff5 message line is only producible by a run where the host arm executed — internally consistent with a machine that has an installed host.

**No other conditional checks:** grep of `test/` for `process.platform|win32|darwin|SKIP|process.env|existsSync|platform` found no other conditional execution arm. The `existsSync` calls in method/render-prompt/skill-stamp/verbatim tests are assertions on shipped files (deterministic at a given HEAD), not skipped arms; `swarm-graph.test.mjs:141` builds its own fixture corpus and `encoding.test.mjs:32` skips `.agents`, so no suite's count drifts with the live corpus.

**Boundary:** the host arm's *pass* at 744 is not reproducible on this machine (no host runtime found; installing one is outside the lane's authorization). The gap is fully explained; the host-arm portion of the original claim remains unverified here.

## R4 — dangling references after the two removals: **met**

Grep for `runtime-note|docs/` over the whole repo excluding `.agents/` (out of scope per the requirement), plus `check-policy|host-note|host-surface` and `(index|client)\.js:[0-9]` for anchor citations.

**Hit table (every hit outside `.agents/`):**

| file:line | hit | classification |
|---|---|---|
| `test/gating.test.mjs:532` | `runtime-note` in V1 check | **Acceptable — live regression guard**: asserts `index.js` does *not* mention runtime-note. Not a dangling reference. |
| `test/method-report.md:29,78,422-424,489,531,563,705,1132-1134,1200` | `runtime-note` | **Historical record** of a past test round. Acceptable, but see Non-blocking finding 1. |
| `test/method-report.md:417-421,539,1127-1131` | `host-note` | Same historical report; acceptable. |
| `docs/` pattern | **zero hits** in any shipped file | — |

**Surfaces named in R4 that do not exist at HEAD:** `hooks/`, `scripts/`, `policy/`, `templates/`, `host-note.md` (root `ls`: only GRAPH-CAPABILITY.md, README.md, client.js, cordis.patch.yml, icon.svg, index.js, locale/, package.json, prompt-overlay.md, skills/, swarm-prompt.md, test/, tools/). The requirement's surface list was stale relative to HEAD; the lane grepped the surfaces that exist. Not a defect of the change. (Coordinator note: those surfaces belong to the installed plugin copy, not this source repo.)

**Other dangling-reference vectors checked:** `package.json:17-19` — only script is `test`; no reference to `tools/check-policy.mjs` or `tools/check-policy-sync.ps1` (deleted in 816cec6) or `test/host-surface.test.mjs` (deleted in 7822207). `test/run.mjs:27-38` suite list matches existing files. `index.js`, `client.js`, `skills/`, `prompt-overlay.md`, `swarm-prompt.md`, `README.md`, `GRAPH-CAPABILITY.md`: zero `runtime-note`/`docs/` hits.

**Anchor re-measurement coverage (8331623):** changed `GRAPH-CAPABILITY.md` (8 index.js citations + corpus numbers) and `client.js:10` (`index.js:1417` → `1340`). Every re-measured anchor resolves at HEAD:
- `index.js:1526` = `name: 'swarm_graph'` ✓ · `:1527-1528` = description naming the five ops ✓ · `:1184-1192` = memoised `loadTaskGraph` ✓ · `:1603` = `await loadTaskGraph()` call site ✓ · `:1618-1622` = board relay (`boardAuthority`/`listTasks`) ✓ · `:1340` = `name: 'swarm_task'` ✓ · `README.md:92-98` covers the five-op table (rows at 92-96) ✓.
- Anchors 8331623 did *not* touch also still hold: `test/method.test.mjs:766,794` cite `index.js:50-51` (three thin pass-throughs + graph prose — present) and `index.js:887` (`SWARM_TOOL_NAMES` export — present).

**No shipped file cites a `docs/` anchor or a `runtime-note.md` section.** Verdict: met.

## Findings

1. **Non-blocking** — `test/method-report.md` ships (`package.json:16` `files` includes `test/`) and describes deleted `runtime-note.md` behaviour in present tense (e.g. :78, :489, :1200 "a change to runtime-note.md alone re-registers the skills"). It is a dated historical round report, so acceptable under R4, but it lives outside `.agents/` where historical records belong; a reader could take it as current behaviour. Smallest fix: move it to `.agents/reports/` or add a superseded-header. No runtime impact.
2. **Non-blocking (requirement-file defect, reported not resolved)** — `graph-changes-audit.md:20` cited commit "831623"; the actual anchor re-measure commit is `8331623`. Typo in the source line only. (Coordinator: fixed in the requirement file after this report.)
3. **Out of scope** — R2, R3, R5; `.agents/` internal references (the 42 requirement blocks citing deleted files, per L2 in the 7109ff5 message, are `.agents`-internal and excluded by R4's own terms).

No Blocking or Material findings.

## What the lane did not cover

- The host-runtime arm's actual pass (no installed host on this machine). The 744 figure is arithmetic-consistent, not re-executed.
- Host-package anchors in `client.js` comments (`dsh-client-ui-*/lib/client.js:...`) — external files not in this repo.
- `GRAPH-CAPABILITY.md` anchors into `tools/task-graph/{derive,ops,cli,build}.mjs` and `.agents/designs/` — not re-measured by 8331623 and not spot-checked.
- Individual PASS lines of the re-run suite (filtered to summary lines; all 10 suites exited 0 per the runner's own verdict).

## Disposition

**Approve with non-blocking concerns** for R1 and R4 only. R1: **met** — 744 − 705 = 39 = exactly the skipped host-runtime arm (`gating.test.mjs:625-638`), confirmed by two independent derivations and the lane's own full-suite re-run. R4: **met** — no live dangling reference in any shipped surface; all re-measured anchors resolve.