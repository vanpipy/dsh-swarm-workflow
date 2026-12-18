# Decision — the provider is a per-language registry, and each front end asks its own compiler

Date: 2026-12-11
Work item: `lsp-java-provider`
Status: decided by the coordinator on the user's instruction (m15619: *"there is
jdk17, check. did we need add one more java provider?"*, then *"Build it now"*
through the choice offered); the implementation is in the lanes named by
`task-68`, `task-69` and `task-70`.

## The question

The earlier decision (`.agents/decisions/2026-12-11-the-plugin-consumes-the-seam.md`,
point 4) chose the shape of the *answer*: the provider answers from a compiler's
semantic model, never from text, and Python came first. Its closing note said:
*"Python only, for now. `javac` (JDK 17), `go/packages`, `rustc` and the
TypeScript compiler API are later rounds."*

Two questions followed, and they are different questions:

1. **Was the closed round incomplete?** No. R-LSP-3 names the Python
   interpreter's own `ast` and `symtable` as the source of the answers, and the
   r20 report records the round's own limit — *any language other than Python*.
   A second language is a second front end, not a missing part of that round.
2. **Can the second front end exist, and in what shape?** With a JDK on the
   machine, yes — and without a language server, because javac's own semantic
   model (`com.sun.source.*`) is the engine the four operations ask about.

The options put to the user were: build the Java front end now as its own
round; reshape the provider to be multi-language before any second language
exists; or leave it. The user chose to build it now.

## The decision

1. **One provider, a per-language registry.** The plugin registers **one**
   provider on the seam, and that provider claims `.py` → `python` and `.java` →
   `java`. The seam routes a query by the file's final extension and forwards
   the language id it mapped, so the provider dispatches on that id. The
   provider's id is `swarm-compiler` — the old `swarm-compiler-python` was a
   lie the moment a second language arrived.
2. **Each front end asks its own compiler, and neither asks a language
   server.** Java's front end is javac's own model, reached through
   `JavacTask`/`Trees`/`javax.lang.model.*` — the `jdk.compiler` module is a
   default root module, so no `--add-modules` and no `--add-exports` are
   needed. A text search may narrow the *candidate files*; every candidate
   occurrence is resolved by the compiler, and only the compiler's resolutions
   are reported.
3. **The wire is argv in, JSON out.** The Java front end is one file run in
   source-file mode; the request travels in the arguments, because Java has no
   JSON reader in its standard library and a hand-written one would be a parser
   to maintain, and the answer travels back as one JSON object on stdout,
   because the answer's shape is small and fully ours. The Python front end
   keeps its JSON-on-stdin wire: the two front ends are separate programs
   behind one interface, and a shared wire is not worth a hand-written parser.
4. **The front end runs in source-file mode, not as a compiled cache.** The
   cache would save the in-memory compile of one small file — measured at
   41 ms of a query whose cost is dominated by the JVM's start — and would
   cost the plugin a directory it owns, an invalidation rule, and the question
   of what two concurrent queries do to each other. A plugin that writes
   nothing outside its own workspace has one fewer thing to be wrong.
5. **A missing compiler is named, never guessed around.** The JDK is resolved
   in the same spirit as the interpreter (`DSH_JAVA_HOME`, `JAVA_HOME`, then
   the names on `PATH`); when no JDK is found the call **fails** with
   `LSP_COMPILER_UNAVAILABLE`, naming what is missing and what was tried. An
   empty answer would read as "there is nothing here", which is a claim the
   compiler never made.

## What it costs, stated plainly

- **A query costs a JVM.** One `.java` query costs one JVM start and one
  javac task: 716 ms / 1682 ms / 739 ms across three runs, with the work
  inside the program at 41 ms. The JVM's start alone varied from 138 ms to
  1108 ms, so the number is a range, not a figure. The Python front end, which
  starts a process it does not have to start, is cheaper.
- **The JDK is the machine's, not the host's.** The DSH runtime ships `node`,
  `pnpm` and `python` — no JDK — so a host without a JDK gets a named refusal
  and no Java answer, and a `.java` question is not answered from a text
  search to paper over the gap.
- **The seam's conflict rules now bind both languages together.** The seam
  reserves an id and its extensions atomically, so one provider claiming two
  extensions means a conflict on either of them is a conflict of the whole
  registration. That is the seam's design, not a choice this round made, and it
  is one more reason the provider stays one.

## What this decision does not do

- It does not add a language server to this host, and it does not need one.
- It does not add a third language. `go/packages`, `rustc` and the TypeScript
  compiler API remain later rounds, and each has to earn its place against the
  same rule: the answer must come from the compiler, and a missing compiler
  must be named.
- It does not change the Python front end, the Python path's answers, or the
  seam's shape. The seam is still the host's.
- It does not change the style measurement. That front end is still a grammar.

## The evidence

- The census: JDK 17.0.19 (OpenLogic OpenJDK 17.0.19+10) at
  `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot`, `javac` and `java` on
  `PATH`, `JAVA_HOME` set; no other JDK in the usual places; no `jdtls` and no
  language server anywhere under `C:\Users\leroy\.dsh`; no JDK in the DSH
  runtime.
- The probe (throwaway, deleted): javac's model is reachable with no module
  flags — an identifier at line 7 resolved to the element `helper(int)`, and
  `Trees.getPath(element)` returned the declaration at line 2, column 5; the
  three timings above; the 41 ms of in-program work; source-file mode writing
  nothing.
- The seam, read for this round: the installed
  `@deepseek-ai/dsh-lsp@0.2.1-rc.5` `lib/index.js` (110 lines) routes by the
  file's final extension and forwards the mapped `languageId` into
  `provider.query({...request, languageId}, signal)` — which is what makes one
  provider for two languages possible at all.
