# Decision — the plugin consumes the host's seam, and the provider answers from a compiler

Date: 2026-12-11
Work item: `lsp-compiler-provider`
Status: decided by the coordinator on the user's instruction (m14028); the configuration is landed and measured, the provider is in the lane named by `task-66`.

## The question

Option B of the r19 evaluation (`.agents/reports/lsp-frontier-evaluation.md`, §5) said:

> The plugin takes `@deepseek-ai/dsh-lsp` (110 lines), owns the seam instance, registers
> its *own* model-facing tool on `ctx.tools` beside its four swarm tools, and backs it
> with a provider that answers the four operations from a *compiler* rather than from a
> language server.

Taking the package and owning the instance was the shape the evaluation proposed. The
host's own resolver rules, and the profile's own shape, say something different — and the
difference is not cosmetic: it decides where the seam's code comes from, who pays for
it, and what happens on a host that has no seam at all.

## The decision

1. **The profile composes the seam; the plugin consumes the service.** The plugin ships
   zero npm dependencies and cannot grow one here: a `link:` dependency's own
   dependencies are never installed for it, and the host's resolver routes a bare import
   to the host's own copy only when the importer declares it as a peer. The seam is
   therefore a *profile-level* dependency (`@deepseek-ai/dsh-lsp@0.2.1-rc.5`), and the
   plugin reaches it the way it reaches every other host service: it waits for it.
2. **The seam is composed by a patch insert, not by `dsh.profile.bundles`.** The package
   declares no `dsh.bundle` manifest, and the CLI says so ("declares no dsh.bundle —
   installed as a plain dependency, not a profile layer"); a name in the bundles array
   composes nothing for it. The profile's `cordis.patch.yml` inserts the row instead.
   The bundles array was left exactly as it was.
3. **The plugin owns the provider and the tool; the seam stays the host's.** The provider
   is the part that answers, and the tool is the part the model calls. The seam keeps
   routing, registering and erroring — so the plugin has no second instance of anything
   and no version of the seam to keep in step.
4. **The provider answers from a compiler's semantic model, never from text.** Python
   first — the interpreter's own `ast` and `symtable` — and the answer must be the
   compiler's even where a textual search would disagree.
5. **A host without the seam loses nothing.** The plugin still activates, its other
   surfaces are unaffected, and no LSP tool is registered.

## What it costs, stated plainly

- **The capability is not self-contained.** A user who installs the plugin alone gets no
  LSP tool and no error: the tool simply is not there. The seam has to be installed and
  inserted into the profile, which is two steps the plugin cannot take for them.
- **The plugin cannot carry the seam's version.** `@deepseek-ai/dsh-lsp@0.2.1-rc.5` is
  pinned in the *profile's* manifest, not the plugin's, so a profile that drifts from
  that line gets a peer mismatch at compose time rather than a clear message from the
  plugin.
- **Python only, for now.** `javac` (JDK 17), `go/packages`, `rustc` and the TypeScript
  compiler API are later rounds, and each has to earn its place against the same rule:
  the answer must come from the compiler, and a missing compiler must be named, never
  guessed around.

## What this decision does not do

- It does not change the style measurement. That front end is still a grammar; the
  evaluation's verdict (the seam decides 0 of the corpus's 15 decided rules) stands.
- It does not add a language server to this host. Option C — the stdio provider as
  shipped, with a language server per language — is not this decision and not this round.
- It does not touch the plugin's shipped text (`prompt-overlay.md`,
  `swarm-prompt.md`, the skill files). The tool advertises itself through its registered
  schema, the way the plugin's other tools do.

## The evidence

- The install: `dsh plugin --profile desktop add '@deepseek-ai/dsh-lsp@0.2.1-rc.5'`
  succeeded under the host's supply-chain policy; the profile's `node_modules\@deepseek-ai`
  holds exactly one package (`dsh-lsp`) — no cordis, no `dsh-llm`, so no second instance.
- The composition: `--dump-config` on a probe profile with the bundles entry dumped 361
  lines with no `lsp` entry; the same profile with the patch insert ended with
  `- id: lsp` / `name: '@deepseek-ai/dsh-lsp'`.
- The runtime: the seam activated; a consumer waiting with `ctx.inject(['lsp'], fiber)`
  received it and round-tripped a query through it, in both mount orders;
  `registerProvider` succeeded, which is only possible against the host's own Cordis.
