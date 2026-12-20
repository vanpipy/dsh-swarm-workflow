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
  times, and it appears in no shipped prompt file;
- the provider the plugin registers (id `swarm-compiler`) is the only provider on this
  host, so removing the plugin's tool without keeping the provider would leave the
  host's tool answering `LSP_UNAVAILABLE` for every file.

## R1 — the plugin registers no model-facing language-server tool

`SWARM_TOOL_NAMES` has no `swarm_lsp`, `buildSwarmTools` yields no tool with that
name, and no shipped file defines one.

- check: the suite asserts the built tool names contain no language-server tool, the
  tool definitions contain none, and no shipped file names one; a fault injection
  proves the check can go red.
- source: `index.js` (`SWARM_TOOL_NAMES`, `buildSwarmToolDefinitions`).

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
condition it failed on and not a tool that no longer exists. Nothing references the
removed identifiers.

- check: a reference search over the tree finds no `swarm_lsp` outside the regression
  check and this round's records; the suite still exercises `resolveWorkspaceRoot`
  through `swarm_review`.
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
  read tools.
- source: `tools/lane/activity.mjs`.

## R7 — the documentation and the records describe the current truth

The README states once that the host's own `lsp` tool is the model-facing navigation
surface and that the plugin contributes the compiler provider it registers on the
host seam. Nothing claims that the plugin ships a language-server tool. The rule of
one home per rule holds: no long sentence is stated twice across the shipped prompt
files.

- check: the prompt-dedup suite passes; a reference search finds no claim in the
  shipped text that the plugin ships a language-server tool.
- source: `README.md`, `test/prompt-dedup.test.mjs`.

## R8 — the removal cannot come back silently

One regression check lives in the normal suite: the built tools contain no tool named
`swarm_lsp`, and the source defines no language-server tool. It must be shown to fail
when the tool is injected.

- check: the check runs in `node test/run.mjs`; in a scratch copy of the tree a tool
  named `swarm_lsp` is injected and the suite goes red, with both exit codes recorded.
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
