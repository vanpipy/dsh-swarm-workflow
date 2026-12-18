# The report — the Java front end for the LSP seam (round `global-design r21`)

Work item: `lsp-java-provider`. The requirement set is
`.agents/requirements/lsp-java-provider.md` (R-JAVA-1 … R-JAVA-6, Amendment 1,
Amendment 2). This report records what was decided, what was measured, what
landed, what was verified and what was not.

## 1. The instruction and the choice

The round was opened by the user's own question, asked after the r20 round had
been closed and pushed: *there is jdk17, check. did we need add one more java
provider?*

The answer to "did we need" was **no**, and the record of that answer is
already in the tree. R-LSP-3 (`.agents/requirements/lsp-compiler-provider.md:49-52`)
names the Python interpreter's own `ast` and `symtable` as the source of the
answers, and §6 of the r20 report (`.agents/reports/lsp-compiler-provider.md:484`)
records the round's limit in the round's own words: *any language other than
Python*. A second language is a second front end, not a missing part of a
closed round, and nothing in r20 was owed to the user beyond its own
requirements.

But the answer to "can we" was **yes**, and it was measured rather than
assumed: a JDK is on this machine, and javac's own semantic model
(`com.sun.source.*`, the `jdk.compiler` module) is exactly the kind of source
R-LSP-3 asked the Python front end to use. No language server is needed, because
the compiler is the language server's engine and the four operations the seam
exposes are all questions about a symbol table.

So the user was asked to choose, and chose the first option: **build it now, as
r21**. The other options on the table were to reshape the provider to be
multi-language before any second language existed, and to leave the question
open. The choice made r21 its own work item with its own requirement set, its
own red proofs, its own report and its own commit — not a bolt-on to r20.

## 2. The machine's Java, as measured

The census (2026-12-11) is a measurement, not a recollection:

- **JDK 17 is installed**: `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot`
  (OpenLogic OpenJDK 17.0.19+10), `javac 17.0.19` and `java` 17.0.19 both on
  `PATH`, and `JAVA_HOME` set to that directory.
- **There is no other JDK.** `C:\Program Files\{Java,Eclipse Adoptium,
  Microsoft,Zulu,Amazon Corretto,BellSoft,JetBrains}` hold none; neither
  `C:\Users\leroy\.jdks` nor a scoop installation holds one; there are no
  `HKLM:\SOFTWARE\JavaSoft` registry keys.
- **There is no Java language server.** No `jdtls` on `PATH`, and no `jdt` or
  `eclipse` directory anywhere under `C:\Users\leroy\.dsh` (searched to depth
  4). None is needed: the front end asks the compiler, not a server.
- **The DSH runtime itself ships no JDK** — `node`, `pnpm` and `python` only.
  So the plugin cannot lean on the host's runtime for Java; it must find a JDK
  on the machine, or refuse.

One PowerShell quirk is worth recording because it looks like a broken JDK and
is not: `java -version` writes to **stderr**, so `& java -version 2>&1 |
Out-String` printed an empty string. The version appeared only when the
absolute path was used. The JDK was fine; the pipeline ate the stream.

## 3. The front end's shape, measured on this JDK

A throwaway probe (written, run, deleted) settled the questions that decide
the design, on this machine, with this JDK:

- **javac's semantic model is reachable from a plain program.**
  `ToolProvider.getSystemJavaCompiler()` returns the compiler, and
  `JavacTask`, `Trees`, `SourcePositions` and `javax.lang.model.*` resolve with
  **no `--add-modules` and no `--add-exports`** — `jdk.compiler` is a default
  root module of the JDK's own image. The probe resolved an identifier at line
  7 to the element `helper(int)` and `Trees.getPath(element)` returned the
  declaration at line 2, column 5.
- **The compiler answers the way the seam asks.** A field shadowed by a local,
  an overload chosen by the argument types, a method inherited from a
  superclass, a statically imported member: javac resolved each from the
  symbol table. A text search would have found every occurrence of the name
  instead, which is why R-JAVA-2 exists and why the fixture is built so the
  textual answer differs from the compiler's.
- **The cost is a JVM, not a language server.** One query costs one JVM start
  and one javac task: **716 ms / 1682 ms / 739 ms** of wall clock across three
  runs, with the work *inside* the program measured at **41 ms**. The JVM's
  start alone varied from **138 ms to 1108 ms** across runs, so the cost is
  reported as a range, not a number.
