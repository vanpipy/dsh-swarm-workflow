# The plugin's own language-server tool, removed: the host's `lsp` tool owns the model-facing surface

Date: 2026-12-20  
Baseline: `88ebd57` (clean before the removal round)  
Fix round: the Reviewer's findings on `f1e104e`, closed here; baseline `f1e104e` (clean)  
Polish round: the Reviewer's findings on the fix candidate `f9bbff7`, closed here; baseline `f9bbff7` (clean)  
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

The fix round (`f1e104e` → `f9bbff7`), the Reviewer's findings:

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

The polish round (`f9bbff7` → this commit), the Reviewer's findings on the fix
candidate. Nothing about the plugin's behaviour changes: every edit is inside
`test/**` or `.agents/**`, and the shipped code, the shipped prompt and the
shipped skill files are byte-identical to `f9bbff7`.

- **The removed-name check reads the README too (N1).** The check's scope was the
  shipped set — the manifest's `files` list, expanded — and the README is not in
  that list, although npm ships it. The check before the removal round read every
  file in the tree and covered the README, so the fix round narrowed the scope and
  the README fell out of it. The scope is the shipped set plus `README.md` now,
  and the check says so in its own name: `no shipped file and no README carries
  the removed tool name (`swarm_lsp` or `swarm-lsp`)`. A failure names the file the
  name was found in.
- **The seam guard follows the ways the seam is actually reached (N2).** Four
  constructs reached the seam, or the host's own language-server tool, past the
  old guard: the host's tool through the tool registry (`ctx.tools.get('lsp')`),
  the destructured seam (`const { lsp } = ctx`), the seam value passed on
  (`helper(lsp)`), and a back-ticked seam name
  (``optionalService(ctx, `lsp`)``). The lookups cover all of them, the optional
  chain included, and the use check reads every use of the binding instead of only
  its method calls, so a bare use — handed to a helper, stored, returned — is a
  use. The one allowed use is still the registration.
- **The pinned-literal corpus measures the shipped skill files too (N3).** The probe
  measured the three prompt files and the four role skills; the plugin also
  registers and ships four workflow skills and nine craft files, and 30 of the 204
  rows the corpus reported as "not found" live in those thirteen files. The probe's
  scope is every prompt and skill file the plugin ships now, its header and its
  section headings say so, and the corpus is regenerated — never hand-edited.
- **The records carry the pointers of the tree they describe (N4).** Three
  citations in this report named their parent's lines, and the corpus numbers here
  and in the requirement file named the corpus before this round. Every one of them
  is the number the tree measures now.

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

The polish round:

- **The named-file scope is the shipped set plus the README.** The shipped set is
  the manifest's `files` list, expanded, with the `test/` subtree left out. npm
  ships the README whatever the manifest says, and the README is where a stale
  primitive row would live, so it belongs in a scope that claims to cover
  everything the package ships. The check's name says so.
- **The seam guard is widened, not loosened.** The four constructs the Reviewer
  found all reach the seam the guard already cared about, so they are one fault in
  different clothing. The lookups now answer "does this code reach the host's
  language-server seam, or the host's language-server tool?" in every spelling the
  code uses, and the use check answers "is this value used for anything other than
  the registration?" in every spelling a use takes. No blanket ban on the string
  "lsp" was used: a lookup is a call, a member access, a destructuring or an
  argument that names the seam, and the source is read through two views — the
  `names` view, with the comments blanked and the strings kept, for the lookups,
  and the `code` view, with the comments and the string contents blanked, for the
  uses. A word in a comment and a word in prose are neither.
- **The corpus's scope is what the plugin ships.** The plugin registers four
  workflow skills and nine craft files, and a literal pinned in one of them was
  reported as absent from the shipped prompt. The probe names every prompt and
  skill file the plugin ships now, and a file that is absent from a tree is still
  skipped rather than raised, so a name costs nothing.

## Verification

