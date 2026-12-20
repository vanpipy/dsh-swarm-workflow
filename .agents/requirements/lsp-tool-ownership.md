# Requirements — the host's language-server tool owns the model-facing surface (work item: `lsp-remove`)

Work item: the plugin ships no model-facing language-server tool of its own. The host
already ships one — `@deepseek-ai/dsh-tool-lsp`, the tool named `lsp` — and the host's
own tool is the model-facing navigation surface. The plugin keeps the part that
answers: the compiler-backed provider it registers on the host's `lsp` seam, which is
what backs the host's tool.

The request behind the round (user, 2026-12-20): keep `dsh-lsp`, remove everything that
belongs to `swarm-lsp`.

The facts the round starts from, measured rather than assumed:

- the host profile inserts `@deepseek-ai/dsh-lsp` (the seam service `lsp`) and
  `@deepseek-ai/dsh-tool-lsp` (the host's tool `lsp`);
- the host's tool calls that seam with
  `ctx.lsp.query({operation, filePath, position, workspaceRoot})`, and the seam routes a
  query by the file's final extension to a registered provider;
- the plugin's own `swarm_lsp` tool called the same seam with the same request shape, so
  the two tools answered the same question twice;
- across 4 300+ plugin-tool calls in 23 sessions the plugin's own tool was called zero
  times, and it appears in no shipped prompt file. That measurement is external to this
  repository: it is the Coordinator's own statistics of the plugin-tool calls per
  session, kept at `D:\project\.swarm-work\lead\stats\usage.json`. Nothing in this tree
  reproduces it, and no check in the suite depends on it;
- the provider the plugin registers (id `swarm-compiler`) is the only provider on this
  host, so removing the plugin's tool without keeping the provider would leave the
  host's tool answering `LSP_UNAVAILABLE` for every file.

## R1 — the plugin registers no model-facing language-server tool

No tool of this plugin answers language questions, under any name. `SWARM_TOOL_NAMES`
has no `swarm_lsp`, `buildSwarmTools` yields no tool with that name, no shipped file
defines one, and no shipped tool reaches for the host's language-server seam
(`optionalService(ctx, 'lsp')`, `ctx.lsp` or the compiler provider module) to answer
one itself. The seam is reached exactly once in the shipped code, by the provider
registration, and the value it hands out is used for that registration and nothing
else. The compiler provider module is imported by the registration and by the style
measurement, and by nothing else.

The reach is counted by the name, not by the spelling: the seam service looked up by
name (`optionalService(ctx, 'lsp')`, in any quote), a property of a context
(`ctx.lsp`, `ctx['lsp']`), a destructured seam (`const { lsp } = ctx`) and the
host's own language-server tool through the tool registry (`ctx.tools.get('lsp')`,
`ctx.tools['lsp']`) are the same reach, and the optional chain does not change it.
A use of the seam value is a use whatever its shape — handed to a helper, stored,
returned — and only the registration is allowed.

- check: the suite reads the shipped code and asserts that no tool of any name is
  declared, defined or built with a language-server name, that no tool declares the
  seam as the service behind it, that the seam — and the host's own language-server
  tool — is reached once and by the registration, that the seam value is used only
  to register the provider on it, and that the provider module has no other
  importer. The removed tool's name is caught in the shipped set and in the README
  — the README is not in the manifest's `files` list, but npm ships it. A fault
  injection proves each of these can go red, and the injections cover the ways the
  seam is reached: the tool registry, the destructured seam, a seam value passed
  on, and a back-ticked seam name.
- source: `index.js` (`SWARM_TOOL_NAMES`, `buildSwarmToolDefinitions`, the provider
  registration), `test/swarm-tools.test.mjs`.

## R2 — the built tool list and the declared names stay identical, in the same order

The six remaining names are exactly `swarm_worktree`, `swarm_task`, `swarm_graph`,
`swarm_child`, `swarm_review`, `swarm_skills`, in that order. Two existing invariants
depend on it: the built names equal the declared names, and the declared names are the
list the prompt and the client are built from.

- check: the suite compares the built names with `SWARM_TOOL_NAMES` for a host with
  every service and for a host with none.
- source: `test/swarm-tools.test.mjs`, `test/review-queue.test.mjs`.

## R3 — no dead code is left behind

`lspAnswer` and every helper that existed only for the removed tool are gone. The
shared workspace-root helper still serves `swarm_review`, so its error names the
argument that caller declares — the review tool's schema names `root` — and not a
tool that no longer exists. Nothing references the removed identifiers.