- **Source-file mode costs nothing to set up.** `java <File>.java` compiles the
  program in memory and runs it (JDK 11 and later). It writes nothing: no cache
  directory, no class files, no invalidation rule, no concurrency question.

That last measurement is why the front end runs in source-file mode and not as
a prebuilt jar or a compiled cache (Amendment 1): the cache would save the
in-memory compile of one small file — 41 ms of a query whose cost is dominated
by the JVM's start — and would cost the plugin a directory it owns, an
invalidation rule and the question of what two concurrent queries do to each
other. A plugin that writes nothing outside its own workspace has one fewer
thing to be wrong.

### 3.1 The seam this front end answers through

The seam is not the plugin's own: it is `@deepseek-ai/dsh-lsp` 0.2.1-rc.5, the
package installed in this host's desktop profile. Its `lib/index.js` (110 lines)
was read for this round, and it is the authority on three things:

- **Routing is by the file's final extension**, and the seam forwards the
  **language id** it mapped to the provider: `route.provider.query({...request,
  languageId}, signal)`. One provider may therefore claim several extensions
  and dispatch on the id — the seam does not care how many languages a provider
  speaks.
- **The registration is atomic and validated before it mutates**: an empty id,
  no extensions, a malformed extension, an empty language id, the same
  extension twice, or an extension another provider already handles are all
  refused (`LSP_INVALID_PROVIDER` / `LSP_CONFLICT`) and publish nothing; the
  disposer releases the id and every extension it reserved together.
- **The failures are a taxonomy, not prose**: `LSP_INVALID_PROVIDER`,
  `LSP_CONFLICT`, `LSP_UNAVAILABLE`, `LSP_MALFORMED_RESPONSE` and the
  plugin's own compiler codes. The seam exposes exactly the four operations
  and no JSON-RPC escape hatch.

## 4. The code that landed

Three files carry the round's new behaviour — the Java front end, the Node
provider that dispatches to it, and the tool's wiring — and the suite that
proves them grew an arm. The front end is the lane's, the provider is the
lane's, the seam's copy is the host's.

**The shape the two front ends share.** A follow-up on the user's instruction
gave the Python front end the Java front end's shape: each analyzer now stands
in a directory of its own — `tools/lsp/python-semantics/python-semantics.py` and
`tools/lsp/java-semantics/JavaSemantics.java` — and the provider names each one
by its own constant (`tools/lsp/index.mjs:57` and `:60`). The analyzer's file
moved; its behaviour did not move with it, and §5.6 is the check that says so.

### 4.1 The analyzer — `tools/lsp/java-semantics/JavaSemantics.java`

One public class, 806 lines, Java 17, and nothing but the JDK's own compiler
API: `com.sun.source.*`, `javax.lang.model.*`, `java.nio.file.*`. There is no
third-party jar, no language server, and no server to start — the compiler is
the engine.