| Requirement | Evidence | Result |
| --- | --- | --- |
| R1 | `SWARM_TOOL_NAMES` carries the six names and no language-server tool (`index.js:1233`); `buildSwarmToolDefinitions` defines none (the six definitions are at `index.js:1835, 1891, 2077, 2246, 2343, 2585`); the seam checks read the shipped code and find the seam — and the host's own language-server tool — reached once, by the provider registration, with the seam value used only to register the provider on it, and the provider module imported by the registration and the style measurement and by nothing else (`test/swarm-tools.test.mjs:872`, `:913`, `:936`) | Passed |
| R2 | `test/swarm-tools.test.mjs:128` compares the built names with `SWARM_TOOL_NAMES`; `test/review-queue.test.mjs` keeps the same equality for its own host context; the six names are in the declared order | Passed |
| R3 | `lspAnswer` and its helpers are gone (no reference left in the tree); `resolveWorkspaceRoot` (`index.js:2750`) names the argument its only caller declares (`root`) in its refusal and in its doc comment; the suite proves the review tool's answer is the same on the base revision's helper as on this one (`test/swarm-tools.test.mjs:1008`, `:1012`, `:1022`, `:1026`) | Passed |
| R4 | The provider registration is unchanged (`index.js:3029`, the seam lookup at `index.js:3030`): the same id, the same extension map and the same four operations; `lsp-provider.test.mjs` (84 checks), `lsp-python` (37), `lsp-java` (16), `lsp-go` (9) and `lsp-typescript` (22) all pass | Passed |
| R5 | `tools/code-style/semantic.mjs` is not in the diff and still asks the compiler through `tools/lsp/index.mjs`; the seam suite (`lsp-seam.test.mjs`, 24 checks) proves the in-process path answers `documentSymbols` | Passed |
| R6 | `tools/lane/activity.mjs:59` reads `new Set(['read', 'read_image', 'lsp'])`; the lane suite counts an `lsp` call as a read and proves the path it named is the path that was read, with the fixture naming the path the way the host's own tool names it (`file_path`) (`test/lane-activity.test.mjs`, 34 checks) | Passed |
| R7 | The README states the host's `lsp` tool is the model-facing surface and the plugin contributes the provider (`README.md`, the paragraph after the primitives table); the primitives table no longer has a language-server row; the manifest's description no longer advertises an LSP primitive (`package.json`, the `description`); the shipped-text check reads the manifest description, the README and the shipped text and finds no claim that the plugin ships a language-server tool (`test/swarm-tools.test.mjs:988`); the prompt-dedup suite passes (12 checks) | Passed |
| R8 | The checks live in the normal suite; every fault injection below turns the suite red with the failing check named, and the control copy is green (exit codes below). The polish round adds five more faults — the README's name, the host's tool through the registry, the destructured seam, the seam value passed on, and the back-ticked seam name — and re-proves the six older ones against the polished tree | Passed |
| R9 | `node test/run.mjs`: **35 suites, 2080 checks, ALL SUITES PASSED**, exit 0, no arm skipped. The base of this fix round (`f1e104e`) ran 35 suites and 2068 checks. The counts moved in two suites only: `swarm-tools` 126 → 136, `lane-activity` 32 → 34. The polish round strengthened three checks in place and added none, so the total stayed at 2080 (`swarm-tools` 136 → 136) | Passed |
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
`D:\project\.swarm-work\dev\lsp-remove\red-proofs-polish.out.txt` — the six cases
re-run against the polished tree, because the polish renamed two of the checks
they quote.

| Fault | Command | Failing check(s) | Exit |
| --- | --- | --- | --- |
| control | `node test/swarm-tools.test.mjs` in the tree | none — `SUITE CHECKS: 136 / ALL CHECKS PASSED (136)` | 0 |
| (a) the original definition restored | `node test/swarm-tools.test.mjs` in `a-original-definition` | `no tool of this plugin is named like a language server: none defined, none built, none declared`; `the language-server seam and the host language-server tool are reached once in the shipped code, by the provider registration`; `the seam value is used only to register the compiler provider on it`; `no shipped file and no README carries the removed tool name (`swarm_lsp` or `swarm-lsp`)` (12 of 141 failed) | 1 |
| (b) the name re-added to `SWARM_TOOL_NAMES` | `node test/swarm-tools.test.mjs` in `b-name-in-swarm-tool-names` | `no tool of this plugin is named like a language server: none defined, none built, none declared`; `the tool names are the declared ones`; `no shipped file and no README carries the removed tool name (…)` (3 of 136 failed) | 1 |
| (c) the service entry re-added | `node test/swarm-tools.test.mjs` in `c-service-entry` | `no tool of this plugin declares the language-server seam as the service behind it`; `no shipped file and no README carries the removed tool name (…)` (2 of 136 failed) | 1 |
| (d) a renamed definition (`swarm_nav`) that consults the seam | `node test/swarm-tools.test.mjs` in `d-renamed-definition-on-the-seam` | `the language-server seam and the host language-server tool are reached once in the shipped code, by the provider registration`; `the seam value is used only to register the compiler provider on it` (11 of 141 failed) | 1 |
| (e) the manifest text that advertises an LSP primitive | `node test/swarm-tools.test.mjs` in `e-manifest-text` | `no shipped text claims that this plugin ships a language-server tool` (1 of 136 failed) | 1 |
| (f) `file_path` dropped from `pathOf` | `node test/lane-activity.test.mjs` in `f-file-path-dropped-from-pathof` | `the path the lsp tool named is the path that was read` (3 of 34 failed) | 1 |
| control | `node test/lane-activity.test.mjs` in the tree | none — `SUITE CHECKS: 34 / ALL CHECKS PASSED` | 0 |

