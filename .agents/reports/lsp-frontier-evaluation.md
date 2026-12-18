# The LSP front end, evaluated

**Asked by** the user, 2026-12-11: *"I think we try to make a customed compiler frontier, but stop and take a look
@deepseek-ai/dsh-lsp-stdio first"*, then: *"I just think we should use the native dsh native tools, like the dsh lsp
stdio, evaluate first"*.

**What this is.** An evaluation, not a design and not a build. It answers one question — *should the swarm plugin's
code front end be the native DeepSeek Harness LSP stack?* — against the measure the plugin already has: the corpus's
own style rules in `tools/code-style/rules.mjs`. It creates no requirement and changes no shipped code; the round it
belongs to is recorded in `.agents/ledger.md` as `global-design r19`, and a dated amendment in the design of record
says what it does and does not change.

**Where the facts come from.** The npm packages `@deepseek-ai/dsh-lsp`, `@deepseek-ai/dsh-lsp-stdio` and
`@deepseek-ai/dsh-tool-lsp` (registry metadata), the harness monorepo's `packages/lsp/**` read through
`api.github.com` (`raw.githubusercontent.com` refused), the `@deepseek-ai/dsh-lsp` tarball unpacked to
`%TEMP%/dsh-lsp-pkg`, the installed DSH at `D:\software\dsh\resources\app.asar` (307 packages in the `@deepseek-ai`
scope, 296 of them `dsh-*`; header read), the
DSH profile at `C:\Users\leroy\.dsh\profiles\desktop`, and this machine's PATH. There is no public GitHub repository
at `github.com/deepseek-ai/dsh-lsp-stdio` — it answers 404; the package lives inside the harness monorepo at
`packages/lsp/lsp-stdio`.

---

## 1 The native stack, as it actually is

Three packages, in one group:

| Package | Directory | What it is |
| --- | --- | --- |
| `@deepseek-ai/dsh-lsp` | `packages/lsp/lsp` | the capability seam: a provider registry keyed by file extension, four normalized read-only operations, a typed error taxonomy. **110 lines of JavaScript** (`lib/index.js`), plus a 6 KB type file. |
| `@deepseek-ai/dsh-lsp-stdio` | `packages/lsp/lsp-stdio` | one *implementation* of that seam: it spawns configured language servers over stdio and answers the four operations. |
| `@deepseek-ai/dsh-tool-lsp` | `packages/lsp/tool-lsp` | the model-facing tool: one read-only tool, one-based UTF-16 cursor coordinates, bounded location rendering, hover normalization. |

The seam's whole contract, from `lib/index.js`:

```js
registerProvider(provider)   // { id, extensionToLanguage, query(request, signal) }
query(request, signal)       // { operation, filePath, position, workspaceRoot } -> locations | hover
```

and its operation union, from `lib/types/types.ts`:

```ts
export type LspOperation = 'goToDefinition' | 'findReferences' | 'goToImplementation' | 'hover'
```

Three properties of that contract carry the whole evaluation:

1. **The vocabulary is closed.** The seam README: *"Navigation is read-only and deliberately excludes generic
   JSON-RPC access, rename, formatting, diagnostics, and symbol lists"*, and *"There is no JSON-RPC escape hatch"*;
   adding an operation is *"a compile-enforced change across the seam, providers, and the tool."*
2. **A request is a point query.** It names one file, one position, one operation. The result may be a list of
   places (`findReferences` returns many), but the list is always "the places of *that symbol*".
3. **The provider is the extension point, not the protocol.** *"Providers register capabilities, not tools: `tool-lsp`
   is the only owner of the model-facing name, schema, prompt guidance, and presentation, so swapping a provider
   never changes how the model asks for navigation."* The stdio provider is one provider; the contract accepts any.

The stdio provider's own README also states the part that decides the cost: **"Deployments must supply and configure
their language servers; this group ships none."** It pools one server process per workspace, and for every query it
reads the file, sends `textDocument/didOpen`, runs the operation, and sends `textDocument/didClose` — no document
state survives a query.

## 2 What this host has

