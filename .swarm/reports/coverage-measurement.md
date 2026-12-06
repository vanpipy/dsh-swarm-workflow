# Coverage measurement — the shipped code of the swarm plugin

**Date:** 2026-11-26 · **Tree:** `D:\project\dsh-plugins\dsh-swarm-workflow` @ `2d03832` ·
**Command:** `NODE_V8_COVERAGE=%TEMP%\dsh-cov node test/run.mjs` (the whole suite, exit 0,
`ALL SUITES PASSED (11 suites, 743 checks)`), then the raw V8 JSON was aggregated.

## Method

Node's own precise coverage (`NODE_V8_COVERAGE`), no new dependency:

- per process, a byte is **covered** when it lies in a range with `count > 0` and outside every
  range with `count = 0` (`union(count>0) − union(count==0)`);
- across processes, a byte is covered when **any** process covered it (the union);
- the suite runs the plugin inside sandbox copies under `%TEMP%` (`swarm-*-*/swarm-bundle.mjs`);
  those carry the same source at the same byte offsets, so their coverage is folded into
  `index.js` (matched on ≥ 5 identical function offsets, verified against the repo's own layout);
- the PowerShell guard has **no** instrument (PowerShell 5.1 ships no line coverage; Pester would
  be a new dependency), so it is reported as behaviour coverage, not line coverage.

Line coverage is reported as **byte coverage**: V8 has no line table in this output, and a line
whose only executed byte is one character of a template literal would otherwise read as covered.

## Per file (merged across every process)

| File | Lines | Bytes | Covered | Coverage | Functions | Never ran |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `index.js` (host side) | 1 796 | 78 783 | 74 154 | **94.1 %** | 108 | 6 |
| `client.js` (browser side) | 148 | 6 503 | 6 171 | **94.9 %** | 10 | 0 |
| `tools/check-policy.mjs` (guard wrapper) | 94 | 3 787 | 2 887 | **76.2 %** | 2 | 1 |
| `tools/check-policy-sync.ps1` (guard body) | 1 209 | 58 524 | — | **not instrumented** | — | — |

Shipped runtime code: 3 247 lines. Test code: ≈ 4 878 lines in 14 files, 743 checks in 10
suites (plus the policy self-check as step 11).

## What never ran in `index.js`

| Location | Bytes | What |
| --- | ---: | --- |
| `index.js:1436-1446` | 625 | the tool view's `render` callback — the card's renderer, called by the host's renderer, not by Node |
| `index.js:1659-1666` | 98 | the `ctx.effect` disposer that releases the registered skills |
| `index.js:954-958` | 124 | the branch of `registerWhenAvailable` taken when a declared service is missing |
| `index.js:644`, `index.js:694` | 53 | the agent-root and tool-schema fallbacks of the capability probe |
| `index.js:326-336` | 318 | the "the swarm bundle file could not be read" fallback |

## The largest uncovered regions — all of them the host boundary

| Location | Bytes | What is not exercised |
| --- | ---: | --- |
| `index.js:1359-1406` | ≈ 480 | `swarm_task`: `listTasks` / `getTask` / `updateTask` against the host's **agentTeams** service |
| `index.js:1450-1510` | ≈ 650 | `swarm_child`: `listChildren` / `sendMessage` / `interrupt` against the host's **subagents** service |
| `index.js:1116-1142` | ≈ 430 | the "this host has no `<service>`" branches (worktrees, agentTeams, subagents) |
| `index.js:1725-1763` | ≈ 470 | the coordinator-only prompt section and the live tool-name probe |
| `index.js:1792-1796` | 108 | the `commands` service registration of `/swarm` |
| `tools/check-policy.mjs:57-70` | 525 | the wrapper's `--canonical <path>` argument |
| `tools/check-policy.mjs:43-47` | 117 | the wrapper's refusal of an unknown argument (the fix from round 3) |

The pattern is consistent: **the uncovered code is the code that talks to the real host
services**, and the wrapper's two CLI paths. The suite's fake host does not provide
`agentTeams` / `subagents` / `commands`, so the tool bodies cannot run there — the same
boundary the campaign recorded as E-F-1 (the host loader path is unreachable from the bundle)
and E-F-2 (registration outside the declared `inject`), both accepted with a reason.

## Caveats

1. **Execution is not assertion.** 94.1 % says the code ran; it says nothing about whether the
   behaviour was verified. The campaign measured that separately: 12 injected-defect proofs, each
   failing with its own check named, plus the four proofs the Lead ran after the fix round.
2. `client.js` is measured **under Node with stubbed host surfaces** (module loader, `React`,
   `ctx.slots`), so 94.9 % covers the registration and factory logic. The DOM the host's
   renderer produces is outside every instrument — it is browser work.
3. `tools/check-policy-sync.ps1` (1 209 lines, the largest single shipped file) has **no line
   coverage**. It is covered black-box: 37 comparisons in `Check`, 27 in `Self`, and the
   nine-state taxonomy from round 4 (canonical absent, canonical moved, working tree dirty,
   bundle file unreadable, unknown argument, exit codes 0/1/2).
4. The uncovered branches inside the test files themselves are the failure printers
   ("FAILED n of m checks", "ARM SKIPPED", the unused-arm notice): the paths that only run when
   something is already broken. The campaign exercised them in throwaway copies, not in the suite.

## The cheapest additions (each is a check that can fail)

1. `tools/check-policy.mjs` with `--canonical <path>` → must name the canonical it used.
2. `tools/check-policy.mjs` with an unknown argument → exit 2, usage on stderr, guard not started.
3. `index.js`'s unreadable-bundle-file fallback → the prompt carries the notice instead of the file.
4. A fake host arm that provides `agentTeams` + `subagents` → reaches `swarm_task` /
   `swarm_child` bodies (≈ 1.1 KB) and the three "no such service" branches.

All four are local, need no network and no new dependency.