The repository itself was never touched by a fault, and every copy is the same
revision with and without the injected fault.

The polish round's own faults, proven red. The faults are injected by
`D:\project\.swarm-work\dev\lsp-remove\polish-proofs.mjs`, which copies the
repository (except `.git` and `node_modules`) into
`D:\project\.swarm-work\dev\lsp-remove\polish\<case>`, injects one fault, runs
`node test/swarm-tools.test.mjs` in the copy and checks that the suite went red
**and** that the check it expects is among the failures. The script exits non-zero
when any case failed to prove itself, so the run ended at exit 0 with
`proofs with an incomplete expectation: 0`; the log is
`D:\project\.swarm-work\dev\lsp-remove\polish-proofs.out.txt`.

| Fault | Command | Failing check | Exit |
| --- | --- | --- | --- |
| control | `node test/swarm-tools.test.mjs` in the tree | none — `SUITE CHECKS: 136 / ALL CHECKS PASSED (136)` | 0 |
| the removed name written into `README.md` | `node test/swarm-tools.test.mjs` in `polish\p1-readme-name` | `no shipped file and no README carries the removed tool name (`swarm_lsp` or `swarm-lsp`)` — the failure names `README.md` | 1 |
| the host's own tool through the tool registry: `ctx.tools.get('lsp')` | `node test/swarm-tools.test.mjs` in `polish\p2-host-tool-registry` | `the language-server seam and the host language-server tool are reached once in the shipped code, by the provider registration` | 1 |
| the destructured seam: `const { lsp } = ctx` | `node test/swarm-tools.test.mjs` in `polish\p2-destructured-seam` | `the language-server seam and the host language-server tool are reached once in the shipped code, by the provider registration` | 1 |
| the seam value passed on: `helper(lsp)` | `node test/swarm-tools.test.mjs` in `polish\p2-seam-value-passed-on` | `the seam value is used only to register the compiler provider on it` | 1 |
| a back-ticked seam name: ``optionalService(ctx, `lsp`)`` | `node test/swarm-tools.test.mjs` in `polish\p2-back-ticked-seam-name` | `the language-server seam and the host language-server tool are reached once in the shipped code, by the provider registration` | 1 |
| the same through an optional chain: `ctx.tools?.get?.('lsp')` | `node test/swarm-tools.test.mjs` in `polish\p2-optional-chained-tool` | `the language-server seam and the host language-server tool are reached once in the shipped code, by the provider registration` | 1 |

The four constructs the Reviewer named are the first, third, fourth and fifth rows;
the sixth row is the optional chain the reviewer did not name, which reaches the
same place and is caught by the same pattern.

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
| after the fix round (`f9bbff7`) | `pinned literals found in the suites: 237 (33 present in the shipped prompt, 204 not found)` | 237 (33 present, 204 not found) | 251 |
| after this polish round (`node .agents/pinned-literals.mjs --write`) | `pinned literals found in the suites: 237 (63 present in the shipped prompt and skill files, 174 not found)` | 237 (63 present, 174 not found) | 264 |

The header number is now the row count, so the header matches the file's own
contents; the encoding stays UTF-16LE with CRLF endings, so a diff of the corpus
stays one line per row. The polish round moved 30 rows from the not-found section
into the present section: the rows that live in the four workflow skills and the
nine craft files, which the probe did not read before. The corpus holds 237 rows
either way.

## The polish round (`f9bbff7` → this commit)

The Reviewer raised four non-blocking findings on the fix candidate `f9bbff7`.
This round closes them. Nothing about the plugin's behaviour changes: every edit is
inside `test/**` or `.agents/**`, and the shipped code, the shipped prompt and the
shipped skill files are byte-identical to `f9bbff7`.

### N1 — the removed-name check no longer misses the README

**What the finding was.** The removed-name check read the shipped set — the
manifest's `files` list, expanded — and the README is not in that list, although
npm ships it. The check before the removal round read every file in the tree
except `.git`, `node_modules`, `.agents` and `test`, so it covered the README; the
fix round narrowed the scope to the shipped set and the README fell out of it. A
`swarm_lsp` in the README would have gone unseen.