**The wire.** `java <this file> <operation> <filePath> <line> <character>
<workspaceRoot>`, positional, no flags. The operation is one of
`goToDefinition`, `findReferences`, `goToImplementation`, `hover`; a question
that is not one of these is refused *before* the file is read (`:101`). The
line and the character are zero-based, and the workspace root may be empty. A
relative path with no root is refused by name ("filePath is relative and no
workspace root was given") rather than resolved against the process's working
directory (`:121-160`).

**The answer.** Exactly one JSON object on stdout, as ASCII bytes, with no
trailing newline — `{"kind":"locations","locations":[{"path":"…","range":{…}}]}`,
or `{"kind":"hover","hover":{"contents":"…","range":{…}}}`, or
`{"kind":"hover","hover":null}` (the true empty answer), or `{"error":"…"}`. A
caught failure answers `{"error":"…"}` and exits 0; an uncaught one exits
non-zero and the provider names it `LSP_COMPILER_FAILED`. Every character
above the ASCII range is escaped (`:782-804`), so the answer survives a pipe
that is not UTF-8.

**Where the answers come from.** The symbol under the cursor is the compiler's:
`trees.getElement(cursorPath)` (`:216-236`). Its declaration is
`trees.getPath(element)` (`:317-329`). Its implementations are the methods
whose element `elements.overrides(overrider, method, owner)` holds (`:368-401`).
Its references are the declaration plus every identifier and member-select
whose `trees.getElement(path)` is **the same element** (`:335-362`) — which is
why the field `counter` and the local `counter` that shadows it are two
disjoint sets, and why a text search's seven hits are not the answer.

**The text search's only job.** `candidateFiles(name)` (`:664-727`) walks the
workspace for `findReferences` and `goToImplementation` only, keeps the `.java`
files whose text contains the name, and hands them to the compiler. Every
candidate is then *resolved* by the compiler, so a file that merely mentions
the name adds nothing to the answer. The walk skips `node_modules`, `.git`,
`target`, `build`, `out`, `dist`, `.gradle` and `.idea`, skips symlinks, and
stops at 2 000 files or 8 MB — and when it stops, the answer says so.

**The one place a one is added.** `map.getPosition(request.line() + 1,
request.character() + 1)` (`:254-261`), and the range back with
`(int)(map.getLineNumber(offset) - 1)` (`:583-590`). Characters are UTF-16
code units, and Java strings are UTF-16, so nothing else is converted.

**One defect the coordinator found and fixed.** `Json.hover` appended `"}}"` —
closing the hover object *and* the outer object — and then, after the notes,
appended a final `'}'` (`:755-760`). Every hover answer was one brace too
long: the provider answered `LSP_MALFORMED_RESPONSE | the Java compiler
answered with something that is not JSON: Unexpected non-whitespace character
after JSON at position 133`. The measurement that named it: the stdout was
134 characters, all printable ASCII, with a brace depth of −1 at the end. The
fix closes the hover object, puts the notes inside the outer object, and
closes the outer object once; the answer is now 133 characters, brace depth 0,
and `JSON.parse` accepts it.

### 4.2 The provider — `tools/lsp/index.mjs` (430 → 689 lines) and `index.js` (5 lines)

**One registration, two languages.** `SWARM_LSP_PROVIDER_ID = 'swarm-compiler'`
(`:43`) — the provider is no longer a Python-only provider — and
`EXTENSION_TO_LANGUAGE = Object.freeze({ '.py': 'python', '.java': 'java' })`
(`:46`). The seam routes by the file's final extension and forwards the
language id it mapped; `languageFor(request)` (`:643`) takes the id the seam
forwarded, falls back to the file's extension when there is none, and falls to
`python` for an extension nobody claims — so the old behaviour is kept exactly.
`FRONT_ENDS` (`:657`) maps `python` and `java` to their front ends.

**The JDK, found the way the interpreter is found.** `javaCandidates(options)`
(`:147`) offers `DSH_JAVA_HOME`, then `JAVA_HOME`, then `java` on `PATH`, then
`javac` on `PATH` — a `javac` is a JDK's proof, not the thing that runs the
front end. `resolveJavaLauncher(options)` (`:368`) caches the launcher, but an
explicitly offered list bypasses the cache and is searched every time.

**The Java call.** `runJavaAnalysis(request, options)` (`:536`) runs the front
end in source-file mode with the positional argv the requirement set names,
an empty stdin, and stdout and stderr kept separate. A non-zero exit is
`LSP_COMPILER_FAILED` ("the Java compiler could not answer: …"), an
unparseable stdout is `LSP_MALFORMED_RESPONSE`, and a `{"error":"…"}` answer
is `LSP_COMPILER_ERROR`.

**The refusal.** `compilerMissing(subject, setting, tried)` (`:276`) builds
the named refusal for both languages: the Java one is code
`LSP_COMPILER_UNAVAILABLE` and says *"no Java compiler was found, so no answer
can come from a compiler. Set DSH_JAVA_HOME to the JDK to use. Tried: …"*. It
never answers with an empty list of locations.

**The Python path did not move.** The Python front end was compared against
`git show HEAD:tools/lsp/index.mjs` on 32 answers across 8 positions and the
4 operations: **32 compared, 32 identical**, and the refusal sentence is
byte-identical.

### 4.3 The tool and the wiring — `index.js`

The module header no longer calls the provider "the compiler-backed Python
provider" (`:60-63`), and the `swarm_lsp` tool's description no longer says
the tool answers Python only (`:1972`). The tool resolves the workspace root
(`resolveWorkspaceRoot(ctx, args, exec)`) and puts it in the request
(`:2131-2145`): that root is what lets the front end find a sibling source and
search the workspace for a reference or an implementation.

### 4.4 The suite and the fixture — `test/lsp-provider.test.mjs` (39 → 64 checks) and `test/fixtures/lsp/*.java`

**The fixture is built so that a text search is wrong.** `Shadowing.java` (53
lines) declares a field `private int counter = 7;`, a local `int counter = 3;`
that shadows it, two overloads `helper(int)` and `helper(String)` called once
each, a use of the inherited `total`, an implementation of the interface method
`Greeter.describe()`, and a static import of `java.lang.Math.PI`; `Helper.java`
(23 lines) owns the superclass member `protected int total = 0;` and the
interface. The two files sit in one directory in the unnamed package, so the
suite's `test/fixtures/lsp/*.java` glob compiles them together.

**The expectations come from the fixture's own bytes.** `javaAt(lines, lineText,
name, nth)` finds a marker line in the fixture and the nth occurrence of a name
on it, and returns the zero-based position the seam speaks; `javaNameRange`
turns that position into the range a declaration's name occupies. No line
number is written down in the suite, so the checks cannot drift with the
fixture's edits, and no expectation is read back from the analyzer's own
output — a test that asserts what the code produced proves nothing.

**The Java arm.** §6 is the routing: one registration, the claims `.py` and
`.java` and nothing else, the seam routing a Java question to it with the
language id `java`, the Python question still reaching the Python front end,
and a Java question reaching the Java front end at all. §7 is the compiler's
answers: the shadowed name bound to the local and not to the field (asked
through the tool, in the model's own one-based coordinates), the overload the
argument type names, the inherited member answered in the file that declares
it, the field's own references (and none of the local's), the interface method
answered with the implementation and not the declaration, the hover naming the
field a static import brings in, a file the front end cannot read answered with
a **named** failure (`LSP_COMPILER_ERROR`, `NoSuchFileException`) rather than an
empty answer, and a position the compiler cannot resolve
claiming no location. §8 is the
coordinate boundary, with no JVM at all: a recording seam captures the request
and the Java position must be the fixture's zero-based one. §9 is the refusal,
and it runs on **every** host: the code `LSP_COMPILER_UNAVAILABLE`, the setting
`DSH_JAVA_HOME`, and the candidates that were tried — a list that is never
empty, because the suite offers a candidate on purpose (`swarm-lsp-no-such-jdk`)
so the question is asked the same way on a machine with a JDK and on a machine
without one.

**A host without a JDK is honest.** The compiler-backed arm reports the JDK it
used (`SUITE ARM: the Java front end's answers = RAN (<java.exe>)`) and is
**skipped with a recorded reason** when there is none (`… = SKIPPED (no JDK was
found on this machine)`); the refusal checks still run there, so the suite
passes on a machine with no JDK and the Java answers are simply not claimed.

