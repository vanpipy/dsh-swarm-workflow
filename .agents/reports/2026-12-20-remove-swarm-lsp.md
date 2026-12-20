# The plugin's own language-server tool, removed: the host's `lsp` tool owns the model-facing surface

Date: 2026-12-20  
Baseline: `88ebd57` (clean before the removal round)  
Fix round: the Reviewer's findings on `f1e104e`, closed here; baseline `f1e104e` (clean)  
Owner: `dsh-swarm-workflow`

## Delivered

The removal round (`88ebd57` → `f1e104e`):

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

The fix round (`f1e104e` → this commit), the Reviewer's findings:

- **The manifest states the truth (F1).** `package.json`'s description no longer
  lists an LSP primitive. It names the primitives the plugin ships — worktree,
  graph, review — and says that the host's own code-navigation tool answers from the
  compiler provider this plugin registers on its seam. Nothing else in
  `package.json` changed.
- **The regression check follows the seam, not the name (F2).** Six checks guard the
  removal now, and three of them are name-independent: no tool of this plugin
  declares the seam as its service, the seam is reached exactly once in the shipped
  code (by the provider registration), and the value the seam hands out is used for
  that registration and nothing else. A tool that comes back under another name and
  reaches for the seam is caught as surely as the tool named `swarm_lsp`. The check
  names what it reads: the shipped set, which is the manifest's `files` list
  expanded, with the `test/` subtree left out.
- **The pinned-literal corpus is the probe's own output again (F3).**
  `.agents/pinned-literals.mjs` names the prompt files that exist today, skips a
  file that is absent instead of raising, and writes the corpus under `--write` in
  the same shape and the same UTF-16LE encoding. `.agents/pinned-literals.txt` is
  regenerated, not hand-edited.
- **The workspace-root refusal names the argument its only caller declares (F4).**
  `resolveWorkspaceRoot` takes the name of that argument as a parameter, so the
  refusal names `root` — the review tool's own schema argument — instead of
  `workspace_root`, which the review tool cannot pass. The helper's contract and
  the review tool's answer are unchanged.
- **The lane fixture speaks the host's spelling (F5).** The new fixture names the
  path `file_path`, the way the host's own `lsp` tool names it, and the camelCase
  spelling stays as the labelled fallback it is.
- **The health baseline is re-recorded (R10).** `index.js` moved from 3168 to 3171
  lines and `buildSwarmToolDefinitions` from a 1161-line span to a 1164-line span;
  the old row is kept in `previous`.

## Decisions and evidence

The removal round:

- **The host's tool is the surface; the plugin keeps the answerer.** The host ships
  `@deepseek-ai/dsh-tool-lsp` and its tool calls the seam with
  `ctx.lsp.query({operation, filePath, position, workspaceRoot})`. The plugin's own
  tool called the same seam with the same request shape, so two model-facing tools
  answered one question. Across more than 4 300 plugin-tool calls in 23 sessions the
  plugin's own tool was called zero times, and it appears in no shipped prompt file.
  That measurement is the Coordinator's own statistics of the plugin-tool calls per
  session; it lives outside this repository, at
  `D:\project\.swarm-work\lead\stats\usage.json`, and nothing in this tree
  reproduces it or depends on it.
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

The fix round:

- **The manifest says what is true, and only that.** The old description ended
  "…and host-backed worktree, graph, review, and LSP primitives", which the README
  contradicted two hundred lines further down. The new description names the three
  primitives the plugin ships and says that the host's own code-navigation tool
  answers from the compiler provider this plugin registers on its seam. It does not
  mention a language-server primitive, because the plugin has none to advertise.