**What changed.** The scope is the shipped set plus `README.md`, and the check
says so in its own name: `no shipped file and no README carries the removed tool
name (`swarm_lsp` or `swarm-lsp`)`. A failure names the file the name was found
in, so the failure says `README.md` and not a path the reader has to guess.

**The proof.** In the copy `D:\project\.swarm-work\dev\lsp-remove\polish\p1-readme-name`
the literal `swarm_lsp` was written into `README.md`. `node test/swarm-tools.test.mjs`
in the copy exits 1 with exactly one failure — the check above, naming
`README.md`. The control copy, the same tree without the fault, exits 0 with
`SUITE CHECKS: 136 / ALL CHECKS PASSED (136)`. The table is above.

### N2 — the seam guard follows the ways the seam is reached

**What the finding was.** R1 says the seam is reached exactly once in the shipped
code and that the value it hands out is used for that registration and nothing
else. The guard did not hold that claim: four constructs reached past it — the
host's own language-server tool through the tool registry (`ctx.tools.get('lsp')`),
the destructured seam (`const { lsp } = ctx`), the seam value passed on
(`helper(lsp)`), and a back-ticked seam name
(``optionalService(ctx, `lsp`)``).

**What changed.** The lookup patterns cover the host's tool through the registry
(`ctx.tools.get('lsp')`, `ctx.tools.call('lsp', …)`, `ctx.tools['lsp']`), the
destructured seam, and a seam name in any quote, a back-tick included; every
pattern tolerates the optional chain, because `ctx?.lsp`,
`optionalService?.(ctx, 'lsp')` and `ctx.tools?.get?.('lsp')` reach the same places
the plain forms reach. The use check reads every use of the binding in the file's
code — the comments and the string contents blanked, so a word in a comment is
not a use — instead of only the `.method(` calls on it: a bare identifier use is a
use, and only the registration is allowed. The registration's own reachability
guard (`if (lsp === undefined) return undefined`) asks whether the seam is there
at all; it reads the value, it does not use it, and the check says so.

The two checks were renamed to what they now assert: `the language-server seam and
the host language-server tool are reached once in the shipped code, by the
provider registration` and `the seam value is used only to register the compiler
provider on it`.

**The proofs.** The table above: the four constructs the Reviewer named, plus the
optional-chain form. The six older proofs were re-run against the polished tree
and still go red.

### N3 — the corpus measures the shipped skill files too

**What the finding was.** The probe measured seven files — the three prompt files
and the four role skills. The plugin registers and ships thirteen more: the four
workflow skills (`index.js:138-141`) and the nine craft files (`index.js:150-158`).
A literal pinned in one of those files was reported as absent from the shipped
prompt, and 30 of the 204 rows the corpus reported as "not found" live in them.

**What changed.** `PROMPT_FILES` names all twenty files, the docstring and the
section headings say "the shipped prompt and skill files" instead of "the shipped
prompt", and the corpus was regenerated with `node .agents/pinned-literals.mjs
--write` — never by hand. A file that is absent from a tree is still skipped
rather than raised, so a name costs nothing.

**The numbers.** Before: `pinned literals found in the suites: 237 (33 present in
the shipped prompt, 204 not found)`. After: `pinned literals found in the suites:
237 (63 present in the shipped prompt and skill files, 174 not found)`. The 30
rows that moved are the rows that live in the thirteen files; the corpus holds 237
rows either way, and the header's three numbers are the row count, the present
count and the not-found count of the file's own rows.

**The proof.** In the copy `D:\project\.swarm-work\dev\lsp-remove\p3-corpus-copy`
the literal `python#11` in `skills/swarm-engineering/languages/python.md` was
changed to `python#99`. The probe's own output for that copy moved the row
`craft-inject.test.mjs:138  python#11` out of the present section — where it was
owned by `lang-py` — into the not-found section, and the header moved from
`237 (63 present, 174 not found)` to `237 (61 present, 176 not found)`. Two rows
moved, not one: the literal `## python#11` is a substring of the file's text, so
it moved with the first. The proof script
(`D:\project\.swarm-work\dev\lsp-remove\p3-proof.mjs`) exits 0 — every expectation
held.

