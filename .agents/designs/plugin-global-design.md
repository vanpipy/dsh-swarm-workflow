# Global design: six layers, one instrument each

Status: design of record, 2026-12-08 (round r8 consolidated it). Decides the shape of the whole plugin — the six
layers, the craft's three layers, the delivery mechanism, the capability's structure, and the gate — and the order
the changes land in. §0.1–§0.4 state what the plugin is, what it promises, how one request flows through it, and
when a change reaches the host; the rest of the document works from that.
Requirement of record: `.agents/requirements/global-design.md`.
Decision of record: `.agents/decisions/2026-12-08-the-global-design-of-the-plugin.md`.
Instrument: the plugin's own Code Health and Change Risk policy, `prompt-overlay.md` §7.0 and
`skills/swarm-engineering/swarm-engineering.md` §2.7.

**Amended 2026-12-09 (round G12, ledger row `global-design r17`): the health instrument is withdrawn.** The user
directed that `tools/health.mjs` be removed, and it is removed. The checks stay — they live in the gate
`test/module-coverage.test.mjs`, which measures the tree itself — and so do the recorded baselines in
`test/fixtures/health-baseline.json`. What goes with the instrument: the corpus byte count and its advisory cap of
72 403, the dependency-edge list, the shipped JavaScript line total, the rules and sections per craft file, and the
craft topics with no addressable rule. The corpus cap was advisory in G10 (ledger r13 records the corpus going 191
bytes over it), so no gate ever enforced it and nothing regressed by its loss. Every mention of the instrument below
is history from this date, except where a dated amendment says otherwise.

**Amended 2026-12-09 (round G13, ledger row `global-design r18`): the corpus benchmark is withdrawn and a style
measurement takes its place.** The user's instruction of this date withdrew the harness `tools/corpus-bench.mjs` and
everything that existed only to feed it: the gate `test/corpus-bench.test.mjs`, the pair file
`.agents/corpus-pairs.json`, its generator `.agents/tools/corpus-pairs.mjs`, and the `.gitattributes` stanza that pinned
the pair file byte for byte. What the plugin loses: the only instrument that measured *the corpus* against clauses.
The corpus is still the craft's text, and the craft's own gates still hold it true. What the plugin gains: a new
instrument, `tools/code-style/check.mjs` with its two modules `tools/code-style/rules.mjs` and
`tools/code-style/detectors.mjs`,
which measures *an implementation* against the corpus's own style rules — section 15 of the five language files — and
reports counts and places, no score and no grade. It decides fifteen rules, names the sixteen it leaves open, refuses
to measure (exit 2) when a rule it implements has moved in the corpus, and writes nothing; its gate is
`test/style-check.test.mjs`. Its design of record is `.agents/designs/g13-style-measurement.md` and its requirement set
is `.agents/requirements/g13-style-measurement.md`. The shipped set moves with it: the module-coverage baseline in
`test/fixtures/health-baseline.json` carries the three new modules and no longer carries the harness. Every mention of
the harness below is history from this date, except where a dated amendment says otherwise.

**Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*): the style measurement's
three modules are collected under one directory.** `tools/code-style/rules.mjs`, `tools/code-style/detectors.mjs` and
`tools/code-style/check.mjs` replace `tools/style-rules.mjs`, `tools/style-detectors.mjs` and `tools/style-check.mjs`; the
names inside the directory drop the `style-` prefix, because the directory carries the subject, the way
`tools/task-graph/` carries its own. The collection moves three files and changes no line of any of them: what the
plugin gains and loses in this round is unchanged, the gate is still `test/style-check.test.mjs`, and the module-coverage
baseline still carries the three modules — now under their new paths.

**Amended 2026-12-11 (the user's instruction, m13603 and m13690: *"I think we try to make a customed compiler
frontier, but stop and take a look @deepseek-ai/dsh-lsp-stdio first"*, then *"I just think we should use the native dsh
native tools, like the dsh lsp stdio, evaluate first"*): an evaluation of the native LSP stack as this plugin's front
end — no code changed, and nothing below changes because of it.** The evaluation is
`.agents/reports/lsp-frontier-evaluation.md`; the round is `global-design r19` in `.agents/ledger.md`. Its verdict:
the native stack (`@deepseek-ai/dsh-lsp`, `dsh-lsp-stdio`, `dsh-tool-lsp`) is the right tool for a *lane's navigation*
and the wrong tool for the *style measurement* — the corpus's fifteen decided rules are statements about sets of
declarations, and the seam's four point operations carry no set-of-declarations answer, so they decide 0 of 15; a
grammar decides all 15. The style measurement's front end, if it changes at all, changes to a grammar (option A in the
report); the "customed compiler frontier" as an agent capability is a different, later round (option B), and the
stdlib provider as shipped is option C. The measurement also records that the capability is **built and published but
never composed**: the installed DSH 44.7.0 carries no lsp package, no harness bundle depends on one, the profile
composes none, and this host has no language server — so "use the native tools" means three installs, a `servers`
table and a language server per language, not a flag. The style measurement's own text detectors stay exactly as they
are; their design of record still stands.