- **The check follows the seam.** The thing the round removed is a tool that answers
  language questions by reaching for the host's `lsp` seam. A name is a weaker
  signal than the seam, so the check reads the seam: the shipped sources are scanned
  for the seam lookups (`optionalService(ctx, 'lsp')`, `ctx.lsp`, `ctx['lsp']`), and
  the seam must be reached exactly once — by the provider registration — with the
  value it hands out used for that registration and nothing else. The compiler
  provider module is imported by the registration and by the style measurement, and
  by nothing else, so a definition that answers from the provider module itself is
  caught as well. The scope is the shipped set, which the test derives from the
  manifest's own `files` list, so a file that joins the shipped set is scanned the
  day it joins it.
- **The check says what it reads.** The old check was named "no shipped file names
  one" while it scanned every repository file except `.git`, `node_modules`,
  `.agents` and `test` — including files the plugin does not ship. The new checks
  are named after what they assert, and they read the shipped set.
- **The shipped-text check is a sentence rule, not a keyword ban.** The manifest
  description, the README and the shipped text files are read sentence by sentence.
  A sentence is a claim when it mentions the language server, claims a tool, a
  primitive or a navigation surface for this plugin, and does not say that the host
  owns the surface. The README's own paragraph mentions the language server and
  passes, because it says the host ships the tool; the old manifest text fails,
  because it lists the plugin's own primitives and never disclaims them.
- **The helper takes the name of the argument.** `resolveWorkspaceRoot` has exactly
  one caller in the tree — the review tool's definition, at `index.js:2538` — and
  that caller's schema declares `root`, not `workspace_root`. The helper therefore
  takes the argument's name as a parameter and its refusal names it. The helper's
  contract is otherwise untouched: the named root is still read before the session's
  working directory is ensured, the named root still wins, and the session's own
  working directory is still the fallback.
- **The lane fixture names the path the way the host names it.** The host's `lsp`
  tool sends `file_path` (`@deepseek-ai/dsh-tool-lsp/src/index.ts:120`). The
  fixture now uses that spelling, and the camelCase row stays as the labelled
  fallback it is, so both spellings of the lookup stay covered.

## Verification

| Requirement | Evidence | Result |
| --- | --- | --- |
| R1 | `SWARM_TOOL_NAMES` carries the six names and no language-server tool (`index.js:1233`); `buildSwarmToolDefinitions` defines none (the six definitions are at `index.js:1835, 1891, 2077, 2246, 2343, 2585`); the seam checks read the shipped code and find the seam reached once, by the provider registration, with the seam value used only to register the provider on it, and the provider module imported by the registration and the style measurement and by nothing else (`test/swarm-tools.test.mjs:737`, `:759`, `:782`) | Passed |
| R2 | `test/swarm-tools.test.mjs:124` compares the built names with `SWARM_TOOL_NAMES`; `test/review-queue.test.mjs` keeps the same equality for its own host context; the six names are in the declared order | Passed |
| R3 | `lspAnswer` and its helpers are gone (no reference left in the tree); `resolveWorkspaceRoot` (`index.js:2750`) names the argument its only caller declares (`root`) in its refusal and in its doc comment; the suite proves the review tool's answer is the same on the base revision's helper as on this one (`test/swarm-tools.test.mjs:849`, `:852`, `:863`, `:867`) | Passed |
| R4 | The provider registration is unchanged (`index.js:3031`): the same id, the same extension map and the same four operations; `lsp-provider.test.mjs` (84 checks), `lsp-python` (37), `lsp-java` (16), `lsp-go` (9) and `lsp-typescript` (22) all pass | Passed |
| R5 | `tools/code-style/semantic.mjs` is not in the diff and still asks the compiler through `tools/lsp/index.mjs`; the seam suite (`lsp-seam.test.mjs`, 24 checks) proves the in-process path answers `documentSymbols` | Passed |
| R6 | `tools/lane/activity.mjs:59` reads `new Set(['read', 'read_image', 'lsp'])`; the lane suite counts an `lsp` call as a read and proves the path it named is the path that was read, with the fixture naming the path the way the host's own tool names it (`file_path`) (`test/lane-activity.test.mjs`, 34 checks) | Passed |
| R7 | The README states the host's `lsp` tool is the model-facing surface and the plugin contributes the provider (`README.md`, the paragraph after the primitives table); the primitives table no longer has a language-server row; the manifest's description no longer advertises an LSP primitive (`package.json`, the `description`); the shipped-text check reads the manifest description, the README and the shipped text and finds no claim that the plugin ships a language-server tool (`test/swarm-tools.test.mjs:829`); the prompt-dedup suite passes (12 checks) | Passed |
| R8 | The checks live in the normal suite; every fault injection below turns the suite red with the failing check named, and the control copy is green (exit codes below) | Passed |
| R9 | `node test/run.mjs`: **35 suites, 2080 checks, ALL SUITES PASSED**, exit 0, no arm skipped. The base of this fix round (`f1e104e`) ran 35 suites and 2068 checks. The counts moved in two suites only: `swarm-tools` 126 → 136, `lane-activity` 32 → 34 | Passed |
| R10 | The baseline records the moved spans with the old number, the new number and the reason (below); the module-coverage gate passes (13 checks) | Passed |
| R11 | `git diff --stat f1e104e -- prompt-overlay.md swarm-prompt.md worker-prompt.md skills/` is empty: the three prompt files and the skill files are byte-identical to the base | Passed |