| Thing | State | Consequence |
| --- | --- | --- |
| `ctx.lsp` in the installed DSH | **absent** — none of the asar's 296 `dsh-*` packages is `dsh-lsp`, `dsh-lsp-stdio` or `dsh-tool-lsp`; the unpacked `@deepseek-ai` scope holds only `dsh-session-log-export` and the LibreOffice kit | the seam is not a capability of this runtime today (section 2.1 measures why, and what turning it on would cost) |
| language servers | **none** — `gopls`, `rust-analyzer`, `jdtls`, `pyright`, `tsserver`, `typescript-language-server`, `clangd` are all absent from PATH | the stdio provider has nothing to drive |
| compilers | `javac`/`java` 17.0.19 (OpenLogic JDK) present; Python 3.12.14 present (the DSH runtime's own); **no `go`, no `rustc`/`cargo`, no `tsc`** | a compiler-backed provider could cover Java and Python here, and would have to say "not measured" for Go, Rust and TypeScript |
| the plugin's install | `link:D:/project/dsh-plugins/dsh-swarm-workflow` in the profile's `pnpm-workspace.yaml` (`nodeLinker: hoisted`, `autoInstallPeers: false`); the profile's bundles list `dsh-swarm-workflow` | the plugin **can** take npm dependencies — the profile's pnpm installs them |
| the plugin's dependencies today | **none**: all 114 import sites in the repo are `node:` builtins or relative paths | the first npm dependency is a new risk class for this plugin, not an extension of an existing one |
| the clone at `D:\project\deepseek-harness` | empty (`git init` done, no objects) | the local source was read through the API instead; the clone adds nothing this evaluation did not already have |

### 2.1 Is the LSP capability enabled here? — measured, 2026-12-11

Asked after this evaluation was written: *"the dsh-lsp has enabled or not?"* The answer is **no**, and the
reason is sharper than "the packages are missing": the capability is **built and published but never composed**.
Three measurements, each independent of the other:

**1. The runtime does not carry the group.** The installed DSH 44.7.0 (`app.asar`, 182 766 714 B, written
2026-10-29 22:02:52) holds 307 packages in the `@deepseek-ai` scope, of which 296 are `dsh-*`. None of them is
`dsh-lsp`, `dsh-lsp-stdio` or `dsh-tool-lsp`; the only path in the whole archive matching `/lsp/i` is
`@smithy/core/…/CredentialsProviderError.js`, a false positive. So `ctx.lsp` does not exist here and the
model-facing `lsp` tool is not registered.

**2. The source tree had it, and no bundle asks for it.** The build's own timestamp is 2026-10-29 22:02:52 China
time, so the commit to compare against is the last one before it: `afde188c6f83b6e8e2167ca8def50e9fa8a44bcc`
(2026-10-29 13:58:51Z, four minutes earlier). At that commit `packages/` lists 58 entries — 52 package directories plus
6 files (`AGENTS.md`, `CLAUDE.md`, `README.md`, `README.zh.md`, `README.i18n.yaml`, `tsdown.worker.ts`) — and **one of
the 52 directories is `lsp`**, holding `lsp/`, `lsp-stdio/` and `tool-lsp/`. The group predates the installed build.
But no bundle depends on it. Measured at master: `base` (103 deps), `web-app` (164), `headless` (6), `sdk-app` (26),
`sdk-minimal` (37), `acp-app` (3) — **zero lsp dependencies in every one**, and the newest published
`@deepseek-ai/dsh-web-app@0.2.3-alpha.4` likewise. The meta package `@deepseek-ai/dsh` has 91 dependencies, none of
them an lsp package. The harness's own subsystem doc (`docs/subsystems/lsp.md`) says it plainly: *"LSP is **one
optional capability**, not part of the agent-loop spine."* Opt-in means opt-in everywhere — there is no bundle to
copy and no flag to flip.

**3. The profile cannot turn it on either.** `C:\Users\leroy\.dsh\profiles\desktop\package.json` composes
`@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `billion-context`, `dsh-swarm-workflow`, `graph-memory` and
`@deepseek-ai/dsh-experimental-agent-team-profile` — no lsp package, and `cordis.patch.yml`'s 100 lines configure
llm, ui, model, session-log, theme, mnemon and permission, with no lsp insert. The profile's own
`node_modules\@deepseek-ai` scope is **empty**: `@deepseek-ai/dsh-base` resolves from the app's asar, not from the
profile, so the profile can only add what it installs itself. The installed plugin market index mentions no lsp
package either, and the third-party packs (`988hj7tczd-oss/dsh-lsp-packs`, `windwhiterain/dsh-lsp-rust`) are
GitHub-only — 404 on npm.

**What is on npm, then — the packages are public.** `@deepseek-ai/dsh-lsp` was first published 2026-08-10 (50
versions, latest `0.2.3-alpha.4` on 2026-12-05), `@deepseek-ai/dsh-lsp-stdio` on 2026-08-12 (48 versions), and
`@deepseek-ai/dsh-tool-lsp` on 2026-08-10 (50 versions). There is no `dsh-lsp-bundle` and no `dsh-lsp-profile`
(both 404). Enabling it here therefore means **installing three packages into the profile and composing them by
hand** — `dsh-lsp` (the seam), `dsh-lsp-stdio` (the provider) and `dsh-tool-lsp` (the model-facing tool) — plus
writing the provider's `servers` table, whose schema is `command` (required), `extensionToLanguage` (required),
`args`, `env`, `initializationOptions`, `configuration` and the host bounds `maxMessageBytes` (16 000 000),
`maxStderrBytes` (1 000 000), `maxDocumentBytes` (4 000 000), `shutdownTimeoutMs` (5 000), `killGraceMs` (2 000).

**And the cost of the last mile is this host's own emptiness.** Even with the packages installed, the provider has
nothing to drive: `gopls`, `rust-analyzer`, `jdtls`, `pyright`, `tsserver`, `typescript-language-server` and
`clangd` are all absent from PATH, as are `go`, `cargo` and `tsc`. The group ships none — "Deployments must supply
and configure their language servers" — so enabling it means installing a language server per language first.

One risk is named by the numbers rather than by guesswork: the published packages **pin their peers**, and the
profile's pnpm runs `autoInstallPeers: false` with `nodeLinker: hoisted`. A profile-level install can therefore land a
**second** instance of cordis or `dsh-llm` beside the host's, and a seam registered against the wrong instance is a
seam nobody sees. That is the same spike section 5's option B names, and it is the first thing to run, not a detail.

**But the spike is smaller than it looks — the peer set moves with the release line, and one published line matches
this host exactly.** The peer list is not fixed: the `0.0.1-rc.5` packages peer on `@deepseek-ai/cordis ^4.0.1-rc.4`
and the `dsh-*` set at `^0.0.1-rc.5`; the `0.2.3-alpha.4` packages peer on `@deepseek-ai/cordis ~4.2.0-alpha.3` and
the `dsh-*` set at `0.2.3-alpha.4`. Measured against the host's own copies — read out of the asar's `@deepseek-ai`
scope, not from npm — the host runs **cordis 4.0.5** and `dsh-llm`, `dsh-fs`, `dsh-subprocess`, `dsh-tools`,
`dsh-timeout`, `dsh-brand`, `dsh-system-prompt`, `dsh-working-directory`, `dsh-util-values` all at **`0.2.1-rc.5`**
(`dsh-error` is absent). And `0.2.1-rc.5` of all three lsp packages peers on **exactly that set**: cordis `~4.0.5` and
the `dsh-*` peers at `0.2.1-rc.5`. So the duplicate-instance risk is not inherent — it is a version-matching problem
with a known answer: **pin the three packages to `0.2.1-rc.5` and every peer resolves to the host's own instance.**
The `0.2.1-rc.x` line is the only published line whose peer set this host can accept.

The other half of the risk is already settled by the profile's own plugins: a profile-installed plugin **can** reach
the host's packages by bare specifier. `billion-context` imports `@deepseek-ai/dsh` and `@deepseek-ai/dsh-web-app`
directly (`dist/agent/dsh-native.js`, `dist/chunks/bili-KKNVCWT4.js`) and `graph-memory` imports
`@deepseek-ai/dsh-typert-protocol` (`dist/pro/remote-host.js`). Neither is installed into the profile's
`node_modules\@deepseek-ai` scope — that scope holds **nothing** — because the host's packages resolve from the app's
asar. So the seam the plugin would take would be the *host's* seam, provided the versions line up; the spike remains
worth running, but it is now a version check with a stated answer rather than an open unknown.

**What this adds to the evaluation.** Nothing in section 3, 4 or 6 changes: the stack still decides 0 of 15 decided
rules, a grammar still decides 15, and the verdict still stands. What changes is the cost of options B and C —
from "add a dependency" to "install three packages, compose them by hand against the host's instances, and install a
language server per language" — and the fact that the group is a *published, working* capability that this
deployment has simply never composed.

## 3 The measure: what the corpus's style rules actually need

The plugin's style measurement decides fifteen rules and names sixteen it leaves open
(`tools/code-style/rules.mjs`). Every decided rule is a statement about **a set of declarations in a file**:

| Rule | The clause it decides | What it needs |
| --- | --- | --- |
| python#15#1 | a `def` name is snake_case, a `class` name is PascalCase | the file's declarations |
| python#15#2 | a `def`/`class` name with two leading underscores and no dunder is flagged | the file's declarations |
| python#15#3 | the module carries a docstring; every public top-level `def` carries one | the file's declarations + visibility |
| typescript#15#1 | `function` names camelCase, `class`/`interface`/`type`/`enum` names PascalCase | the file's declarations |
| typescript#15#3 | an exported `function` carries a doc comment above it | the file's declarations + exportedness |
| java#15#1 | method names camelCase, type names PascalCase, `static final` names `UPPER_SNAKE_CASE` | declarations + kinds |
| java#15#2 | a method or field name containing `_` is flagged (`static final` exempt) | declarations + kinds |
| java#15#3 | a public method or public type carries a `/** … */` block above it | declarations + visibility |
| go#15#1 | an identifier holds no underscore; an exported one starts uppercase | the file's declarations |
| go#15#2 | the `package` clause's name is one lowercase word, no underscore, not `util` | the file's header only |
| go#15#3 | an exported `func`/`type`/`const`/`var` carries a doc comment whose first word is the identifier | declarations + exportedness + comments |
| go#15#5 | within one receiver type, every method names the receiver the same way | declarations + their receiver types |
| go#15#6 | a struct definition that embeds another type is flagged | declarations + kinds |
| rust#15#1 | `fn` names snake_case, type names CamelCase, `const`/`static` names `SCREAMING_SNAKE_CASE` | declarations + kinds |
| rust#15#3 | a `pub` item carries a `///` doc comment above it | declarations + visibility + comments |

Two facts fall out of that table, and they are the evaluation:

- **Every rule needs enumeration and kind, and none needs a type.** No decided rule mentions a type, a signature, a
  call site, a cross-file fact, or a value. The corpus's style rules are *syntactic*. A type checker and a symbol
  table would decide none of them that a grammar does not.
- **A grammar is exactly the right tier.** Python's `ast` module and tree-sitter both give declarations, kinds,
  visibility, comments and positions. The tool's current text scan gives approximations of the same facts; a
  grammar gives them exactly.

Now the sixteen open rules, with the reason the tool records for each (`rules.mjs:166-247`):

| Reason | Rules | What would lift it |
| --- | --- | --- |
| *"telling code from a comment needs the language's grammar"* | shared#3#66 | **a grammar front end** — this reason is exactly what a parser removes |
| *"as `shared#3#64` and `shared#3#66`"* | typescript#15#5, java#15#5, go#15#4 | half of it: a grammar removes the `#66` half, the "why" half (`#64`) no front end removes, so they stay open |
| *"which module-level bindings are constants is not decidable from the text"* | typescript#15#2 | a type checker's answer — the one place the seam's `hover` has an edge over a parser |
| *"a name's intent…" / "the why…" / "truth…" / "the failure modes…"* | shared#3#63, #64, #65, #67, python#15#4, typescript#15#4, rust#15#4 | judgement; no front end decides them, and the tool is right to leave them open |
| *"the formatter/linter's verdict is CI's"* | typescript#15#6, java#15#4, go#15#7, rust#15#2 | the tools themselves; the corpus gives the verdict to CI |

## 4 The scoring: the seam against the rules

| | the fifteen decided rules | the sixteen open rules |
| --- | --- | --- |
| the seam's four operations | **0** — see below | **1 at most** (typescript#15#2, and only with a TypeScript server running) |
| a grammar (Python `ast`, tree-sitter) | **15** — exactly the tier they need | removes the stated reason of **1** (shared#3#66) and half of **3** more |
| a full compiler / type checker | 15, no better than the grammar | 2 at most (typescript#15#2, and the truth/failure-mode rules stay open because they are judgements) |

**Why the seam decides zero decided rules.** Each rule is a statement about *every* declaration of a kind in a file
("a method or field name containing `_` is flagged", "within one receiver type, every method names the receiver the
same way"). The seam's request names one file, one position and one operation, and its result is the places of *that
symbol*. There is no document-symbol operation — the seam's own README defers symbols and call hierarchy — and no
diagnostics, which is where a language server would report "this declaration's name is wrong". So to ask the seam
about a rule, the tool would first have to know where the declarations are: that enumeration is the very thing the
rule is about. A provider *could* smuggle a file-wide answer through a `hover` payload, but the caller would still
have to name a position to ask at, so the enumeration would still be done by the tool, by hand, in text.

**What the seam is good for.** Answering a question about *one* named place: where is this defined, who else calls
it, what does it implement, what does the compiler say about it. That is the agent-facing job — a lane asking "what
does this symbol mean" — and it is a job the swarm plugin does not currently give its lanes at all.

## 5 The three ways forward, with their costs

**A. A grammar front end for the style tool (the style measurement's own need).**
Replace `tools/code-style/detectors.mjs`'s text scanning with a real parse per language: Python's `ast` (present:
the DSH runtime's own Python 3.12.14, and `ast.parse` works), tree-sitter WASM for the other four (`web-tree-sitter`
0.27.0 is already in this machine's npm cache; the grammars fetch from the registry, which works). Cost: the first
npm dependency in this plugin (or a Python subprocess, which adds a process per file and a language boundary), plus
one grammar per language. Effect: the fifteen decided rules become exact instead of approximated; shared#3#66 becomes
decidable; three more open rules lose half their reason.

**B. A native seam owned by the plugin, with a compiler-backed provider (the "customed compiler frontier" as an
agent capability).**
The plugin takes `@deepseek-ai/dsh-lsp` (110 lines), owns the seam instance, registers its *own* model-facing tool on
`ctx.tools` beside its four swarm tools, and backs it with a provider that answers the four operations from a
*compiler* rather than from a language server — Python `ast`/`symtable` first, then `javac` (present, JDK 17), then
`go/packages` and `rustc` and the TypeScript compiler API where they exist, saying "not measured" where they do not.
Cost: the plugin's first npm dependency, with `dsh-lsp`'s peer set (`@deepseek-ai/cordis`, `dsh-llm`, `dsh-brand`,
`dsh-invariants`) pinned to a prerelease line and resolved through a profile whose pnpm runs with
`autoInstallPeers: false` — a duplicate host instance of cordis or `dsh-llm` is the risk to spike first, not a detail.
Section 2.1 measures that spike's size: the peer set moves with the release line, and `0.2.1-rc.5` of all three
packages peers exactly on this host's own copies (cordis `4.0.5`; the `dsh-*` at `0.2.1-rc.5`), so the duplicate is
avoidable by version choice rather than inherent.
Effect: the lanes gain compiler-grade navigation, which they have no tool for today; the style measurement is not
improved by it (section 4).

**C. The stdio provider as shipped.**
Add `dsh-lsp-stdio` and configure language servers per language. Cost: every host must install the servers itself
(the group ships none; this host has none), and each query costs a `didOpen`/`didClose` round trip. Effect: the same
four point operations — it does not change section 4's scoring, because it is a different implementation of the same
contract.

## 6 The verdict

**The native LSP stack is the right tool for the frontier the user named — a lane's navigation — and the wrong tool
for the style measurement.** The corpus's fifteen decided rules are statements about sets of declarations; the seam's
contract carries no set-of-declarations answer and excludes the diagnostics a language server would report them
through. A grammar is the tier those rules live in, and the tool already knows where the rules come from.

If the goal stays "measure the code style of an implementation a lane wrote", the front end that serves it is A. If
the goal becomes "give the lanes a compiler's view of the code", the front end that serves it is B, and B is a new
round with a dependency spike of its own.

**Open decisions for the user** (the evaluation stops here; it does not choose):

1. Style front end: A, or B's compiler provider reused as A's front end, or neither.
2. Lane navigation: B, C, or neither — and if either, the peer-instance spike comes first.
3. The parked item from the last round: `loadCorpus()` reads only the five language files' §15, so the five shared
   rules (`shared#3#63`…`#67`) can never anchor and are reported as drift (`found: null`). The fix is to read
   `shared.md` §3 as well and add one gate check. It is one line of scope and is waiting.

## 7 What this evaluation does not prove

- That a plugin-owned seam instance works inside the host's cordis: not run, only read. The spike is a dependency
  install and one registration.
- That a compiler-backed provider answers the four operations well: no provider was written, and this host has
  Python and Java only.
- That the stdio provider misbehaves with a real server: no server was installed, so its config, pooling and
  transient-open paths were read, not exercised.
- That a grammar front end decides every one of the fifteen rules exactly: the scoring above is from the rules'
  `decides` clauses and the tiers' capabilities, not from a running parser over a corpus of implementations. A
  spike over the corpus's own example files would turn the score into measurements.
- That tree-sitter's grammars for Java, Go, TypeScript and Rust parse the corpus's examples cleanly — also a spike,
  not a finding.