**Amended 2026-12-11 (round r20, the user's instruction m14028: *"I think we should follow the B because the base should
be from the a compiler, the clone has been done, please check D:\project\deepseek-harness to finish the config first"*):
option B becomes a real capability — a compiler-backed provider on the host's own LSP seam — and the host's side of it is
configured and measured.** The evaluation's option B said the plugin would *take* `@deepseek-ai/dsh-lsp` and own the seam
instance; the measurement corrected that shape. The plugin ships **zero npm dependencies** and cannot grow one here: a
`link:` dependency's own dependencies are never installed for it, and the host's resolver routes a bare import to the host's
copy only when the importer declares it as a peer. So the seam is **composed by the profile** and the plugin **consumes
the service**. What the plugin owns is the *provider* — the part that answers — and the model-facing tool that calls the
seam. The seam itself stays the host's, which is what keeps the duplicate-instance risk out of the design instead of
managing it. The configuration, landed and measured in the installed host: the seam is installed as
`@deepseek-ai/dsh-lsp@0.2.1-rc.5` (the only published line whose peer set matches this host's own — cordis 4.0.5 and the
`dsh-*` set at 0.2.1-rc.5), and it is composed by a **patch insert** in the profile's `cordis.patch.yml`, because the
package declares no `dsh.bundle` manifest and a name in `dsh.profile.bundles` composes nothing. Four facts were measured
in the running host, not assumed: the seam mounts from that insert; a consumer that waits with `ctx.inject(['lsp'], fiber)`
receives it **even when the seam mounts after it** (the deployment order: the plugin's own patch is a bundle layer, the
profile's patch layer comes later); `registerProvider` succeeds, which is only possible when the seam is bound to the
host's own Cordis instance — there is no second instance to reconcile; and the seam routes a query by the file's final
extension and releases the extension when the provider is disposed. The provider answers from a **compiler's** semantic
model (the Python front end's own `ast` and `symtable`), never from a text search, and it names the compiler it could not
find instead of guessing. The plugin's own behaviour changes only by gaining one tool (`swarm_lsp`) and, when the host has
no seam, by nothing at all: the plugin still activates and registers no LSP tool. **Nothing below changes because of
this**: the style measurement's front end is still a grammar, its detectors are untouched, and its design of record still
stands — the evaluation's verdict (the seam decides 0 of the 15 style rules) is untouched too. The round is
`global-design r20` in `.agents/ledger.md`; the requirement set is `.agents/requirements/lsp-compiler-provider.md`; the
report is `.agents/reports/lsp-compiler-provider.md`.

**Amended 2026-12-11 (round r21, the user's instruction m15619: *"there is jdk17, check. did we need add one more java
provider?"*, then the choice *"Build it now"*): the provider becomes a per-language registry, and Java joins it through javac's own
model — a second front end behind one registration, not a second seam and not a language server.** The closed r20 round was
not incomplete: R-LSP-3 names the Python interpreter's own `ast` and `symtable` as the source of the answers, and the r20
report records that round's limit in its own words — *any language other than Python*. What the user's question opened was a
different question, and it was measured before it was answered: this machine carries **JDK 17.0.19** (OpenLogic OpenJDK
17.0.19+10) at `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot` with `javac` and `java` on `PATH` and `JAVA_HOME` set; there
is no other JDK in the usual places, **no language server at all** (no `jdtls` on `PATH`, nothing under
`C:\Users\leroy\.dsh`), and **no JDK in the DSH runtime** — so the plugin cannot lean on the host for one. So javac's own
semantic model is the front end: `JavacTask`, `Trees` and `javax.lang.model.*` are reachable from a plain program with **no
`--add-modules` and no `--add-exports`** (`jdk.compiler` is a default root module), and a probe resolved an identifier to the
element `helper(int)` and its declaration through `Trees.getPath(element)`. That makes the shape of the design change in one
place and no other: the seam routes a query by the file's final extension and **forwards the language id it mapped**, so ONE
provider can claim `.py` → `python` and `.java` → `java` and dispatch on that id — the provider's id stops being the lie
`swarm-compiler-python` and becomes `swarm-compiler`. Each front end asks **its own compiler** and neither asks a language
server, and a text search may narrow the candidate files but never decides an answer: every candidate occurrence is resolved
by the compiler and only the compiler's resolutions are reported. The Java front end runs in **source-file mode** (`java
<File>.java`, which writes nothing), because the cache it would replace would save the in-memory compile of one small file —
41 ms of a query whose cost is a JVM start that varied from 138 ms to 1108 ms — and would cost the plugin a directory it owns,
an invalidation rule and a concurrency question; the request travels in the **arguments** and the answer comes back as one JSON
object on stdout, because Java has no JSON reader in its standard library and a hand-written one is a parser to maintain. A
missing JDK is **named, never guessed around**: the call fails with `LSP_COMPILER_UNAVAILABLE` naming the candidates it tried
and `DSH_JAVA_HOME`, because an empty answer reads as "there is nothing here", which is a claim the compiler never made.
**Nothing below changes because of this**: the style measurement's front end is still a grammar and its detectors are
untouched, the seam is still the host's and the plugin still consumes it, the Python front end and the Python path's answers
are unchanged, and a host without the seam still loses nothing. The round is `global-design r21` in `.agents/ledger.md`; the
requirement set is `.agents/requirements/lsp-java-provider.md`; the report is `.agents/reports/lsp-java-provider.md`; the
decision is `.agents/decisions/2026-12-11-the-provider-is-a-per-language-registry.md`.

**Amended 2026-12-11 (round r22, the user's instruction: add a Go front end to the plugin's LSP provider — the seam must answer `.go` questions from the Go compiler's own semantics, behind the same single registration, with the compiler's absence as a named refusal): Go joins the registry through the Go toolchain's own type checker — a third front end behind the same one registration, not a second seam and not a language server.** The r21 round was not incomplete: it closed its own scope, and what the instruction opened was a third language to measure before it was answered. This machine carries **Go 1.27.5** (`go version go1.27.5 windows/amd64`) at `C:\Program Files\Go\bin\go.exe`, with `GOROOT` at `C:\Program Files\Go` and `GOPATH` at `C:\Users\leroy\go`; there is **no Go toolchain in the DSH runtime**, and the DSH process's own `PATH` does not name the toolchain — but the machine's does: the registry's `HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment` ends `;C:\Program Files\Go\bin`, and the user's own `PATH` ends `%USERPROFILE%\go\bin`. That gap decides a shape: the toolchain's lookup ends with **the machine's own `PATH`, read from the registry**, because a process that was started before the toolchain was installed keeps the old one, and the process's `PATH` is a promise the machine may have broken. The **module cache is empty** — `C:\Users\leroy\go\pkg\mod` holds no `golang.org` and there is no `cache\download` at all — so `golang.org/x/tools/go/packages` is neither present nor fetchable offline, and the front end is therefore **standard library only**: `go/ast`, `go/parser`, `go/token`, `go/types`, `go/importer`, and the `go list -e -json -export -deps .` stream for the import graph. The repository is **not inside a Go module** (`go env GOMOD` answers `NUL`), so the front end is one file with no `go.mod` of its own, run in the toolchain's **file-list mode** (`go run go-semantics.go …`), which needs the toolchain and writes nothing into the workspace. The seam routes a query by the file's final extension and forwards the language id it mapped, so ONE provider now claims `.py` → `python`, `.java` → `java` and `.go` → `go` and dispatches on that id — the id is still `swarm-compiler`, and it is still one registration. Each front end asks **its own compiler** and none asks a language server; a text search may narrow the candidate files but never decides an answer, and Go's answer is the compiler's own binding: a field and a local that share a name are two objects, and the front end keeps them apart. A missing toolchain is **named, never guessed around**: the call fails with `LSP_COMPILER_UNAVAILABLE` naming `DSH_GO_HOME` and every candidate it tried, because an empty answer reads as "there is nothing here", which is a claim the compiler never made. **Nothing below changes because of this**: the style measurement's front end is still a grammar and its detectors are untouched, the seam is still the host's and the plugin still consumes it, the Python and Java front ends and their paths' answers are unchanged, and a host without the seam still loses nothing. The round is `global-design r22` in `.agents/ledger.md`; the requirement set is `.agents/requirements/lsp-go-provider.md`; the report is `.agents/reports/lsp-go-provider.md`.

**Amended 2026-12-12 (round r23, the user's instruction m19383: *"As we have the semantics provider, we can make the code
style tool go further base on provider, any way?"*, and the choice m19434: *"Run r23 in full"*): the style measurement asks
the compiler — one new operation, one contract, three implementations, and the oracle named in the report.** The
measurement that landed in G13 decides a corpus clause by looking at a LINE's shape. That is the right oracle for the
clauses about a line and the wrong one for the clauses about a DECLARATION: *"PascalCase for types"*, *"UPPER_SNAKE_CASE
for constants"*, *"a doc comment starts with the name it documents"*, *"the receiver name is the same on every method of a
type"* and *"delete commented-out code"* are statements about what a declaration IS, and a line's shape cannot say what a
declaration is — `max_port = 80` and `parsePort = DEFAULT_PORT` are the same shape and different facts. The compiler
already knows. So the provider gains ONE operation, `documentSymbols`, and the style tool asks it: the answer is one JSON
object carrying every symbol of the file with its kind, its type, its signature, the doc THE COMPILER ATTRIBUTES to it,
its scope, its flags and its receiver, and the comments the file carries with a judgement of whether each one is CODE.
**One contract, three implementations** — the Python front end (the AST and `symtable`), the Java front end (javac's own
tree and `Elements.getDocComment`) and the Go front end (`go/ast`, `go/doc`, `go/types`) each answer the SAME shape
themselves, and the provider passes an answer through unchanged after checking it; the tool never reaches a front end by
path. The client is IN-PROCESS and belongs to the provider module (`askCompiler`, `assertSymbolsAnswer`), so the tool
imports the provider rather than forking it, and the HOST's seam keeps its four operations untouched — this round adds
no fifth host tool. **Two passes, one finding per violation:** the text pass keeps what it decides (and stays the whole
measurement for TypeScript and Rust, which the seam does not serve), the compiler pass decides what the compiler decides,
and a violation both passes see is reported ONCE under the merge key `(ruleId, line)`.
The merge is per (file, clause): where the compiler decided a clause, its verdict is
the verdict and the text pass's finding for that clause in that file is dropped
there; where it did not, the text pass's findings stand. And the corpus's clauses
are read by what the compiler calls a declaration — a constant is judged as a
constant, a constructor is not judged by the naming clauses, the more specific
clause wins, the receiver clause points at ONE method and names the type, and the
doc clause fires only where a doc exists.. **The oracle is named, not implied:**
every finding carries `oracle` (`text` or `compiler`) and a `message` (the reason the compiler gives — which is how
`go#15#5` can name the TYPE it is about), and the report carries one `oracles` entry per language the measurement
covered. **A refusal is a fact about the measurement, not a crash:** the provider's named refusal becomes an entry in that language's `oracles` entry
(`oracle` "mixed" or "text") with its reason — the file the compiler refused and the
refusal itself — and the report still says what it did not measure and why; a file
the compiler refused was measured by the text pass, so it stays in `measured`. To make that half demonstrable, the
provider reads `DSH_COMPILER_PATH` when the environment carries it — present, even empty — and searches THAT PATH-like
list instead of the registry's, because the machine's own PATH cannot be taken away by an empty environment and a
measurement that cannot be shown to fail on a missing toolchain is not a measurement. **The comment-carries-code rule is
ONE rule in three languages:** the text without its markers, parsed in the language's program positions, and code only
when the parsed body holds a statement that is neither a bare name nor a bare
literal nor a bare marker (in Python a name annotated without a value — `TODO: fix` and`type: ignore`; in Go a label over a bare name — `TODO: fix` — are prose) — so `x = 1` and `return null` are
code, `hello` and `TODO` are prose, and a text that mixes prose and code does not parse and is prose. **The Go package is
the file's package:** a Go file's declarations come from the `.go` files in its own directory, because `go#15#5` is about a
TYPE and a type's methods may live in different files of one package — and the package's files are found by reading the
directory, not by asking the module to list them, because this repository is not inside a Go module (`go env GOMOD`
answers `NUL`) and a load that depends on the module would fail here for a reason that has nothing to do with the
operation. **What this does not change:** the corpus (no bullet is added, none reworded), the anchoring check (a bullet
that moved still stops the measurement), the delegated authorities (gofmt, clippy, prettier, doclint — *"the tool's
verdict is CI's"* is still open), TypeScript and Rust, and the host's own seam. The requirement set is
`.agents/requirements/style-semantic-provider.md`; the decision is
`.agents/decisions/2026-12-12-the-style-measurement-reads-the-compiler.md`; the report is
`.agents/reports/style-semantic-provider.md`; the round is `global-design r23` in `.agents/ledger.md`.

---

## 0. Why this document exists

The user asked for the global design to be redone against the plugin's own Code Health strategy. That is the
right instrument, because the plugin already ships the policy that tells a lane how to judge a change — and
ships no instrument that judges the plugin. The two are the same question at two scales: what is the health of
this code, how risky is the change, what evidence settles it.

So this design does four things: it states the measured baseline (§1), it assesses that baseline with the
shipped policy (§2), it names the target architecture and the ordered change plan with a risk rating, an
acceptance check and a post-change comparison for each round (§3–§6), and — first, because the rest works from
it — it states what the plugin is, what it promises, how one request flows through it, and when a change reaches
the host (§0.1–§0.4).

Every number below was measured in this repository on 2026-12-08. Nothing here is estimated.

### 0.1 What this plugin is

The plugin is the **method** and the **measurement** of a swarm, shipped into the host as a plugin. It owns no
orchestrator, no scheduler and no store: the host provides the agents, the delegated lanes, the shared board and
the worktrees, and the plugin makes those primitives behave like one disciplined operation.

| | Owner |
| --- | --- |
| The Coordinator/worker split, the briefing, the method, the craft | **this plugin** — `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/**` |
| What reaches a lane, and when | **this plugin** — `craft/craft-map.json`, `craft/inject.mjs`, the pre-step listener |
| The agents, the delegated lanes, the shared board, the worktrees | **the host** — `ctx.agents`, `ctx.subagents`, `ctx.agentTeams`, `ctx.worktrees` |
| The task graph | **this plugin** — derived per call from `.agents/**` and the board; never stored |
| Whether a change ships | **the gate** — `test/**` |

So the plugin is six layers over the host's swarm primitives (§3.1), and each layer has exactly one instrument.
The surface list — the two prompt views, the ten skills, the four tools, `/swarm` — is written for the user in
`README.md` ("What it adds"); this section states what the bundle is *for*, which that table does not.

### 0.2 The promises this plugin makes

Six promises. Each is stated somewhere today, in a file that is not the design; this is their one home, and each
names the instrument that holds it.

| # | The promise | Held by | Today |
| --- | --- | --- | --- |
| P1 | One policy, one source: the Code Health and Change Risk policy has one full text and one summary naming the same seven sub-steps. | `carrier-policy` (G3) | **not held** — the two wordings share zero long lines and no check compares them |
| P2 | The craft is host-neutral: no host token, no absolute path, no unshipped name. | `method`'s neutrality gates | held |
| P3 | The craft is true: no rule ships that is wrong against a stated authority. | `craft-truth` (G1) | **not held** — six wrong rules ship |
| P4 | The graph tool stores nothing and writes nothing; every answer carries its denominator and says whether it degraded. | `swarm-graph` | held — and the cache under `.agents/graph/` is written by the repo-side build command, never by the tool |
| P5 | The board is read through one authority path, and the answer names the board it read. | `swarm-graph`, `swarm-tools` | partly — `describeBoard` landed in r3; two provenance strings still say "live team board" (`derive.mjs:605`, `:966`), which G5 fixes |
| P6 | The delivery is bounded, per agent, once, and text that disagrees with the shipped file is refused, not served. | `craft-inject` | held |

A promise with no instrument is a slogan. The "Today" column is the list of what the plugin does not yet keep.

### 0.3 How one request flows

One turn of a lane, end to end. Every step names the layer that owns it and the instrument that watches it.

1. **The host assembles the prompt.** The plugin's section is rendered: the carrier decides whether this is the
   Coordinator view or a worker view, and the capability block lists the surfaces this host actually has
   (`index.js:723`, `:742`). *Carrier. `render-prompt`, `gating`, `verbatim`.*
2. **The craft is selected.** The pre-step listener reads the claimed messages, detects the languages and topics
   they name, asks the table for the sections that fit the budget, and renders a card (`index.js:350`, `:366`,
   `:383`, `:412`, `:443`; `craft/inject.mjs:141-255`). *Delivery. `craft-inject`.*
3. **The card is delivered as one user message.** The frame belongs to the plugin, the body is the shipped
   section verbatim, and a section whose title drifted is refused and the drift reported
   (`craft/inject.mjs:167-173`; the ledger at `:324-368` is per agent, so a lane is not starved because the
   Coordinator already received the same section). *Delivery. `craft-inject`.*
4. **The lane works** with the tools the host gave it — `swarm_task` for the board, `swarm_worktree` for its own
   checkout, `swarm_child` for its own lanes — and writes its records into `.agents/**`. *Host adapter and
   capability. `swarm-tools`, `client-registration`.*
5. **The graph re-derives** on the next call: requirement blocks, lane reports, decisions, the files they name,
   the live board — five questions answered with denominators (`index.js:1337` loads the derivation module).
   *Capability. `swarm-graph`.*
6. **The gate decides** whether the change ships: the suite is green, and every new check carries a red proof.
   *Gate.*

The loop is the plugin's product. A lane's records are the next lane's inputs, and the graph is the one place
that reads them all at once — which is why the corpus is `.agents/**` and not a database: a fresh clone has no graph
until it has records, and the tool says so rather than answering from an empty store.

### 0.4 What is shipped, and when a change reaches the host

Two clocks, and the difference decides which changes are cheap.

| Kind of change | When the host sees it | Cost |
| --- | --- | --- |
| Craft content (the nine craft files, the practices document, the table) | at the next read — the files are re-read per use, guarded by an mtime+size stamp (`index.js:307`) | none; no restart |
| Carrier text (`prompt-overlay.md`, `swarm-prompt.md`, `swarm-engineering.md`) | at the next prompt render | none; no restart |
| Shipped code (`index.js`, `craft/inject.mjs`, `tools/task-graph/**`) | **only after the host restarts** — the plugin module is imported once per host process (`index.js:1337`) | a GUI restart before the change is served |
| The corpus (`.agents/**`) | at the next graph derivation | none |

So a rule correction is a content change and lands with a commit; the delivery mechanism is a code change and
needs the host restarted before its effect can be observed. **Committed is not served** — which is why the rounds
are ordered by cost, and why a code round's acceptance is checked against a fresh CLI run rather than against the
running host.

## 1. The baseline

### 1.1 Size and shape

| Shipped module | Lines | Longest declaration |
| --- | --- | --- |
| `index.js` | 2234 | `buildSwarmToolDefinitions` 676 @1286 |
| `tools/task-graph/derive.mjs` | 1481 | `deriveGraph` 1143 @339 |
| `tools/task-graph/ops.mjs` | 1286 | `createOps` 961 @230 |
| `craft/inject.mjs` | 368 | `selectCards` 125 @141 |
| `client.js` | 148 | — |
| `tools/task-graph/build.mjs` | 122 | `printSummary` 33 @64 |
| `tools/task-graph/cli.mjs` | 105 | `main` 49 @57 |
| `tools/task-graph/index.mjs` | 61 | `hasSwarm` 18 @27 |

Shipped JavaScript: **5805 lines**. Test JavaScript: **6391 lines** (`test/` is 6391 lines including three
helpers under `test/lib/`). The gate is larger than the code it gates.

Three functions hold **2780 lines — 48% of the shipped JavaScript**. `deriveGraph` is 77% of its module and
`createOps` is 75% of its.

### 1.2 The dependency graph

There are **no external dependencies** — the bundle imports nothing outside itself, and `package.json` declares
`dependencies: {}` and `devDependencies: {}`. The internal graph is acyclic and one-way:

```
index.js ──► craft/inject.mjs
index.js ──► tools/task-graph/index.mjs ──► derive.mjs
                                            └─► ops.mjs ──► derive.mjs
tools/task-graph/cli.mjs ──► {index, derive, ops, build}.mjs
```

`derive.mjs` is the leaf. There are no cycles and no shared mutable module state; the one module-level cache
in `index.js` (`fileCache`, `capabilityCache`, lines 307/310) is deliberately time-boxed
(`CAPABILITY_TTL_MS = 5000`).

### 1.3 What the gate covers

Eleven suites, 807 checks, `node test/run.mjs`. By textual reference:

- `index.js` ← 11 test files; `prompt-overlay.md` ← 6; `swarm-prompt.md` ← 6; `swarm-engineering.md` ← 5;
  `shared.md` ← 5; each role file and each language file ← 4; `README.md` ← 3; `craft/craft-notice.md` ← 3;
  `craft/craft-map.json` ← 2; `craft/inject.mjs` ← 2; `tools/task-graph/index.mjs` ← 1;
  `tools/task-graph/derive.mjs` ← 1 (`method.test.mjs` only); `client.js` ← 1; `GRAPH-CAPABILITY.md` ← 1;
  `locale/zh.json` ← 1.

### 1.4 What the gate cannot see

- **`tools/task-graph/ops.mjs`, `build.mjs` and `cli.mjs` are named by no test file.** `ops.mjs` is exercised
  transitively through the barrel, but nothing names it; `build.mjs` and `cli.mjs` are not exercised at all.
  The consequence is not theoretical: `node tools/task-graph/cli.mjs --board <file> coverage` exits 1 with
  `unknown op: …/.agents/graph/board-snapshot.json (known ops: coverage, conflicts, critical_path, frontier,
  expansion)` — `parseArgs` (`cli.mjs:28-42`) reads every `--flag` without `=` as a boolean and pushes the next
  token into the positional list, so the file becomes the operation. The documented form `--board=<file>`
  (`cli.mjs:44-47`) works.
- **No check asks whether a rule is true.** The suite checks that each craft file *has* its sections, that the
  titles match the table, that the text is host-neutral, that the inventory is stated correctly. Nothing checks
  the content. Six wrong rules ship today (§1.5).
- **No static analysis, no formatter, no type check, no CI.** `package.json` declares one script, `test`.
  There is no `.github/workflows/`, no eslint/biome/prettier config, no tsconfig, no `.editorconfig`.
- **Two wordings of one policy.** `prompt-overlay.md` §7.0 (61 long lines) and `swarm-engineering.md` §2.7
  (35 long lines) share **zero** identical long lines. Nothing checks that they agree.
- **A design of record that no longer matches the artifact** — see T6.

### 1.5 The craft's content coverage

Measured across all nine craft files, case-insensitively, over 24 cross-language topics:

- **23 of 24 have no rule anywhere.** 16 have zero hits in all nine files (mutation testing, load/stress
  testing, SBOM, CVE scanning, semver, deprecation policy, API versioning, retry/backoff/jitter, rate
  limiting/quotas, circuit breaker/bulkhead, failure envelope, unicode normalisation, ReDoS/backtracking,
  feature flags, structured concurrency, batching). 7 appear only as an instance or a false positive and never
  as a rule (timeout/deadline — `go.md:109` is an instance, `typescript.md:202` is a trap; symlink — `rust.md:99`;
  TLS — `go.md:202`; pagination — the word "cursors" in `python.md:91`; property-based testing — the word
  "hypothesis" in `reviewer.md:43`; metrics/observability — `rust.md:195,197` and "observable" in `tester.md`;
  graceful shutdown — the phrase "Drain the output stream" in `java.md:109`).
- The single substantive coverage is **integer overflow**, in Rust only (`rust.md:122,163,209-210`); it is
  absent from the other four language files.
- Six rules are **wrong**, each verified by re-reading the file: `rust.md:38` ("`?` needs `E: Debug`", which
  contradicts `rust.md:78` — it needs `From`), `rust.md:211` (a canonicalize-and-prefix path check offered as
  safe, false on Windows, which is the host's platform), `go.md:86` (a close-error snippet that needs a named
  result), `go.md:65` ("sort the keys", unimplementable under the Go 1.23 floor `go.md:56` itself states),
  `java.md:106` (`exitValue()` throws when the child has not exited), `java.md:37` ("no nullness in the type
  system" — a Kotlin rule filed under Java, and in tension with `shared.md:272`).
- The five language files carry between 89 and 140 bullets; the thinnest sections in every file are
  §16 (dependencies), §10 (time) and §7 (resources); §19 (traps) is the largest everywhere. Per-file body
  sizes are 8852–11013 characters — no whole file fits one injection turn (the budget is 6000), but the five
  largest sections of any file (2719–3670 characters) do.
- The delivery table's vocabulary is **1:1 with the section shape**: twenty topics, each pointing at section
  numbers, twenty titles named per language. A rule added inside an existing section is reachable with no table
  change; a **new topic has no section number, so it has no addressable card** — the table cannot deliver what
  the sections do not have.

### 1.6 The pins that make a shape change expensive

A new craft file, a new section, or a new document family touches a fixed set of places:

| Pin | Location | What it fixes |
| --- | --- | --- |
| craft list | `index.js:82-92` `CRAFT_FILES` | the nine craft files and their skill names |
| skill names | `index.js:206-210` `fallbackSkillName` | `swarm-craft-<base>` per file |
| craft list + "nine" | `test/method.test.mjs` (CRAFT list, :10) | the file set and the count |
| section titles | `test/method.test.mjs:343-347` | each language file's 19 titles, in order |
| shared structure | `test/method.test.mjs` (:350-395) | shared.md §1-§5, three checks, twelve pieces |
| §0 contract | `test/method.test.mjs:480-494` | each craft file's §0 names `../shared.md` and a `§N` |
| neutrality | `test/method.test.mjs:505-570` | no host tokens, no absolute paths, no unshipped names |
| inventory | `test/method.test.mjs:583-599` | no stale counts in README or the craft files |
| README index | `test/method.test.mjs:746-761` | a README row per craft file naming every section |
| registration counts | `test/skill-stamp.test.mjs:158,197,210,223` | 10 / 20 / 30 / 40 re-registration counts |
| table shape | `test/craft-inject.test.mjs:95-164` | 5 languages, 19 numbered sections each, titles, budget |

Adding bullets **inside** an existing section costs nothing. Adding a file, a section, or a document family
costs the whole row above.

## 2. Code Health assessment (§7.1–7.3)

Code Health and Change Risk are kept apart: health is a property of the code as it is; risk is a property of a
proposed change.

### 2.1 Code Health — measured

| Dimension | Measurement | Reading |
| --- | --- | --- |
| Dependency structure | 0 external deps; internal graph acyclic and one-way; one time-boxed cache | **healthy** — the best dimension of this codebase |
| Test coverage of behaviour | 11 suites, 807 checks, 6391 test lines vs 5805 shipped lines; three shipped modules named by no test | **mixed** — the gate is large and mostly blind |
| Concentration | 3 functions hold 48% of shipped JS; `deriveGraph` 77% of its module, `createOps` 75% | **weak** — one function per module is the shape |
| Static analysis | none (no lint, format, type check, CI) | **weak** — the plugin has no instrument but the policy |
| Truth of the shipped prose | 6 wrong rules ship; the gate cannot see content | **weak** — and this is what the user hit |
| Duplication | `shared.md` §4 restates each language file's own rules (2716 chars) | **mixed** — a second place to go stale |
| Record fidelity | one design of record describes a table shape the code does not have | **weak** |
| Change surface | the capability module is imported once per host process (`index.js:1337`); the carrier and the craft are re-read per use | **mixed** — code changes need a host restart, content changes do not |

### 2.2 Change Risk — per area (§7.4)

| Area | Risk | Why |
| --- | --- | --- |
| Correcting a rule inside an existing section | **Low** | content only; no shape, no title, no test, no README change |
| Adding a section to a language file | **Medium** | breaks the title pin, the table's titles, the README index row, the inventory count |
| Adding a craft file / document family | **Medium** | the eleven pins of §1.6, plus the skill catalog count, plus the delivery logic |
| Splitting a mega-function | **Medium–High** | 1143 and 961 line functions; behaviour is the five answers, and the proof is a byte-identical comparison on a frozen corpus |
| Changing the CLI's argument parsing | **Low** | small, and a new test makes it falsifiable |
| Correcting the design-of-record drift | **Low** | documentation only |

Per §7.5, Low risk is done as focused work; Medium risk gets explicit interfaces, explicit file ownership and a
targeted regression check; Medium–High gets a behavioural baseline first, smaller sequential steps and a
human decision at the boundary. Nothing in this plan is High risk: no change touches the graph's semantics,
the host contract, or the corpus.

### 2.3 What is not measured

Reported as unknown, per §7.3: no cyclomatic complexity, no coverage percentage, no lint or type-check result,
no performance baseline, no mutation score, no bundle-size figure. This design does not invent them.

## 3. The target architecture

### 3.1 Six layers, one instrument each

| Layer | Files | What it does | Its instrument | Today |
| --- | --- | --- | --- | --- |
| Host adapter | `index.js`, `client.js`, `cordis.patch.yml`, `locale/` | knows the host; registers skills, tools, prompt | `skill-stamp`, `client-registration`, `capability-probe` | covered |
| Carrier | `prompt-overlay.md`, `swarm-prompt.md`, `swarm-engineering.md` | what the host is told | `render-prompt`, `gating`, `verbatim` | covered — but two wordings of one policy |
| Craft | the nine craft files | what a lane knows | `method` (shape, neutrality, inventory) | shape covered, **truth not covered** |
| Delivery | `craft/craft-map.json`, `craft/inject.mjs` | which craft reaches which lane, when | `craft-inject` | covered for the five language files only |
| Capability | `tools/task-graph/**` | the graph capability | `swarm-graph`, `swarm-tools` | two modules named by no test |
| Gate | `test/**` | what must be true before shipping | itself | no instrument for the plugin |

The target: every layer keeps or gains exactly one instrument, and each instrument can fail. Three gaps close
(T1, T3, T4), two layers gain a second document family (T2), the carrier's policy gets one source (T5), the
records get true (T6), the plugin gains a health instrument that reports counts (T7), and the craft gains a third
layer — worked examples, bounded and gated (T8).

**Amended 2026-12-09 (round G13, ledger row `global-design r18`): one instrument sits outside this table.**
`tools/code-style/check.mjs` measures an implementation against the corpus's own style rules — section 15 of the five
language files — and reports counts and places, no score and no grade. It measures no layer of this plugin: it
measures code the plugin does not ship, which is why it has no row here, and it replaces nothing in the table. The
instrument it succeeds measured the same question the hard way: the corpus benchmark (G11), withdrawn in this round,
ran a pilot's edits against the corpus's clauses inside a copied workspace. The style measurement decides a bounded
set of the corpus's style rules mechanically, one file at a time, without copying the corpus or running an agent, and
it names every rule it did not decide.

### 3.2 The craft's first two layers

The user's own proposal — language specification and official guidelines on one side, engineering best
practices on the other — is the right shape, and the measurements say exactly where the seam falls.

**Layer 1 — the language's own reading.** The five language files, unchanged shape: nineteen numbered
sections per file, one topic each. They keep what they are good at: the idioms, the version floors, the traps.
The depth they lack is added **inside the existing sections**, which costs no pin (§1.6).

**Layer 2 — the engineering practices that hold in every language.** A new document,
`skills/swarm-engineering/practices.md`, whose level-2 sections are the addressable practice topics. Thirteen
sections cover the twenty-three absent topics:

| § | Topic | Closes |
| --- | --- | --- |
| 1 | Deadlines and cancellation | timeout/deadline, graceful shutdown, cancellation safety |
| 2 | Retries, backoff and idempotence | retry/backoff/jitter |
| 3 | Rate limits, quotas, circuit breakers | rate limiting, bulkhead/circuit breaker |
| 4 | The shape of a failure | failure envelope |
| 5 | Structured concurrency | scoped lifetimes of concurrent work |
| 6 | Load, stress and soak | load/stress testing |
| 7 | Property-based and mutation testing | property-based testing, mutation testing |
| 8 | The supply chain | SBOM, CVE scanning, semver, deprecation policy |
| 9 | API evolution | API versioning, pagination, batching |
| 10 | Feature flags | feature flags |
| 11 | Observability | metrics and traces that answer a question |
| 12 | Input hardening | unicode normalisation, ReDoS, integer overflow |
| 13 | Transport and file safety | TLS verification, symlink/TOCTOU |

Each section carries the language-neutral rule, the check that proves it (the craft's own §2.1), and nothing
else. The per-language instantiation stays in the language file's matching section, so there is exactly one
place that says "in Python, this is `asyncio.timeout`".

**`shared.md` keeps its job** — the three checks (§2), the twelve pieces (§3), the other stacks (§4) — but §4
stops restating the language files. It becomes a pointer table: each paragraph names the language file and the
section. That removes a duplication class and a second place for a rule to go stale.

### 3.3 The delivery mechanism

The table gains a second document family so one topic can resolve to both the shared rule and the language's
idiom:

```
craft/craft-map.json
  languages: { python, java, go, typescript, rust }     (as today)
  practices: { file, core:[…], keywords:[…], titles:[…] } (new)
  topics:   { …, each topic may name a practice section … }
```

Selection order (as today, extended): an explicitly asked address wins, then a topic's practice section plus
the language's own section, then the language's core sections. The section budget becomes global across the
documents, and the char budget is spent in the same order. The drift guard is extended to the new document:
if a practice section is renamed, the card is refused and the drift is reported, exactly as a language section
is today.

`craft/inject.mjs` stays a pure module: the same exported functions, with one document family added and the
budget made global.

### 3.4 The capability layer

- **`cli.mjs`** — the parser accepts `--flag value` as well as `--flag=value` for value-taking flags, and
  fails loudly rather than treating a path as an operation. Its own suite.
- **`build.mjs`** — its own suite: what it writes, how it labels the cache, how it names the command that
  regenerates it.
- **`ops.mjs`** — `createOps` is split into one module per operation behind the unchanged `createOps` entry
  point, so the five answers' behaviour is unchanged by construction.
- **`derive.mjs`** — `deriveGraph` is split into rule modules behind the unchanged entry point.
- **`index.js`** — `buildSwarmToolDefinitions` is split into one module per tool, behind the unchanged
  `buildSwarmToolDefinitions`; `apply` is split into registration and wiring.
- The residual `"live team board (${board.capturedBy})"` provenance strings (`derive.mjs:605`, `:966`, and the
  wording at `:35, :183, :194, :225, :246, :253, :1450`) are corrected to name the board read that actually
  happened.

Each split is proved by a **byte-identical comparison of the five answers' JSON** on a frozen corpus before
and after. That is the same proof the graph's own design uses, and it is the only acceptance that fits a
1143-line function.

### 3.5 The gate

| New check | Fails when |
| --- | --- |
| `craft-truth` | a known-wrong rule reappears; a practice topic has no rule; a version floor is stated without a source |
| `craft-duplication` | `shared.md` §4 restates a language file's rule instead of pointing at it |
| `carrier-policy` | the overlay's and the skill's seven policy sub-steps disagree |
| `module-coverage` | a shipped module loses its test reference; a module exceeds its recorded line span or its longest function exceeds its recorded span |
| `task-graph-cli` | the documented flag form mis-parses; the space-separated form mis-parses |
| `task-graph-build` | the cache writer writes an unlabelled cache |
| `craft-examples` | a declared example is missing from its file or its section; an example block is undeclared; an example carries an unknown language tag, a placeholder, an unbalanced delimiter, or a rule id that resolves to no rule |

The health instrument (`tools/health.mjs`) was the report behind those checks: it printed module lines, longest
function spans, dependency edges, shipped modules without a test reference, craft topics without an addressable
rule, known-wrong rules still shipped, and a "not measured" line. **Counts, not scores** (§7.3). **Amended
2026-12-09 (round G12, ledger row `global-design r17`):** the instrument was removed on the user's instruction. The
report behind the checks is now the gate's own output — `test/module-coverage.test.mjs` states the method of every
number it prints in its header — and the counts the instrument printed beyond the gate's three clauses (the corpus
bytes and their cap, the dependency edges, the shipped line total, the sections and bullets per craft file, the
thinnest section per file, the topics without an addressable rule, the known-wrong-rule list) are no longer reported
anywhere.

### 3.6 The craft's third layer: worked examples

The craft teaches rules as one-liners. Measured across the five language files: **no fenced code block anywhere in
the corpus** — every snippet is an inline fragment inside a bullet (`subprocess.run([...], check=True,
capture_output=True, text=True)`). So the corpus carries no worked example of a whole function, a whole error path
or a whole comment, and the user's own two instances — how a comment is written, and what a dependency rule looks
like in practice — are exactly the two things it cannot show.

**The seam is the seam of the two layers.** The *policy* is language-neutral (a doc comment states the contract; a
dependency points inward), the *mechanism* is per language (a docstring, a `///` comment, a `//` comment), and the
*example* is per language only where the shape differs. Measured:

| What the user asked for | Where the policy lives today | What is missing |
| --- | --- | --- |
| How to write a comment | `shared.md` §3.12 (five bullets) and each language file's §15 (the mechanism) | the **example** |
| SOLID, concretely | nowhere — the 24-topic sweep finds no dependency-direction or substitutability topic in any of the nine craft files | the policy, the per-language realisation, the example |

So SOLID becomes a practice topic of its own — *dependency direction and substitutability* — the fourteenth section
of `practices.md`: the five principles as decisions rather than as acronyms (the consumer owns the interface; an
extension point instead of a switch; substitutability; a narrow interface; dependencies point inward). Each
language file names its realisation in one bullet (Go: the consumer owns the interface; Python: depend on the
`Protocol`, not the class; Java: an interface at the boundary, inheritance is not reuse; TypeScript: `import type`
and a narrow interface at the seam; Rust: the trait lives with the consumer), and **one** worked example per
language — the consumer-owned interface — not five principles per language.

**The caps that keep examples from becoming an encyclopedia.** At most six examples per language file, at most
fourteen lines each, one per rule family, each bound to a rule id. The caps the `craft-examples` gate enforces are
`test/craft-examples.test.mjs:96-101` — six per file, fourteen lines per example, 1 200 characters per example,
2 400 characters per file — and two of them moved on 2026-12-08, when every example began to describe its API.
An example costs at most the prose it replaces: the
corpus cap — the corpus grows by at most twenty per cent (the five files are 8852–11013 characters today) — is
**ADVISORY, demoted in round G10** (2026-12-09). It is a style metric with no mechanism behind it, and the SWE-CI
comparison found that style metrics and structure metrics disagree (MD:148 — 15 of 20 models beat the human oracle on
Pylint, all 20 lose on MI). The health instrument prints the corpus total, the cap and the delta; a round that
exceeds it records the breach and the reason, as G9 recorded its 191 bytes. The cap is not an acceptance clause of
any round. The **per-example caps stay enforced** — they bound one example, they are held by the `craft-examples`
gate, and they are not what the comparison questioned. An example for a topic that has no rule yet does not ship — so
examples come after G1 and G2, never before.

**Delivery: the rules ride the card, the examples are asked for.** Measured in `craft/inject.mjs:142-144, 217, 237`:
`maxSections` (5) and `maxChars` (6000) are **card-wide** — the selector keeps a running total and drops the
section that would exceed it. An example inside a section therefore spends the shared budget and silently costs the
card other sections. So an example is not part of the card: the address space already exists
(`<language>#<number>`), and an example is addressed by `<language>#<number>^`. The card stays the rule set; the
example arrives when the lane asks for it.

**The gate.** A `craft-examples` suite: every declared example exists in the named file and section, byte-identical,
and no block is undeclared; every example carries a known language tag, a rule id that resolves to a rule in the
same section, and a declared version floor; no example carries a placeholder token (`TODO`, `FIXME`, `your_`,
`foo`, `bar`); each example is at most 1200 characters and each file's examples total at most 2400. The parsers
this needs are new: `test/method.test.mjs:278-292` (`blocks`) and `:299` (`bullets`) are fence-unaware, so a fenced
block carrying a `##` line would be read as a heading and break the section-order pin, and a code line starting
with `- ` would be counted as a bullet. Either the parsers learn fences or the examples avoid those shapes; the
gate itself must be fence-aware either way.

**What the gate cannot prove.** It proves an example is well-formed and bound to a rule — it cannot prove the
example is *correct*, because this plugin ships zero dependencies and runs on Node, so Python, Java, Go and Rust
cannot be executed here. The honest instrument for correctness is a lane that re-verifies the examples against each
language's own documentation, recorded in the lane report. That is a periodic verification, not a CI.

## 4. The change plan

Seven rounds, ordered by what each one unblocks. Each names its risk (§7.4), the files it owns (§7.5), and the
check that accepts it.

### G1 — The craft text becomes true *(Low risk, content only)*

Owns: the five language files. Fixes the six wrong rules; deepens the thinnest sections (§16, §10, §7) with
the language-specific instantiation of the practice topics that belong there; adds the integer-overflow rule to
the four language files that lack it.

Accepts: the suite is green **with the same check count** (no structural claim changed); the new `craft-truth`
suite is green against the fixed text and **red against the pre-fix text** — both runs recorded, because a
check that cannot fail is theatre.

### G2 — The practices document and the second document family *(Medium risk)*

Owns: `skills/swarm-engineering/practices.md` (new), `craft/craft-map.json`, `craft/inject.mjs`, `index.js`
(`CRAFT_FILES`), `test/craft-inject.test.mjs`, `test/skill-stamp.test.mjs`, `test/method.test.mjs`, `README.md`.

The eleven pins of §1.6 are updated **in lockstep**, and the four registration literals move with the
registration count (10/20/30/40 → 11/21/31/41). The README's craft index gains a row for the new file naming
every one of its sections; the inventory count moves from nine to ten wherever it is stated.

Accepts: the suite is green with a higher check count; every topic in the table resolves in every document
(`craft-inject.test.mjs`'s "every section the topics point at exists" check, extended); a card's rendered size
stays inside the budget for every language; the delivery of a topic reaches both the practice section and the
language's section.

### G3 — One policy, one source *(Medium risk)*

Owns: `prompt-overlay.md` §7.0, `skills/swarm-engineering/swarm-engineering.md` §2.7, `shared.md` §4.

The overlay keeps the full text (the coordinator and the worker both read it). The skill's §2.7 becomes a
summary that names the same seven sub-steps and points at the overlay's §7.0; its tier depth (`### 2.7`,
`#### 2.7.1`) is preserved because the gate pins it. `shared.md` §4's paragraphs become pointers.

Accepts: the new `carrier-policy` check fails when the two texts' sub-step names diverge; `craft-duplication`
fails when §4 grows a paragraph that restates a language rule.

### G4 — The plugin measures itself *(Medium risk)*

Owns: `tools/health.mjs` (new — **removed 2026-12-09, round G12**), `test/module-coverage.test.mjs` (new),
`package.json` (one script — **removed 2026-12-09, round G12**).

The recorded baselines are the current measurements: module lines, longest function spans, the dependency edge
list, the shipped-module-to-test-reference map, the craft topic coverage, the known-wrong-rule list. The
thresholds are **recorded numbers, not invented scores** — the check fails when a number moves from its
recorded value, and the design says so in the gate's own header.

Accepts: the instrument runs and prints counts plus a "not measured" line; the check fails when a module loses
its test reference (proved by removing one and re-running). **Amended 2026-12-09 (round G12):** the first clause
is withdrawn with the instrument; the check that stands is the module-coverage gate's, which reads the tree itself
and fails when a module loses its test reference.

**Implemented as round G10** (2026-12-09, ledger row `global-design r15`), at the user's instruction and ahead of
G2 and G3 — see §4.1 for the override. G10 adds what the SWE-CI comparison found and this design of record did
not: the **standing behavioural contract** (the five answers' JSON held byte-identical on a frozen corpus on every
run, not proved by hand when a round remembers to) and the **"verified by execution" line** every round report
carries. The round's design and requirement set are `.agents/designs/g10-measure-the-plugin.md` and
`.agents/requirements/g10-measure-the-plugin.md`; the decision is
`.agents/decisions/2026-12-09-the-plugin-measures-itself.md`; the round report is
`.agents/reports/g10-round-report.md`.

### G5 — The capability's structure *(Medium–High risk)*

Owns: `tools/task-graph/**`, `index.js`'s tool-definition region, `test/swarm-graph.test.mjs`,
`test/task-graph-cli.test.mjs` (new), `test/task-graph-build.test.mjs` (new).

Ordered: first the CLI parser and its test, and `build.mjs` and its test (both Low, both close a gap the gate
cannot see today); then the three splits, each behind an unchanged entry point, each proved by a byte-identical
comparison of the five answers on the frozen corpus; then the residual provenance strings.

Accepts: the five answers' JSON is byte-identical before and after each split; the new suites are green; the
module-coverage check shows no shipped module without a test reference.

### G6 — The records tell the truth *(Low risk)*

Owns: `.agents/designs/runtime-craft-injection.md` (§4.1, §4.5, §5), `README.md`'s numbers, `.agents/ledger.md`,
this document and the decision record.

Accepts: the design's stated table shape and the shipped table agree field for field; the "until the Java rules
exist" sentence is gone; the ledger carries a row for every round with its evidence.

### G7 — The craft carries worked examples *(Medium risk)*

Owns: the five language files (the example blocks only), `craft/craft-map.json` (the example declarations),
`craft/inject.mjs` (the example address form), `test/craft-examples.test.mjs` (new), `test/method.test.mjs` (the
parsers learn fences, or the examples avoid the shapes that break them), `test/craft-inject.test.mjs` (the address
form).

At most six examples per language file, at most fourteen lines each, one per rule family, each bound to a rule id
that resolves in the same section, each with a declared version floor. The comment example lands in §15 of each
language file; the consumer-owned-interface example lands beside the new dependency-direction rule; the rest fill
the thinnest sections G1 deepened. No example ships for a topic that has no rule yet.

Accepts: the suite is green with a higher check count and the nineteen-section shape is unchanged (no pin of §1.6
moves — with one recorded exception: the craft files' markdown parsers must become fence-aware, or the examples must
avoid a heading-shaped line and a bullet-shaped line inside a block, and the round says which); `craft-examples`
fails when an example is removed from its file, when a block is left undeclared, when a placeholder appears, and
when a rule id resolves to nothing — each proved by doing it; a card's rendered size stays inside the 6000-character
budget for every language, and an example is delivered only when it is addressed.

### 4.1 Order and parallelism

G1 → G2 → G3 are sequential: the new document's content follows the corrected rules, and the table's shape
follows the document. G4 follows G2 and G3, because the instrument's baselines are the shape those rounds
settle. **The user overrode this order on 2026-12-09**: G4 landed as round G10, ahead of G2 and G3, so its recorded
baselines are today's tree and they MOVE when those rounds land — a red gate, then a recorded amendment.
G5 is independent of G1–G4 in its files (`tools/task-graph/**` and `index.js`'s tool region touch
nothing in `skills/**`, `craft/**` or the carrier) and can run in parallel with G2–G4 — but not with any other
change to `derive.mjs`, which nothing else in the plan touches. G6 is last, because it records what the others
did. G7 follows G1 and G2 — an example may only demonstrate a rule that exists and is true — and it touches the
same language files as G1, so it cannot run beside it. It is independent of G3, G4 and G5, whose files it does not
touch, and it could run beside those three.

## 5. Post-change comparison (§7.6)

The comparison is defined **before** the change, so that "health improved" is a claim about numbers and not a
feeling. Each number is re-measured after each round and recorded in the ledger row.

| Number | Baseline (2026-12-08) | Direction |
| --- | --- | --- |
| Shipped JavaScript lines | 5805 | may rise (new modules, new document) — not a defect |
| Longest function (lines) | 1143 (`deriveGraph`) | down |
| Functions holding >25% of a module | 3 | down |
| Shipped modules named by no test | 3 (`ops`, `build`, `cli`) | 0 |
| Longest identical-line-free policy copies | 2 | 1 |
| Craft topics with no addressable rule | 23 of 24 | 0 |
| Known-wrong rules still shipped | 6 | 0 |
| Craft documents addressable at runtime | 5 | 6 |
| Worked examples in the five language files | 0 | at most 6 per file, at most 2400 characters of examples per file |
| Examples declared in the delivery table | 0 | equal to the number of blocks, in both directions |
| Duplicated rule paragraphs in `shared.md` §4 | 6 language paragraphs | 0 |
| Design-of-record drift vs shipped shape | 1 | 0 |
| Suite size | 11 suites / 807 checks | up, and every new check has a red proof |

**Re-baselined 2026-12-09, by round G10.** The instrument measured today's tree, and the
2026-12-08 column does not reproduce at any commit under the method it names — so the
column is kept as history and the measured values are recorded beside it: **shipped
JavaScript lines 6651** across ten shipped modules (the tree held 6190 before the
instrument's own 461 lines were added), not 5805; **functions holding more than a quarter
of a module: 9**, not 3; **craft topics with no addressable rule: 0 of 24**, not 23 of 24
— G1 and the craft gate closed that gap; **shipped modules named by no test: 0**, not 3;
**the craft corpus 70 701 bytes** against the advisory 72 403. The recorded spans that
do reproduce are the ones the instrument reproduces: the longest function **1143**
(`deriveGraph`), `createOps` **961**, `index.js`'s longest function **676**. This table
is therefore re-measured from here on, and a number that moves goes red until the round
that moved it records the old value, the new value and the reason in
`test/fixtures/health-baseline.json` (`updatedBy`, `updatedAt`, `previous`).

Not measured, and not to be claimed: complexity, coverage percentage, performance, bundle size.

## 6. Acceptance (§7.7)

The design is accepted when: the seven rounds are done and each round's acceptance check passed; the comparison
table above has been re-measured and its numbers moved as stated; no known-wrong rule ships; no shipped module
is outside the gate; and the reports name what was not measured. The Code Health policy informs that judgement
— it does not replace it, and no round exists to make a metric look better.

**What the user gets when all seven rounds are done:** a plugin whose craft is true and reaches the lane with the
lane's own request, whose policy has one source, whose capability module sits inside the gate instead of beside
it, whose health is measured in counts rather than asserted, and whose craft carries worked examples — and every
one of those claims held by a check that was proved red before it was proved green. Nothing else changes: the
graph's semantics, the host contract and the corpus are untouched by this plan.

## 7. Not in this design

- **The canonical repository** (`D:\project\lazible-jcode\config`) is Stage 2 and out of scope. The plugin's
  craft copies are the working copies; the byte-identity clause of
  `.agents/decisions/2026-11-26-dsh-policy-adaptation.md` is already superseded by
  `.agents/decisions/2026-12-08-the-craft-is-injected-at-runtime.md`.
- **The graph capability's semantics.** The five answers, the corpus, the board edges and the derivation
  rules are not touched except by the three splits, which preserve behaviour byte for byte.
- **The pinned plugin defects KD-01…KD-06** and the W4 proof-bed re-baseline — the user's call on timing.
- **A host restart.** Any change to shipped code needs the GUI restarted before the served plugin reflects it;
  content changes do not (the craft files are read per use). The design does not change that.
