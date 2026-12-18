# Requirements — the Java front end for the LSP seam (work item: `lsp-java-provider`)

Work item: the plugin's compiler-backed LSP provider gains a second front end. The
seam is already mounted and the Python front end is landed and measured (round
`global-design r20` — `.agents/reports/lsp-compiler-provider.md`, the ledger's r20
row). This round adds **Java**: a `.java` file answered from javac's own semantic
model, through the same seam, through the same model-facing tool.

The machine this round was measured on carries a JDK: `C:\Program
Files\OpenLogic\jdk-17.0.19.10-hotspot` (`javac 17.0.19`, `java` 17.0.19,
`JAVA_HOME` set). No Java language server is installed, and none is needed — the
front end asks the compiler itself.

## The facts this round rests on (measured, not assumed)

- **javac's semantic model is reachable from a plain program.** `ToolProvider
  .getSystemJavaCompiler()` returns the compiler, and `com.sun.source.*`
  (`JavacTask`, `Trees`, `SourcePositions`) and `javax.lang.model.*` resolve with
  no `--add-modules` and no `--add-exports`: `jdk.compiler` is a default root
  module. Measured on 2026-12-11 with a throwaway probe: the compiler was
  present, an identifier at line 7 resolved to the element `helper(int)`, and
  `Trees.getPath(element)` returned the declaration at line 2, column 5.
- **The compiler's model answers Java the way Python's answers Python.** A
  field shadowed by a local, an overload chosen by the argument types, a method
  inherited from a superclass, a static import: javac resolved all of them from
  the symbol table, where a text search would have found every occurrence of
  the name.
- **The cost is a JVM, not a language server.** One query costs one JVM start
  and one javac task: 716 ms / 1682 ms / 739 ms of wall clock across three
  runs, with the work inside the program measured at 41 ms. The JVM's start
  alone varied from 138 ms to 1108 ms across runs, so the measurement is
  reported as a range.
- **Source-file mode costs nothing to set up.** `java <File>.java` compiles the
  program in memory and runs it (JDK 11 and later). It writes nothing: no
  cache directory, no class files, no invalidation, no concurrency. This is why
  the front end runs this way and not as a prebuilt jar or a compiled cache.

## R-JAVA-1 — the provider claims `.java` on the same seam

The plugin registers **one** provider on the seam, and that provider claims
both `.py` → `python` and `.java` → `java`. The seam routes a query by the
file's final extension and hands the provider the language id it mapped, so
the provider dispatches on that id: a `.java` query reaches the Java front end
and a `.py` query reaches the Python front end, through one registration.

- check: the plugin's own suite drives the registration against a fake seam and
  asserts (a) exactly one registration, (b) the provider claims both extensions
  with their language ids, (c) the seam routes a `.java` query to the provider
  with the language id `java`, and (d) a `.py` query still reaches the Python
  front end.
- source: the seam's routing in
  `D:\project\deepseek-harness\packages\lsp\lsp\src\types.ts` and `index.ts`
  (the `languageId` the seam forwards), the provider contract in
  `.agents/requirements/lsp-compiler-provider.md` (R-LSP-1).

## R-JAVA-2 — the answers come from javac, not from a text search

The Java front end answers the four operations from javac's semantic model. It
resolves the element under the cursor with `Trees.getElement` and its
declaration with `Trees.getPath`; where a name is bound, shadowed, overloaded,
inherited or statically imported, the answer is the compiler's.

A text search may narrow the **candidate files** — the workspace's `.java`
files whose text contains the name — because javac can only resolve a symbol
whose declaration was parsed into the same task. The search never decides the
answer: every candidate occurrence is resolved by the compiler, and only the
compiler's resolutions are reported. A name that the compiler does not resolve
is not reported, however often the text contains it.

- check: a fixture where a textual search and the compiler disagree — a field
  shadowed by a local of the same name, an overload distinguished only by its
  argument types, a method inherited from a superclass, a statically imported
  member — the suite asserts the provider's answer is the compiler's, and the
  fixture is chosen so the textual answer would differ.
- source: R-LSP-3 of `.agents/requirements/lsp-compiler-provider.md`, the
  operation semantics in `D:\project\deepseek-harness\packages\lsp\lsp\README.md`.

## R-JAVA-3 — the tool speaks the model's coordinates and the seam's failures

The model-facing tool takes one-based line and character coordinates and the
seam's wire positions are zero-based UTF-16. The conversion has exactly one
home: the tool turns the model's coordinates into the seam's before the query
leaves the plugin, and the front end receives the seam's zero-based position
exactly as the Python front end does — it adds one only where javac's own line
map is one-based, and the answer never depends on which convention the caller
used. A failure surfaces a code
(`LSP_UNAVAILABLE`, `LSP_INVALID_PROVIDER`, `LSP_CONFLICT`,
`LSP_COMPILER_UNAVAILABLE`, `LSP_COMPILER_FAILED`, `LSP_COMPILER_ERROR`) rather
than an invented message, and a `.java` file that the front end cannot read is
never answered from the text.

- check: the suite calls the tool with one-based coordinates on a `.java`
  fixture and asserts the answer is the compiler's; a second check makes the
  front end fail and asserts the tool's message names the code.
- source: R-LSP-4 of `.agents/requirements/lsp-compiler-provider.md`.

## R-JAVA-4 — the provider never guesses

When no JDK is on the machine the provider refuses with
`LSP_COMPILER_UNAVAILABLE` and names what is missing (the candidates it tried
and the setting to set, `DSH_JAVA_HOME`) — it does not answer with an empty
list, because an empty list reads as "there is nothing here", which is a claim
the compiler never made. When the compiler is there and the cursor is on
nothing the compiler can resolve, the answer is the true one: no locations.

- check: the suite offers the provider an **empty candidate list** (the
  question asked on every machine, exactly) and asserts the refusal names the
  missing JDK and claims no location; a second check asks about a position
  with no name and asserts the answer is empty, not a guess.
- source: R-LSP-5 and its Amendment 1 of `.agents/requirements/lsp-compiler-provider.md`.

## R-JAVA-5 — a host without the seam loses nothing

On a host that does not expose the `lsp` service, the plugin still activates:
its other tools, its prompt sections and its command are unaffected, and no
LSP tool is registered. The provider's new shape does not change this.

- check: the suite mounts the plugin's `apply(ctx)` against a context without
  `lsp` and asserts the plugin's other registrations still happen and that no
  LSP tool was registered.
- source: R-LSP-2 of `.agents/requirements/lsp-compiler-provider.md`.

## R-JAVA-6 — the suite proves it and can fail

The plugin's own suite (`node test/run.mjs`) passes with the new checks
included, and the new checks can fail: a deliberately wrong expectation against
the same fixture fails the suite. The report states which expectation was
deliberately broken to prove the check discriminates.

- check: the suite run passes; and the report states which expectation was
  deliberately broken to prove the check discriminates.
- source: the plugin's test runner, `test/run.mjs`.

## The wire between the plugin and the Java front end

The front end is a single-file Java program, `tools/lsp/java-semantics/
JavaSemantics.java`, run in source-file mode: `java <that file> <arguments>`.
The request travels in the arguments, because Java has no JSON reader in its
standard library and a hand-written one would be a parser to maintain; the
answer travels back as one JSON object on stdout, because the plugin's seam
shape is JSON and the answer's shape is small and fully ours.

- the arguments, in order: the operation, the file's path, the line (zero-based),
  the character (zero-based, UTF-16 code units), the workspace root (may be
  empty);
- the answer: `{"kind":"locations","locations":[{"path":"…","range":{…}}]}`,
  `{"kind":"hover","hover":{"contents":"…","range":{…}}}`,
  `{"kind":"hover","hover":null}`, or `{"error":"…"}`;
- the answer is written as ASCII bytes, so the console's own encoding cannot
  mangle it, exactly as the Python front end does;
- a crash still answers in words: the front end catches its own failures and
  answers `{"error":"…"}`; a failure it cannot catch exits non-zero and the
  plugin names the failure `LSP_COMPILER_FAILED`.

## The amendments to this file

* **Amendment 1 (2026-12-11, on the lead's own measurement, before the front
  end was written).** The front end runs in **source-file mode** rather than as
  a compiled class in a cache directory. The cache would save the in-memory
  compile of one small file — measured at 41 ms of the query's cost — and would
  cost the plugin a directory it owns, an invalidation rule, and the question
  of what happens when two queries compile at once. The query's cost is
  dominated by the JVM's start, which the cache does not touch. Source-file
  mode writes nothing, and a plugin that writes nothing outside its own
  workspace has one fewer thing to be wrong.
* **Amendment 2 (2026-12-11, the lead's clarification, before the lanes were
  dispatched).** R-JAVA-3 said the front end "converts between" the model's
  one-based coordinates and the seam's zero-based ones, which left the
  conversion with two possible homes — and a front end that added one to a
  position the plugin had already made zero-based would answer one line off,
  silently, on every query. The amendment fixes the home: the tool converts
  the model's coordinates once, the front end receives zero-based positions
  exactly the way the Python front end already receives them, and javac's
  one-based line map is the only place a one is added.
* **Amendment 3 (2026-12-11, the lead's own reading of the landed front end).**
  R-JAVA-2's rule — a text search may only narrow the candidate files — is a
  rule about **meaning**, and the landed front end needs the text for one more
  thing: javac exposes no position for a declaration's *name*, because the name
  is not a node in the tree. The front end therefore finds the name's
  characters in the text, after the compiler's own declaration extent, and
  confirms that the text says what the compiler says is there
  (`nameRange`, `tools/lsp/java-semantics/JavaSemantics.java:476-504`). The
  meaning is always the compiler's: the element under the cursor, its
  declaration, its implementations and its references all come from `Trees` and
  `Elements`. The text may narrow a candidate and may place a name inside a
  declaration the compiler named; it may never decide what a name means.
* **Amendment 4 (2026-12-11, the lead's measurement against the deployed
  seam).** The workspace root travels in the **request**, not in the factory's
  options: `tools/lsp/index.mjs:546` reads `request.workspaceRoot`, because the
  root belongs to the question, not to the provider — one provider answers
  questions in different workspaces. A caller that offers a root only as a
  factory option gets an answer with no root, and the front end then searches
  only the requested file, which it says in a note ("no workspace root was
  given; only the requested file was searched"). The tool puts the root in the
  request (`index.js:2131-2139`), so production has it.
* **Amendment 5 (2026-12-11, the lead's own reading of the landed suite).**
  R-JAVA-4's check line says the suite "offers an empty candidate list and
  asserts the refusal names the missing JDK and claims no location". An empty
  candidate list cannot name what was tried — the refusal's "Tried: …" would be
  empty, which is exactly the failure the requirement wants to rule out. The
  suite therefore offers a candidate that is **not there** (the path
  `swarm-lsp-no-such-jdk`), so the refusal is asked the way a machine with no
  JDK really asks it: the list is not empty, the compiler is not found, and the
  refusal names both the setting to change and the candidates that were tried.
  The check that replaces the one it names is **stricter**: it holds on a
  machine that has a JDK, and it fails if the refusal's list is ever empty.

## Out of scope for this work item

- A Java language server (`jdtls`) — the compiler's own model is the front
  end, and a language server would be a second, heavier dependency for the
  same four operations.
- Kotlin, Scala, TypeScript or any other language — each is another front end,
  another round.
- The prompt advertisement of the tool — `prompt-overlay.md` carries the global
  execution policy the plugin injects, not a list of tools, so there is nothing
  there to advertise `swarm_lsp` in; if a tool section ever grows there, that is
  a separate change.
- Any change to the desktop profile (`C:\Users\leroy\.dsh\profiles\desktop`).