- check: a reference search over the tree finds no `swarm_lsp` outside the regression
  check and this round's records; the suite still exercises `resolveWorkspaceRoot`
  through `swarm_review`, proves the refusal names `root`, and proves the review
  tool's answer is the same on the base revision's helper as on this one.
- source: `index.js` (`resolveWorkspaceRoot`), the tree-wide reference search.

## R4 — the provider still serves the host's tool

The provider is registered on the host's `lsp` service under the same id, with the
same extension map and the same four operations. The python, java, go and typescript
arms still answer.

- check: the provider suite keeps every provider-level assertion — the registration,
  the four operations and the four language arms.
- source: `index.js` (the registration), `tools/lsp/index.mjs`.

## R5 — the style measurement still gets its compiler answers

`tools/code-style/semantic.mjs` asks the compiler in-process through
`tools/lsp/index.mjs`; that path is a dependency of a shipped feature, not of the
removed tool, and it is untouched.

- check: the style suite runs; the seam suite proves the in-process path still serves
  `documentSymbols`.
- source: `tools/code-style/semantic.mjs`, `tools/lsp/index.mjs`.

## R6 — the lane read accounting counts the host's tool

`tools/lane/activity.mjs` counts a read when a lane used `read`, `read_image` or the
host's `lsp` tool. It must not name a tool that no longer exists.

- check: the lane suite counts a read for the host's `lsp` tool and for the other
  read tools, and the fixture names the path the way the host's own tool names it
  (`file_path`); the camelCase spelling stays covered as the fallback it is. Dropping
  `file_path` from the path lookup turns the check red.
- source: `tools/lane/activity.mjs`.

## R7 — the documentation and the records describe the current truth

The README states once that the host's own `lsp` tool is the model-facing navigation
surface and that the plugin contributes the compiler provider it registers on the
host seam. The manifest's description says the same thing in one sentence: it lists
the primitives the plugin ships — worktree, graph, review — and says that the host's
own code-navigation tool answers from the compiler provider the plugin registers on
its seam. It advertises no language-server primitive. Nothing claims that the plugin
ships a language-server tool. The rule of one home per rule holds: no long sentence
is stated twice across the shipped prompt files.

- check: the prompt-dedup suite passes. A shipped-text check reads the manifest
  description, the README and the shipped text files (`.md`, `.json`, `.yml`) and
  fails on any sentence that mentions the language server, claims a tool, a
  primitive or a navigation surface for this plugin, and does not say that the host
  owns the surface. It is a sentence rule, not a keyword ban: the README's own
  paragraph mentions the language server and passes, because it says the host ships
  the tool. A fault injection restores the manifest's old description and turns the
  check red.
- source: `README.md`, `package.json` (the description), `test/prompt-dedup.test.mjs`,
  `test/swarm-tools.test.mjs`.

## R8 — the removal cannot come back silently

The checks that guard the removal live in the normal suite, and they follow the seam
rather than the name: a tool that comes back under another name and reaches for the
host's language-server seam is caught as surely as the tool named `swarm_lsp`. Each
check must be shown to fail when the thing it guards is injected.

- check: the checks run in `node test/run.mjs`. In a scratch copy of the tree, one
  per fault, the suite goes red: the original definition restored; the name re-added
  to `SWARM_TOOL_NAMES`; the service entry re-added to `SWARM_TOOL_SERVICES`; a
  renamed definition that consults the seam; and the manifest description that
  advertises an LSP primitive; and, from the polish round, the removed name in the
  README; the host's own language-server tool through the tool registry; the
  destructured seam; the seam value passed on; and a back-ticked seam name. The
  control copy — the same tree without the fault — stays green. Every run's
  command, exit code and failing check name is recorded in the round report.
- source: `test/swarm-tools.test.mjs`.

## R9 — the suite stays green

`node test/run.mjs` exits 0, no arm is skipped, and the suite and check counts are
recorded.

- check: the runner's own output.
- source: `test/run.mjs`.

## R10 — every moved span is recorded in the health baseline

The baseline records the new number, the old number and the reason for every span that
moved, and the round report names them. A re-baseline without a record is a defect.

- check: the module-coverage gate passes against the re-recorded baseline, and the
  baseline carries `updatedBy`, `updatedAt` and `previous` for the moved row.
- source: `test/fixtures/health-baseline.json`, `test/module-coverage.test.mjs`.

## R11 — this round adds no prompt text

The three shipped prompt files and the skill files are byte-identical to the base
revision.

- check: the byte comparison against `88ebd57`.
- source: `prompt-overlay.md`, `swarm-prompt.md`, `worker-prompt.md`, `skills/**`.
