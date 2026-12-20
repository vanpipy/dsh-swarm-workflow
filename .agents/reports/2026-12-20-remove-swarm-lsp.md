# The plugin's own language-server tool, removed: the host's `lsp` tool owns the model-facing surface

Date: 2026-12-20  
Baseline: `88ebd57` (clean before this round)  
Owner: `dsh-swarm-workflow`

## Delivered

- The plugin ships no model-facing language-server tool of its own any more. The
  `swarm_lsp` tool definition, its entry in `SWARM_TOOL_SERVICES`, its name in
  `SWARM_TOOL_NAMES` and the `lspAnswer` helper that served it are gone from
  `index.js`. The six tools that remain are `swarm_worktree`, `swarm_task`,
  `swarm_graph`, `swarm_child`, `swarm_review` and `swarm_skills`, in that order.
- The compiler provider stays exactly where it was: it is registered on the host's
  `lsp` seam under the same id (`swarm-compiler`), with the same extension map and
  the same four operations, so the host's own `lsp` tool keeps answering from it.
  Only the comment above the registration changed, to say that the provider serves
  the host's tool.
- The style measurement is untouched: `tools/code-style/semantic.mjs` still asks the
  compiler in-process through `tools/lsp/index.mjs`.
- The lane read accounting now counts the host's `lsp` tool instead of the removed
  one, and the lane suite proves it: a lane that navigates with the host's tool has
  read the file it named.
- The README states once that the host's `lsp` tool is the model-facing navigation
  surface and that the plugin contributes the provider it registers on the host
  seam. The primitives table no longer lists a language-server row.
- The regression check that the tool cannot come back lives in the normal suite: the
  tool definitions, the built tools and the shipped sources are all read, so a tool
  that is defined and gated away, or a name that sits in a file that never reaches
  the registry, is caught.

## Decisions and evidence

- **The host's tool is the surface; the plugin keeps the answerer.** The host ships
  `@deepseek-ai/dsh-tool-lsp` and its tool calls the seam with
  `ctx.lsp.query({operation, filePath, position, workspaceRoot})`. The plugin's own
  tool called the same seam with the same request shape, so two model-facing tools
  answered one question. Across more than 4 300 plugin-tool calls in 23 sessions the
  plugin's own tool was called zero times, and it appears in no shipped prompt file.
- **The provider stays, and the tool goes.** The plugin's provider is the only
  provider registered on this host, so it is what the host's tool answers from.
  Dropping the provider with the tool would have left the host's tool answering
  `LSP_UNAVAILABLE` for every file, and would have broken the style measurement,
  which asks the compiler in-process.
- **The shared workspace-root error names the condition.** `resolveWorkspaceRoot`
  serves `swarm_review` as well as the removed tool, so the helper stays and only
  its wording changed: the error names the missing workspace root, not a tool that
  no longer exists. The doc comment above it now says it is the workspace a
  workspace-scoped tool call runs in.
- **The provider-refusal report stays as it is.** `reportRefusedProvider` and its
  `console.warn` describe a provider the host refused to register, not a tool; the
  provider is still there, so the wording is still true.
- **The cosmetic names stayed.** The fixture names `swarm-lsp-java-`,
  `swarm-lsp-bom-` and the `swarm-lsp-no-such-*` compiler commands are temporary
  directories and "no such compiler" fixtures, not the removed feature. Renaming
  them would have bought nothing and touched the fixtures of four suites.
- **The suite needs a writable TEMP, and the ambient one is the right one.** With
  `$env:TEMP` pointed at a `D:\project\.swarm-work` scratch dir, three suites
  (`specialization`, `workflow-skills`, `eval-runner`) fail with
  `sandbox-local: windows-acl workspace grant failed: Win32Error:
  SetNamedSecurityInfoW failed (Win32 5)`, because the host's sandbox cannot grant
  write on that path. With `$env:TEMP` unset, Node falls back to `C:\WINDOWS\temp`
  and four more suites fail (`EPERM` on `rmSync`, and a Java fixture that cannot
  compile there). The ambient TEMP — `C:\Users\leroy\AppData\Local\Temp` — is the
  one that works, and the run reported below used it unchanged.