**The cost of the arm.** Eight JVM spawns add **≈9.1 s** to the suite on this
machine (2 298 ms before the arm, 11 420 ms after it in the coordinator's run;
the lane measured 11 018 ms on its own run), which is the same price the
provider's answers cost (§7.1).

## 5. The verification

### 5.1 The suite run

The round's check is the project's own suite, and it is green with the Java arm
in it.

```
$ node test/lsp-provider.test.mjs
SUITE ARM: the compiler's answers = RAN (…\dependencies\python\python.exe)
SUITE ARM: the Java front end's answers = RAN (C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin\java.exe)
SUITE CHECKS: 64
ALL CHECKS PASSED (64)
exit 0 — 11 420 ms
```

```
$ node test/run.mjs
  …
  lsp-provider.test.mjs    64 checks
  19 test suites, 1718 checks executed

ALL SUITES PASSED (19 suites, 1718 checks)
exit 0
```

**On a machine with no JDK** the Java arm is **skipped with a recorded
reason** and the refusal checks still run there:
`SUITE ARM: the Java front end's answers = SKIPPED (no JDK was found on this
machine)`, 56 checks, exit 0 — a machine without a JDK passes the suite and
claims no Java answer. The coordinator measured this the same way (the JDK's
directory removed from `PATH`, `JAVA_HOME` and `DSH_JAVA_HOME` unset) and got
the same 56; the lane measured the same 56 on a host with no JDK at all. The
eight checks that need a compiler are the ones that drop out.