**The corpus is the probe's own output.** `node .agents/pinned-literals.mjs
--write` in a scratch copy of the tree writes a file of 26 292 bytes with sha256
`e4cc912290f2f7d24413249eed8522a43e112349e41b9828983062e85fb8afc4` — the
committed file's length and hash, byte for byte.

### N4 — the records carry the pointers of the tree they describe

**What the finding was.** Three citations in this report named their parent's
lines, and the corpus numbers in this report and in
`.agents/requirements/lsp-tool-ownership.md` named the corpus before this round.

| Row | The pointer the finding named | Where the check stands in this commit |
| --- | --- | --- |
| R2 | `test/swarm-tools.test.mjs:124` — the check's line before the fix round | `test/swarm-tools.test.mjs:128` |
| R3 | `test/swarm-tools.test.mjs:852` — stale by one line in the fix candidate | `test/swarm-tools.test.mjs:1012`; the row's other three pointers moved with this round's edits |
| R4 | `index.js:3031` — the seam lookup's line, not the registration's | `index.js:3029` (the registration call), `index.js:3030` (the seam lookup) |

**What changed.** Every citation in this report now names the line the check is on
in this commit — this round's own edits moved the test file's lines again, so the
R1, R3 and R7 rows carry the polished numbers — and the corpus numbers are the
ones this round's probe measures. The requirement file's R1 names the seam lookups
the guard follows today, and R8 lists the faults that were proved red.

### The health baseline did not move

The module-coverage gate's own measurement, from the tree this commit carries:
`index.js` 3 171 lines, 26 shipped modules, 16 972 shipped JavaScript lines — the
numbers the baseline records, and 0 of the 26 modules differ from their recorded
span. `node test/module-coverage.test.mjs` exits 0 with `SUITE CHECKS: 13 / ALL
CHECKS PASSED`, and `test/fixtures/health-baseline.json` is unchanged.

Nothing moved because every edit in this round is inside `test/**` or `.agents/**`,
and the shipped set the gate measures is the manifest's `files` list with the
`test/` subtree left out, so no shipped module's text, span or count changed.

### What this round did not prove

- **The host was not run with the plugin installed.** Nothing here was checked
  against a live host: the seam guard is a source scan, and the provider's answers
  are established by the provider suite and by the code, not by a session.
- **The seam guard is a source scan, not a runtime trace.** It reads the shipped
  sources as text. A seam that is reached through a computed name
  (`optionalService(ctx, 'l' + 'sp')`) is not in the text, so no source scan can
  see it. A runtime trace of the host's seam would be stronger, and the plugin has
  no seam of its own to trace.
- **The corpus's "not found" section lists literals that live in the test files
  themselves.** The 174 rows it still holds are literals the suites assert against
  the suites' own files and their fixtures — `${tool}`, `swarm_task`,
  `alpha title` — not against a shipped prompt or a shipped skill file.
- **The proved faults are the forms that were named, not every form.** The lookups
  are patterns over the shipped text; a fault in a shape no pattern names — an
  alias for the seam, a variable holding the seam's name, a name built at run time
  — is outside what the proof covers. What the proof shows is that the six forms
  that were named go red and that the control stays green.

## Limits and unresolved items

- **The seam check is a source scan, and it says so.** It reads the shipped sources
  as text, through the two views described above. A seam value handed to a helper
  as an argument is caught now — the use check reads every use of the binding, and
  only the registration is allowed — but a seam reached through a computed name
  (`optionalService(ctx, 'l' + 'sp')`) is not in the text, so no source scan can
  see it. A runtime trace of the host's seam would be stronger, and the plugin has
  no seam of its own to trace.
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
  `swarm-tools.test.mjs:1023  ${rootArgument}` and
  `swarm-tools.test.mjs:1023  workspace_root`; the row that named the removed tool
  is gone with the tool. The polish round moved the corpus once more, from 33
  present to 63 present, because the probe now reads the four workflow skills and
  the nine craft files as well.
- **The corpus's "not found" section lists literals that live in the test files
  themselves.** The 174 rows it still holds are literals the suites assert against
  the suites' own files and their fixtures — `${tool}`, `swarm_task`,
  `alpha title`, `holds no .agents/ directory` — not against a shipped prompt or a
  shipped skill file. The section's heading says so, and the section is not a claim
  about the package.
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
Changed by the polish round: `test/swarm-tools.test.mjs` (the removed-name check's
scope and name, the seam lookups and the seam-use check),
`.agents/pinned-literals.mjs` (the probe's scope and wording),
`.agents/pinned-literals.txt` (regenerated by the probe),
`.agents/requirements/lsp-tool-ownership.md`, this report.  
Added by the removal round: `.agents/requirements/lsp-tool-ownership.md`,
`.agents/decisions/2026-12-20-the-host-tool-owns-the-language-server-surface.md`,
this report.
