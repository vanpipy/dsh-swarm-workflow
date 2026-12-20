# Decision — the host's `lsp` tool owns the model-facing surface; the plugin keeps only the provider (2026-12-20)

## Decision

The plugin ships no model-facing language-server tool of its own. The host's own
`lsp` tool (`@deepseek-ai/dsh-tool-lsp`) is the single model-facing navigation
surface. The plugin keeps exactly one piece of the language-server story: the
compiler-backed provider it registers on the host's `lsp` seam
(`@deepseek-ai/dsh-lsp`), which is what answers the host's tool.

## Context

- The host profile composes both halves: the seam service `lsp` and the host's tool
  `lsp`. The host's tool calls the seam with
  `ctx.lsp.query({operation, filePath, position, workspaceRoot})`; the seam routes a
  query by the file's final extension to a registered provider.
- The plugin's own tool `swarm_lsp` called the same seam with the same request shape.
  Two model-facing tools answered the same question through one seam.
- Measured use of the plugin's tool: zero calls among more than 4 300 plugin-tool
  calls across 23 sessions, and it appears in no shipped prompt file.
- The plugin's provider is the only provider registered on this host, so the provider
  is what makes the host's tool work. Dropping the tool and the provider together
  would have left the host's tool answering `LSP_UNAVAILABLE` for every file.

## Alternatives considered

- **Keep the plugin's tool as well.** Rejected: it duplicated the host's tool, was
  never called, and every removal of it would leave two ways to ask the same
  question. The host's tool is the one the host knows how to advertise, and the
  plugin's tool depended on a host service the plugin does not own.
- **Keep the provider but register it under a plugin-specific service.** Rejected:
  the seam is the host's routing mechanism, and a second service would not be the one
  the host's tool queries.
- **Remove the provider as well.** Rejected: the provider is what backs the host's
  tool on this host, and the style measurement answers through it in-process. That
  would have broken a shipped feature to remove a tool nobody called.

## Consequences

- The plugin's model-facing surface is the six tools it declares:
  `swarm_worktree`, `swarm_task`, `swarm_graph`, `swarm_child`, `swarm_review`,
  `swarm_skills`.
- The provider stays a host-service consumer, not a tool author. Its registration
  stays on the `lsp` service, under the same id and the same extension map.
- The lane read accounting counts the host's `lsp` tool, because that is the tool a
  lane now uses to read a symbol.
- A regression check in the normal suite keeps the tool from coming back: the built
  tools contain no language-server tool, and no shipped file names one.

## Evidence

- `index.js` — the tool definition block is gone; `SWARM_TOOL_NAMES` and
  `SWARM_TOOL_SERVICES` no longer name it; `lspAnswer` and its helpers are gone;
  the provider registration is unchanged apart from its comment.
- `test/swarm-tools.test.mjs` — the regression check, plus the counts recomputed for
  the six remaining tools.
- `test/lsp-seam.test.mjs` — the inverted check: the seam holds the provider, the
  host holds the tool, so the plugin registers no language-server tool of its own.
- `test/lsp-provider.test.mjs` — every provider-level assertion kept.