### 5.2 The requirement verdicts

| Requirement | Verdict | The evidence that decided it |
| --- | --- | --- |
| **R-JAVA-1** — one provider claims `.py` and `.java` and dispatches on the seam's language id | **met** | `tools/lsp/index.mjs:46` (`EXTENSION_TO_LANGUAGE`), `:643` (`languageFor`), `:657` (`FRONT_ENDS`), `:671` (one registration, id `swarm-compiler`); the suite: *"the one registration claims .py and .java, and nothing else"*, *"the seam routes a Java question to the one registration"*, *"the provider is handed the java language id the seam derived"*, *"a Python question still reaches the Python front end"*; the deployed seam: `REGISTERED ok, id = swarm-compiler extensions = {".py":"python",".java":"java"}` |
| **R-JAVA-2** — the answers come from javac, not from a text search | **met** | the analyzer resolves the element with `Trees.getElement` and the declaration with `Trees.getPath` (`JavaSemantics.java:216-236`, `:317-329`), the references with the same element test (`:335-362`) and the implementations with `Elements.overrides` (`:368-401`); the suite asserts the compiler's answer against the fixture's own bytes in six places — *"the compiler binds the shadowed name to the local, not to the field"*, *"the compiler picks the overload the argument type names"*, *"the compiler answers an inherited member in the file that declares it"*, *"every reference the compiler resolves to the field, and none to the local"*, *"the compiler answers an interface method with the implementation, not the declaration"*, *"the hover names the field the static import brings in"*; the fixture is chosen so the textual answer differs: `counter` has **8** textual hits in the two fixtures against the compiler's **3** field sites and **4** local sites, and `helper` has **8** against the compiler's one overload per call |
| **R-JAVA-3** — the tool speaks the model's coordinates and the seam's failures | **met** | the conversion has one home, the tool (`index.js:2137`); the front end's own one is javac's line map (`JavaSemantics.java:254-261`); the suite: *"the tool hands the seam a zero-based position for a Java file"*, and the shadowed check asked **through the tool** in the model's one-based coordinates; the Java path's codes are asserted by name — `LSP_COMPILER_UNAVAILABLE` (the three refusal checks) and `LSP_COMPILER_ERROR` (*"a Java file the front end cannot read is a named failure, not an empty answer"*). The tool's carrying of a provider's code into its own message is asserted on the Python path (*"the tool surfaces the seam's own failure code"*); for Java it follows by composition — one language-independent function (`index.js:2140-2146`) carries whichever code the provider named, and the Java provider named `LSP_COMPILER_ERROR` in the check above. That composition is argued, not measured for Java, and it is the one thing in this row that is not a direct assertion |
| **R-JAVA-4** — the provider never guesses | **met** | the refusal is built by `compilerMissing` (`tools/lsp/index.mjs:276`) and names `DSH_JAVA_HOME` and the candidates tried; the suite: *"a Java question with no JDK fails instead of answering"*, *"the failure names the setting to change"*, *"the failure names what was tried, and the list is never empty"* (a candidate that is not there, so the list is never empty — Amendment 5), and *"a position the compiler cannot resolve claims no location"* |
| **R-JAVA-5** — a host without the seam loses nothing | **met** | the suite's pre-existing checks, unchanged by this round: *"a host without the seam still registers the other four primitives"* and *"a host without the seam registers no LSP tool"* (`test/lsp-provider.test.mjs:327-330`) |
| **R-JAVA-6** — the suite proves it and can fail | **met** | §5.3: two deliberate breaks — the shadowed check pointed at the field's range (**64 checks, 1 failed, exit 1**, in the coordinator's tree against the final suite) and, in a scratch copy outside the repository, the pre-fix hover form (**64 checks, 1 failed, exit 1**, the provider's `LSP_MALFORMED_RESPONSE`) |

### 5.3 The check that can fail

R-JAVA-6 asks for a suite that proves the round and **can fail**. The proof is
one expectation, broken against the same fixture, and the suite turning red.

**What was broken.** The check *"the compiler binds the shadowed name to the
local, not to the field"* expects the range of the local `int counter = 3;`.
The break pointed that expectation at the range of the **field**
`private int counter = 7;` — which is exactly what a text search answers.

**What happened.** In the coordinator's own tree, against the real fixture and
the real provider:

```
SUITE CHECKS: 64
FAILED 1 of 64 checks
  FAIL the compiler binds the shadowed name to the local, not to the field —
       [{"uri":"file:///D:/project/dsh-plugins/dsh-swarm-workflow/test/fixtures/lsp/Shadowing.java",
         "range":{"start":{"line":16,"character":12},"end":{"line":16,"character":19}}}]
EXIT=1
```

The failure detail is the evidence that the check discriminates: the compiler's
answer **is** the local at (16, 12–19), and the broken expectation was the
field. The break was then restored and the suite re-run green (64/64, exit 0).
The coordinator ran this break twice — once against the 60-check suite of
arm 2, and once against the **final** 64-check tree, where the numbers above
are from. The lane made the same break independently, in its own session, and
reported the same output.

**The other break the round made.** The coordinator's own review found that
the front end's hover answer was **invalid JSON** — `Json.hover` closed the
hover object and the outer object and then closed the outer object a second
time, so every hover was refused by the provider as
`LSP_MALFORMED_RESPONSE`. The fix is one brace, and the proof that the fix is
covered is a scratch copy **outside the repository** in which the pre-fix form
is restored: the hover check turns red with the provider's own refusal, and
turns green again against the tree. The lane ran that proof:

```
SUITE CHECKS: 64
FAILED 1 of 64 checks
  FAIL the hover names the field the static import brings in — kind=locations
       hover=null failure=the Java compiler answered with something that is not JSON:
       Unexpected non-whitespace character after JSON at position 133 (line 1 column 134)
EXIT=1
```

(one line folded in the lane's own report for the width). The three other new
checks stayed green under the same break, and the shared tree still holds the
fixed form — the lane re-read it after the run.

### 5.4 The records that moved

| Record | What this round put in it |
| --- | --- |
| `.agents/requirements/lsp-java-provider.md` | **new** — R-JAVA-1 … R-JAVA-6 with their check lines, the wire the front end answers on, and four amendments (the workspace root travels in the request; the name's range is the text's, the meaning is not) |
| `.agents/decisions/2026-12-11-the-provider-is-a-per-language-registry.md` | **new** — the provider is a per-language registry, not a Python provider |
| `.agents/designs/plugin-global-design.md` | the r21 amendment: the Java front end, the seam's two authorities, the failure taxonomy |
| `.agents/reports/lsp-java-provider.md` | **new** — this report |
| `.agents/ledger.md` | the r21 row |
| `README.md` | the `swarm_lsp` section's Java paragraphs, the shipped-files paragraph, the file-tree line, and the suite paragraph's Java claims |
| `test/fixtures/health-baseline.json` | the re-measured spans of `index.js` and `tools/lsp/index.mjs` |

### 5.5 The deployed seam exercised

The seam itself was not mocked for this round's end-to-end check: a **verbatim
copy of the seam** (SHA-256
`0F0F80159B927CB2EAF09CD11F6987A59CD2C830BE7599B82DE805A092097E5A`) was
driven against the **plugin's real provider** and the repository's real
fixtures, with the workspace root in the request. What it answered:

| Question | The answer |
| --- | --- |
| the shadowed name | `Shadowing.java` (16, 12–19) — the local, not the field |
| the overloaded name | `Shadowing.java` (27, 15–21) — `helper(int)`, not `helper(String)` |
| the inherited member | `Helper.java` (14, 18–23) — the superclass's own file |
| the interface method | `Shadowing.java` (49, 15–23) — the implementation |
| the statically imported member | `{"kind":"hover","hover":{"contents":"field double PI","range":…}}` |
| the Python arm | `shadowing.py` (8, 7–13) — the Python front end still answers |
| an extension nobody claims | `LSP_UNAVAILABLE` |
| a second registration | `LSP_CONFLICT` |
| after the provider is disposed | `LSP_UNAVAILABLE` |

Every answer carried `resolvedWorkspaceUri:
"file:///D:/project/dsh-plugins/dsh-swarm-workflow"`.

### 5.6 The follow-up — the two front ends in one shape

On the user's instruction ("keep the same struct") the Python front end was
given the Java front end's shape: `git mv tools/lsp/python-semantics.py
tools/lsp/python-semantics/python-semantics.py`, the provider's constant
repointed (`tools/lsp/index.mjs:57`), and the README's two references corrected
(`README.md:186-188` and `:530`). Nothing else changed: the analyzer's text is
the same file, byte for byte, and the wire it answers on — one JSON object in,
one JSON object out — did not move.

| The check | What it answered |
| --- | --- |
| `node test/lsp-provider.test.mjs` | "SUITE ARM: the compiler's answers = RAN (…python.exe)", "SUITE ARM: the Java front end's answers = RAN (…java.exe)", "SUITE CHECKS: 64", "ALL CHECKS PASSED (64)", exit 0 |
| `node test/run.mjs` | "19 test suites, 1718 checks executed", "ALL SUITES PASSED (19 suites, 1718 checks)", exit 0 |
| `npm pack --dry-run` | "32.4kB tools/lsp/python-semantics/python-semantics.py", "35.2kB tools/lsp/java-semantics/JavaSemantics.java", "total files: 66" — the same count as before the move |
| `git grep -n -E "tools/lsp/python-semantics\.py\|\./python-semantics\.py" -- README.md index.js tools test package.json` | no match — the old path is gone from the shipped tree |
| the seam probe, re-run | the Python answer unchanged (`shadowing.py` (8, 7–13)), every Java answer unchanged, exit 0 |

**The check that can fail.** The suite would catch a broken path, and the
coordinator proved that it does: the constant was pointed at a file that is not
there (`./python-semantics/missing.py`) and the suite went red — "FAILED 7 of
64 checks", each failure naming the provider's own refusal ("the Python
compiler could not answer: …can't open file
'D:\\project\\dsh-plugins\\dsh-swarm-workflow\\tools\\lsp\\python-semantics\\missing.py'"),
exit 1. The constant was restored and the suite is green again. The suite's
Python arm is therefore a real check on the path, not a bystander.

## 6. What this round does not prove

1. **The element is the compiler's; the name's character range is the text's.**
   javac exposes no position for a declaration's name, so `nameRange`
   (`JavaSemantics.java:476-504`) finds the name by reading the text after the
   compiler's own declaration extent, and confirms the text says what the
   compiler says is there. The *meaning* is never the text's.
2. **The fixture is flat.** Two files, one directory, the unnamed package. A
   real multi-package project was never exercised; a statically imported
   member cannot come from the unnamed package, so the fixture's static import
   comes from the JDK.
3. **The front end does not cover** generics, lambdas and method references,
   records, annotations, enums, nested-class navigation beyond one level,
   type-parameter shadowing, or unicode escapes.
4. **A Java query costs a JVM.** The design probe measured 716 ms / 1 682 ms /
   739 ms of wall clock for three runs, with the work inside the program at
   41 ms and the JVM's start alone varying from 138 ms to 1 108 ms. The cost
   is a range, not a number, and it is paid per query.
5. **The workspace walk has caps, and one of them is imprecise.** It stops at
   2 000 candidate files or 8 MB — but the byte cap counts `text.length()`,
   that is characters (`:704`), so a workspace of non-ASCII sources can pass
   8 MB of bytes before the cap fires. A file whose name does not end in
   `.java` in lower case is not a candidate.
6. **The seam was exercised through its own code, not through a live session.**
   The probe drove a verbatim copy of the installed `@deepseek-ai/dsh-lsp`
   0.2.1-rc.5 `lib/index.js` with a stub context. The host's desktop profile
   was not changed, so no live DSH session answered a Java question through
   this plugin.
7. **The Python front end's own limits** (from r20) were not re-proved here;
   what this round proves about Python is that its path did not change.
8. **The refusal path was proved with a candidate that is not there, not by
   breaking the machine's JDK.** The suite offers `swarm-lsp-no-such-jdk` on
   purpose, so the question is asked the same way on every host (Amendment 5),
   and the coordinator measured the suite with the JDK's directory removed from
   `PATH` and `JAVA_HOME`/`DSH_JAVA_HOME` unset: the Java arm skips with a
   recorded reason and 56 checks pass. What that does not prove is the
   refusal's wording against a JDK that is present and broken.
9. **Hovering a name inside an import statement answers empty.**
   `{"kind":"hover","hover":null}` — javac keeps an imported member's symbol on
   the enclosing select, not on the ident, so `Trees.getElement` is null there.
   The lane found this while writing the hover check and asked the **use** of
   the imported name instead, where the compiler does resolve the field. No
   check asserts the import-statement hover, and the round does not claim it
   works.

## 7. The review

### 7.1 The coordinator's own review of the tree

The coordinator read the three files this round changed, in the tree, after the
lanes landed.

**The front end — `tools/lsp/java-semantics/JavaSemantics.java` (806 lines).**
One public class, no import outside the JDK's own compiler API, and no state
outside the request. The answers come from `Trees` and `Elements` (§4.1). The
findings:

- **Blocking, found and fixed:** `Json.hover` emitted one brace too many, so
  every hover answer was invalid JSON and the provider refused it (§4.1).
- **Non-blocking:** the workspace walk's byte cap counts *characters*
  (`text.length()`, `:704`), so a workspace of non-ASCII sources can pass 8 MB
  of bytes before the cap fires; and a file whose name does not end in `.java`
  in lower case is not a candidate (`:695`).
- **Non-blocking, disclosed:** a declaration's *name* is placed with the text,
  because javac has no position for a name — Amendment 3 in the requirement set,
  and §6.1 above.

What the review did not find: no place where a text search decides what a name
means; no place where a position is converted twice; no place where an answer
leaves the seam's two branches.

**The provider — `tools/lsp/index.mjs` (689 lines).** `runJavaAnalysis`
(`:536-572`) mirrors `runAnalysis` (`:478-514`) in shape: the same three
failure codes, the same wording pattern, the same branch that carries the
front end's own named failure. `toSeamResult` is unchanged and shared by both
front ends. `languageFor` (`:643`) prefers the seam's language id, falls back
to the extension from the same table the seam routes by, and falls to `python`
for an extension nobody claims — the old behaviour, kept exactly.

One finding, non-blocking: `javaLauncherFrom` (`:386-401`) writes the session
cache even when the candidate list was explicitly offered, so a launcher a
caller named can outlive that call and answer a later question that named no
launcher. The suite's own "machine without a JDK" question is immune — an
explicitly offered list is searched every time and never reads the cache
(`:372-377`) — and in production only a caller that knows the launcher can
seed it. Left as it is, and recorded here.

**The tool's wiring — `index.js`.** The operation is checked against the four
the seam exposes (`:2112`); the line and the character must be one-based
integers (`:2119-2126`); the conversion happens once (`:2137`); the workspace
root is resolved and put in the request (`:2131`, `:2166-2178`); and the
provider's own error code is carried into the tool's message (`:2144-2145`).
The tool's description no longer says Python only (`:1973`).

**The cost, measured through the provider.** Four Java questions — a shadowed
local, an overload, a hover and a reference search — cost **1 159 / 1 042 /
1 073 / 1 232 ms** of wall clock, minimum 1 042 ms, maximum 1 232 ms. Each
one is a JVM start and one javac task. This is the price of answering from the
compiler, and it is paid per question.

### 7.2 The independent lane — there was none, and that is stated here

This round ran three lanes and **none of them reviewed another's work**: the
front-end lane wrote the analyzer and the fixture, the provider lane wrote the
registry and the dispatch, and the suite lane wrote the checks. Each validated
its own change; that is the lane's own evidence, not a review of the change.

So the review of this round is the coordinator's own (§7.1), against the tree
the lanes wrote into: the front end read in the tree and run against the
repository's own fixture, the provider's diff against `HEAD`, the tool's wiring
in `index.js`, and the suite's expectations read against the fixture's bytes.
The coordinator's own review found and fixed the blocking defect in the front
end (the hover's malformed JSON, §7.1) — a defect no lane's own checks could
see, which is the argument for the independent review rather than against it.

**The independent review of this round is still owed, and it stays open on
`task-67`** — the same task that carries the r20 provider's independent
review, because the Java front end is the r20 provider's Python arm extended
to a second language, and the two should be read by one reader. That review is
the user's to start.

What this round's own review does **not** cover: the analyzer on a real
multi-package project; the Java paths the front end does not claim (generics,
lambdas, records, enums, annotations, nested classes beyond one level); the
provider's launcher cache under a real DSH host rather than this script; and
the deployed GUI's own use of the tool, which this round exercised through the
seam's contract and not through the GUI.
