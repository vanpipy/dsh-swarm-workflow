# Requirements — the compiler-backed LSP capability (work item: `lsp-compiler-provider`)

Work item: the plugin contributes a compiler-backed LSP provider and a model-facing
LSP tool to the host's LSP seam, and the host's seam is composed in the profile
(the configuration landed 2026-12-11, measured — see `.agents/reports/lsp-frontier-evaluation.md`
§2.1 and the round recorded in `.agents/ledger.md`).

The seam's contract is fixed by the upstream package `@deepseek-ai/dsh-lsp`
(`D:\project\deepseek-harness\packages\lsp\lsp\src\types.ts`), and the host's
composition is measured, not assumed:

- the seam mounts in this host from a profile patch insert (`- insert: - id: lsp /
  name: '@deepseek-ai/dsh-lsp'`) — the package declares no `dsh.bundle` manifest,
  so `dsh.profile.bundles` alone does not mount it;
- a consumer that waits for the service with `ctx.inject(['lsp'], fiber)` receives it
  even when the seam mounts after the consumer (measured in the real host);
- `lsp.registerProvider(...)` succeeds, so the seam is bound to the host's own
  Cordis instance — there is no second instance to reconcile;
- the seam routes a query by the file's final extension and releases the extension
  when the provider is disposed.

## R-LSP-1 — the provider is registered on the seam

When the host exposes the `lsp` service, the plugin registers exactly one provider
on it, and a query for a file whose final extension the provider claims reaches that
provider through the seam's routing.

- check: the plugin's own suite drives the registration against a fake seam and
  asserts (a) exactly one registration, (b) the provider claims the extension the
  test queries, (c) the seam routes the query to the provider's `query`.
- source: `D:\project\deepseek-harness\packages\lsp\lsp\src\types.ts` (the provider
  contract), `index.ts` (the routing).

## R-LSP-2 — a host without the seam loses nothing

On a host that does not expose the `lsp` service, the plugin still activates: its
other tools, its prompt sections and its command are unaffected, and no LSP tool is
registered.

- check: the suite mounts the plugin's `apply(ctx)` against a context without `lsp`
  and asserts the plugin's other registrations still happen and that no LSP tool
  was registered.
- source: the plugin's house pattern in `index.js` (`registerWhenAvailable`,
  `optionalService`).

## R-LSP-3 — the answers come from a compiler, not from text

The provider answers the four operations (`goToDefinition`, `findReferences`,
`goToImplementation`, `hover`) from a compiler's semantic model. For Python it uses
the interpreter's own front end (`ast` and `symtable`). It never answers from a
textual search: where a name is bound, shadowed, re-exported or aliased, the
answer is the compiler's, not the text's.

- check: a fixture where a textual search and the compiler disagree (a name bound
  in an enclosing scope, a shadowed builtin, an aliased re-export) — the suite
  asserts the provider's answer is the compiler's, and the fixture is chosen so
  the textual answer would differ.
- source: the operation semantics in `D:\project\deepseek-harness\packages\lsp\lsp\README.md`.

## R-LSP-4 — the tool speaks the model's coordinates and the seam's failures

The model-facing tool takes one-based line and character coordinates (the seam's
wire positions are zero-based UTF-16), supports the four operations, and returns
the seam's result shape. A failure surfaces the seam's error code
(`LSP_UNAVAILABLE`, `LSP_INVALID_PROVIDER`, `LSP_CONFLICT`) rather than an
invented message.

- check: the suite calls the tool with one-based coordinates and asserts the
  conversion to the seam's zero-based positions; a second check makes the seam
  throw `LSP_UNAVAILABLE` and asserts the tool's message names that code.
- source: `D:\project\deepseek-harness\packages\lsp\lsp\README.md` ("the
  model-facing tool accepts one-based cursor coordinates"; the failure codes).

## R-LSP-5 — the provider never guesses

When no compiler is available for a language (no interpreter, no toolchain), the
provider says so in its answer and names what is missing. It never returns a
plausible guess.

- check: the suite runs the provider with the compiler path unset and asserts the
  answer names the missing compiler and claims no location.
- source: R-LSP-3 (a compiler's answer or no answer).

## R-LSP-6 — the suite proves it and can fail

The plugin's own suite (`node test/run.mjs`) passes with the new checks included,
and the new checks can fail: a deliberately wrong expectation against the same
fixture fails the suite.

- check: the suite run passes; and the report states which expectation was
  deliberately broken to prove the check discriminates.
- source: the plugin's test runner, `test/run.mjs`.

## The amendments to this file

* **Amendment 1 (2026-12-11, on the lead's own measurement, after the provider was
  written and measured).** R-LSP-5 read *"the provider says so in its answer and names
  what is missing"* and its check said *"the answer names the missing compiler and claims
  no location"*. The provider that landed **refuses** instead: it throws an error whose
  code is `LSP_COMPILER_UNAVAILABLE` and whose message names the interpreter it could
  not find, the candidates it tried and the setting to set (`DSH_PYTHON`). The reason is
  that an answer with no locations is not a smaller truth — it is the false claim "there
  is no definition here", and a caller cannot tell it apart from the answer a compiler
  gives when a symbol really has no definition. A refusal cannot be misread: the caller
  knows the difference between "no definition" and "no compiler". The requirement's
  intent — *it never returns a plausible guess* — is served better by the refusal, and
  the code is the plugin's own (`LSP_COMPILER_UNAVAILABLE`), which the seam's own
  contract allows: providers add their own documented codes.
  The check also changed shape: instead of "the compiler path unset" the suite offers the
  provider an **empty candidate list** (`createCompilerProvider({ candidates: [] })`).
  Unsetting a path would still leave the machine's other candidates — the interpreter the
  DSH runtime shipped is on this machine — and the question asked of "a machine with no
  interpreter" would have been answered by a machine that has one. The empty list asks the
  question exactly, on every machine.

## Out of scope for this work item

- The prompt advertisement of the new tool (the plugin's `prompt-overlay.md`) — a
  separate change, made by the coordinator after the tool is verified.
- The `package.json` `files` list — the new code lives under `tools/`, which is
  already shipped.
- Any change to the desktop profile (`C:\Users\leroy\.dsh\profiles\desktop`): the
  configuration is landed and is the coordinator's.