## Verification

| Requirement | Evidence | Result |
| --- | --- | --- |
| R1 | `SWARM_TOOL_NAMES` carries the six names and no language-server tool (`index.js:1233`); `buildSwarmToolDefinitions` defines none (the six definitions are at `index.js:1835, 1891, 2077, 2246, 2343, 2585`); the regression check reads the definitions, the built tools and the shipped sources and passes (`test/swarm-tools.test.mjs:660`) | Passed |
| R2 | `test/swarm-tools.test.mjs:124` compares the built names with `SWARM_TOOL_NAMES`; `test/review-queue.test.mjs` keeps the same equality for its own host context; the six names are in the declared order | Passed |
| R3 | `lspAnswer` and its helpers are gone (no reference left in the tree); `resolveWorkspaceRoot` (`index.js:2747`) now names the condition in its error and in its doc comment; the `swarm_review` path that shares the helper is still exercised | Passed |
| R4 | The provider registration is unchanged (`index.js:3026`, `index.js:3037`): the same id, the same extension map and the same four operations; `lsp-provider.test.mjs` (84 checks), `lsp-python` (37), `lsp-java` (16), `lsp-go` (9) and `lsp-typescript` (22) all pass | Passed |
| R5 | `tools/code-style/semantic.mjs` is not in the diff and still asks the compiler through `tools/lsp/index.mjs`; the seam suite (`lsp-seam.test.mjs`, 24 checks) proves the in-process path answers `documentSymbols` | Passed |
| R6 | `tools/lane/activity.mjs:59` reads `new Set(['read', 'read_image', 'lsp'])`; the two new lane checks prove an `lsp` call counts as a read and that the path it named is the path that was read (`test/lane-activity.test.mjs`, 32 checks) | Passed |
| R7 | The README states the host's `lsp` tool is the model-facing surface and the plugin contributes the provider (`README.md`, the paragraph after the primitives table); the primitives table no longer has a language-server row; the prompt-dedup suite passes (12 checks); `git grep` finds no shipped file that claims the plugin ships a language-server tool | Passed |
| R8 | The check lives in the normal suite; the control run is green and the injected run is red (exit codes below) | Passed |
| R9 | `node test/run.mjs`: **35 suites, 2068 checks, ALL SUITES PASSED**, exit 0. The base at `88ebd57` ran 35 suites and 2085 checks, also exit 0. The counts moved in three suites only: `swarm-tools` 130 → 126, `lsp-provider` 99 → 84, `lane-activity` 30 → 32 | Passed |
| R10 | The baseline records the moved spans with the old number, the new number and the reason (below); the module-coverage gate passes (13 checks) | Passed |
| R11 | `git diff --stat 88ebd57 -- prompt-overlay.md swarm-prompt.md worker-prompt.md skills/` is empty: the three prompt files and the skill files are byte-identical to the base | Passed |

The health baseline, `test/fixtures/health-baseline.json`:

| Span | Old | New | Reason |
| --- | --- | --- | --- |
| `index.js` line span | 3386 lines | 3168 lines | the tool definition and the helper that served it are gone |
| `buildSwarmToolDefinitions` span | 1341 lines (from 1585) | 1161 lines (from 1586) | the removed tool was inside the definition builder |
| shipped JavaScript | 17 187 lines | 16 969 lines | the deleted definition and helper are the only shipped lines that went |
| shipped modules | 26 | 26 | nothing was added or removed |