The health baseline, `test/fixtures/health-baseline.json`:

| Span | Old | New | Reason |
| --- | --- | --- | --- |
| `index.js` line span | 3168 lines | 3171 lines | the helper's doc comment and its new parameter |
| `buildSwarmToolDefinitions` span | 1161 lines (from 1586) | 1164 lines (from 1586) | the same doc comment sits between the builder and the next top-level declaration |
| shipped JavaScript | 16 969 lines | 16 972 lines | the three doc-comment lines are the only shipped lines that were added |
| shipped modules | 26 | 26 | nothing was added or removed |

The row carries `updatedBy` ("developer — the Reviewer's fix round for the removal of
the plugin's own LSP tool"), `updatedAt` ("2026-12-20") and the old numbers in
`previous`; the round note records the measurement as external
(`D:\project\.swarm-work\lead\stats\usage.json`).

The regression check, proven red. Every fault was injected into a copy of the tree
outside the repository, by
`D:\project\.swarm-work\dev\lsp-remove\red-proofs.mjs`, which copies the repository
(except `.git` and `node_modules`), injects one fault, runs the suite in the copy
and prints the failing checks. The script asserts its own expectations — a case
counts as proved only when the suite in the copy went red **and** the check it
names is among the failures — and it exits non-zero when any case failed to
prove itself, so the run below ended at exit 0 with
`proofs with an incomplete expectation: 0`. The copies are
`D:\project\.swarm-work\dev\lsp-remove\{a-original-definition,
b-name-in-swarm-tool-names, c-service-entry, d-renamed-definition-on-the-seam,
e-manifest-text, f-file-path-dropped-from-pathof}`; the log is
`D:\project\.swarm-work\dev\lsp-remove\red-proofs-final.out.txt`.

| Fault | Command | Failing check(s) | Exit |
| --- | --- | --- | --- |
| control | `node test/swarm-tools.test.mjs` in the tree | none — `SUITE CHECKS: 136 / ALL CHECKS PASSED (136)` | 0 |
| (a) the original definition restored | `node test/swarm-tools.test.mjs` in `a-original-definition` | `no tool of this plugin is named like a language server: none defined, none built, none declared`; `the language-server seam is reached once in the shipped code, by the provider registration`; `the seam value is used only to register the compiler provider on it`; `no shipped file carries the removed tool name (`swarm_lsp` or `swarm-lsp`)` (12 of 141 failed) | 1 |
| (b) the name re-added to `SWARM_TOOL_NAMES` | `node test/swarm-tools.test.mjs` in `b-name-in-swarm-tool-names` | `no tool of this plugin is named like a language server: none defined, none built, none declared`; `the tool names are the declared ones`; `no shipped file carries the removed tool name (…)` (3 of 136 failed) | 1 |
| (c) the service entry re-added | `node test/swarm-tools.test.mjs` in `c-service-entry` | `no tool of this plugin declares the language-server seam as the service behind it`; `no shipped file carries the removed tool name (…)` (2 of 136 failed) | 1 |
| (d) a renamed definition (`swarm_nav`) that consults the seam | `node test/swarm-tools.test.mjs` in `d-renamed-definition-on-the-seam` | `the language-server seam is reached once in the shipped code, by the provider registration`; `the seam value is used only to register the compiler provider on it` (11 of 141 failed) | 1 |
| (e) the manifest text that advertises an LSP primitive | `node test/swarm-tools.test.mjs` in `e-manifest-text` | `no shipped text claims that this plugin ships a language-server tool` (1 of 136 failed) | 1 |
| (f) `file_path` dropped from `pathOf` | `node test/lane-activity.test.mjs` in `f-file-path-dropped-from-pathof` | `the path the lsp tool named is the path that was read` (3 of 34 failed) | 1 |
| control | `node test/lane-activity.test.mjs` in the tree | none — `SUITE CHECKS: 34 / ALL CHECKS PASSED` | 0 |

The repository itself was never touched by a fault, and every copy is the same
revision with and without the injected fault.

The workspace-root change was proved against the base revision the other way round:
`D:\project\.swarm-work\dev\lsp-remove\base-index-proof.mjs` puts the base's
`index.js` (`git show f1e104e:index.js`) into a copy of the tree and runs this
round's test file against it. The copy goes red with exactly two failures — `the
workspace-root refusal names the argument the review tool declares` and `the review
tool passes the argument its own schema declares` — while the two behaviour checks,
`the review tool reads the workspace the caller named` and `the review tool reads
the session workspace when the caller names no root`, pass on the base as well (the
log, `D:\project\.swarm-work\dev\lsp-remove\base-index-proof-final.out.txt`, lists
only the two argument-naming failures). The tool's answer did not change; only the
wording of a refusal no caller can see did.

The pinned-literal corpus, before and after. The corpus the round inherited was
hand-edited; the corpus now is the probe's own output.

| | Header | Data rows | Lines |
| --- | --- | --- | --- |
| before (the inherited corpus, a copy at `D:\project\.swarm-work\dev\lsp-remove\pinned-literals.before.txt`) | `pinned literals found in the suites: 251 (59 present in the shipped prompt, 186 not found)` | 245 (59 present, 186 not found) | 260 |
| after (`node .agents/pinned-literals.mjs --write`) | `pinned literals found in the suites: 237 (33 present in the shipped prompt, 204 not found)` | 237 (33 present, 204 not found) | 251 |

The header number is now the row count, so the header matches the file's own
contents; the encoding stays UTF-16LE with CRLF endings, so a diff of the corpus
stays one line per row.

## Limits and unresolved items

- **The seam check is a source scan, and it says so.** It reads the shipped sources
  as text. It cannot see a seam that is reached through a computed name
  (`optionalService(ctx, 'lsp' + '')`) or handed to a helper as a parameter. Those
  are the ways to hide a seam from it, and they are not the ways a legitimate
  change takes. A runtime trace of the host's seam would be stronger, and the
  plugin has no seam of its own to trace.
- **The shipped-text check is a sentence rule with a deliberate escape.** A
  sentence that mentions the language server and claims a capability is a claim
  unless it also says that the host owns the surface. The README's own paragraph
  relies on that escape, so the rule cannot be a keyword ban. A claim worded to
  name the host and still claim the tool would pass it.
- **The corpus the round inherited was measured against an older tree, so the
  corpus changed far more than this round's own rows.** The old corpus names three
  suites that no longer exist (`method.test.mjs`, `skill-stamp.test.mjs`,
  `verbatim.test.mjs`), never named five that exist now (`agents-directory`,
  `eval-runner`, `prompt-dedup`, `reviewer-tools`, `skills`), and carried ten rows
  whose state had changed. That is why the corpus moves from 245 data rows to 237
  and from 59 present to 33 present. The rows this round added are
  `swarm-tools.test.mjs  ${rootArgument}` and `swarm-tools.test.mjs  workspace_root`;
  the row that named the removed tool is gone with the tool.
- **The literal tool name still stands in the records of earlier rounds.** It
  survives in **sixteen** `.agents` files that describe rounds in which the tool
  existed, `.agents/ledger.md` among them. Those records were left as they are:
  they are the truthful history of what earlier rounds did, and rewriting them
  would falsify it. The count is sixteen, measured by reading every file under
  `.agents` as bytes and looking for the literal in UTF-8 and in UTF-16LE; the
  inherited corpus was one of them before this round's regeneration and is not
  one now, because the regenerated corpus no longer holds the literal at all. The
  live files — `index.js`, `README.md`, `tools/**`, the three prompt files,
  `skills/**`, the test fixtures and the pinned-literal probe — are free of it,
  except for the regression check that proves the tool is absent and this round's
  own records.
- **The ledger row is the Coordinator's.** `.agents/ledger.md` is outside this
  lane's write scope, so the row is not written. Ready to paste:
  `| the removal of the plugin's own LSP tool (the host's lsp tool owns the
  model-facing surface, and the plugin keeps only the compiler provider) | 2026-12-20
  | developer (the tool definition, the service entry, the name, the helper, the
  shared workspace-root wording, the provider comment, the lane read accounting,
  the README, the inverted seam check, the provider suite, the regression check,
  the manifest description, the six seam-following checks, the pinned-literal probe
  and the baseline) | index.js (the six tools remain; the provider registration is
  untouched), tools/lane/activity.mjs (the host's lsp tool counts as a read),
  package.json (the description), README.md, test/swarm-tools.test.mjs (136 checks),
  test/lsp-provider.test.mjs (84 checks), test/lsp-seam.test.mjs (24 checks),
  test/lane-activity.test.mjs (34 checks), test/review-queue.test.mjs,
  test/fixtures/health-baseline.json, .agents/pinned-literals.mjs,
  .agents/pinned-literals.txt | passed | node test/run.mjs: 35 suites, 2080 checks,
  ALL SUITES PASSED, exit 0; the regression check goes red on an injected tool
  (exit 1) |`
- **Not checked: the host's live behaviour.** The host was not run with the plugin
  installed, so "the host's `lsp` tool answers from the plugin's provider" is
  established from the code and the host's own package sources, not from a live
  session.
- **Not checked: the prompt the host renders.** The plugin's prompt files were not
  changed, so the rendered prompt was not re-inspected against the host.

## Files for review

Changed by the fix round: `package.json` (the `description` only), `index.js`
(`resolveWorkspaceRoot` and its doc comment only), `test/swarm-tools.test.mjs`,
`test/lane-activity.test.mjs`, `.agents/pinned-literals.mjs`,
`.agents/pinned-literals.txt`, `.agents/requirements/lsp-tool-ownership.md`,
`.agents/reports/2026-12-20-remove-swarm-lsp.md`, `test/fixtures/health-baseline.json`
(re-recorded for the moved spans).  
Changed by the removal round: `index.js`, `README.md`, `tools/lane/activity.mjs`,
`test/swarm-tools.test.mjs`, `test/lsp-provider.test.mjs`, `test/lsp-seam.test.mjs`,
`test/lane-activity.test.mjs`, `test/review-queue.test.mjs`,
`test/fixtures/health-baseline.json`, `.agents/pinned-literals.txt`.  
Added by the removal round: `.agents/requirements/lsp-tool-ownership.md`,
`.agents/decisions/2026-12-20-the-host-tool-owns-the-language-server-surface.md`,
this report.