The row carries `updatedBy` ("developer — the removal of the plugin's own LSP
tool"), `updatedAt` ("2026-12-20") and the old numbers in `previous`. The base
file's own top-level total (16 884 lines) was already stale by 303 lines at
`88ebd57` — the "skill lifecycle parity fixes" round moved module spans without
re-recording the total. This round records the measured base (17 187) and the
measured new (16 969).

The regression check, proven red:

| Run | Command | Result |
| --- | --- | --- |
| control | `node test/swarm-tools.test.mjs` in an export of the candidate commit (`git archive HEAD`) | `SUITE CHECKS: 126 / ALL CHECKS PASSED (126)`, exit 0 |
| injected fault | `node test/swarm-tools.test.mjs` in the same export after the fault was injected | `FAILED 9 of 131 checks`, exit 1, including `FAIL the plugin ships no LSP tool of its own: none defined, none built, and no shipped file names one` and `FAIL the plugin builds no LSP tool of its own, on a host that has the seam or not` |

The fault was injected into the export at
`D:\project\.swarm-work\dev\lsp-remove\faulty-c8f23a2` by
`D:\project\.swarm-work\dev\lsp-remove\inject-fault-c8f23a2.mjs`: the tool name
was added to `SWARM_TOOL_NAMES`, to `SWARM_TOOL_SERVICES` and a definition object
was put back into `buildSwarmToolDefinitions`. The repo itself was never touched
by the fault, and the export was made from the candidate commit, so the control
run and the fault run are the same revision with and without the injected tool.

## Limits and unresolved items

- **The ledger row is the Coordinator's.** `.agents/ledger.md` is outside this
  lane's write scope, so the row is not written. Ready to paste:
  `| the removal of the plugin's own LSP tool (the host's lsp tool owns the
  model-facing surface, and the plugin keeps only the compiler provider) | 2026-12-20
  | developer (the tool definition, the service entry, the name, the helper, the
  shared workspace-root wording, the provider comment, the lane read accounting,
  the README, the inverted seam check, the provider suite, the regression check
  and the baseline) | index.js (the six tools remain; the provider registration is
  untouched), tools/lane/activity.mjs (the host's lsp tool counts as a read),
  README.md, test/swarm-tools.test.mjs (126 checks), test/lsp-provider.test.mjs (84
  checks), test/lsp-seam.test.mjs (24 checks), test/lane-activity.test.mjs (32
  checks), test/review-queue.test.mjs, test/fixtures/health-baseline.json | passed
  | node test/run.mjs: 35 suites, 2068 checks, ALL SUITES PASSED, exit 0; the
  regression check goes red on an injected tool (exit 1) |`
- **The literal tool name still stands in the records of earlier rounds.** It
  survives in twelve `.agents` files that describe rounds in which the tool
  existed, and in `.agents/ledger.md`. Those records were left as they are: they
  are the truthful history of what earlier rounds did, and rewriting them would
  falsify it. The live files — `index.js`, `README.md`, `tools/**`, the three
  prompt files, `skills/**`, the test fixtures and the pinned-literal probe — are
  free of it, except for the regression check that proves the tool is absent and
  this round's own records.
- **The pinned-literal probe cannot run in this tree.** `.agents/pinned-literals.mjs`
  reads `skills/swarm-engineering/swarm-engineering.md`, a path the tree no longer
  has (the skills are now `skills/roles/*.md` and `skills/workflow/*.md`), so the
  probe raises before it measures. That is a pre-existing defect and the probe is
  outside this lane's write scope. The probe's own rules were applied by hand to
  keep `.agents/pinned-literals.txt` consistent with the tree: 241 rows at the
  base, 239 now (the three rows that named the removed tool went, one row for the
  regression check came in), while the file's header still claims 253 rows — it
  was already stale before this round.
- **Not checked: the host's live behaviour.** The host was not run with the plugin
  installed, so "the host's `lsp` tool answers from the plugin's provider" is
  established from the code and the host's own package sources, not from a live
  session.
- **Not checked: the prompt the host renders.** The plugin's prompt files were not
  changed, so the rendered prompt was not re-inspected against the host.

## Files for review

Changed: `index.js`, `README.md`, `tools/lane/activity.mjs`,
`test/swarm-tools.test.mjs`, `test/lsp-provider.test.mjs`, `test/lsp-seam.test.mjs`,
`test/lane-activity.test.mjs`, `test/review-queue.test.mjs`,
`test/fixtures/health-baseline.json`, `.agents/pinned-literals.txt`.  
Added: `.agents/requirements/lsp-tool-ownership.md`,
`.agents/decisions/2026-12-20-the-host-tool-owns-the-language-server-surface.md`,
this report.
