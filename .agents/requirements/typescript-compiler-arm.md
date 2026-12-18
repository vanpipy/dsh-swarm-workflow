# R-31 — the TypeScript compiler

Status: CLOSED (2026-12-13) — the close section is at the end of this file

## The failure this answers

The bundle's compiler-backed provider answers four navigation operations for
three languages — Python from the interpreter's own front end, Java from
javac's own semantic model, Go from the Go toolchain's own type checker. For
TypeScript and JavaScript it answered nothing, and the machine carried no
compiler to answer with.

The user asked the question plainly: *"thanks, is there complier for the
typescript or javascript?"* — and then, when told there was none here: *"yes,
please add it. Help me finish the least install and add the semantics
provider"*.

What the machine held on 2026-12-13:

- no `tsc` on `PATH`, no global `typescript` under the Volta image, and no
  `typescript` package in the profile, in the plugin checkout or in
  `D:\project\node_modules`;
- `npx --no-install tsc` failed with "missing packages and no YES option", so
  even a pinned download was not on the machine;
- the installed host ships no TypeScript compiler either: the packed container's
  package roster carries no `typescript`, so the host cannot lend one.

Two other facts shaped the round:

- the seam (`@deepseek-ai/dsh-lsp`) is a routing registry, not a provider: it
  holds no language knowledge and ships none;
- Node's type stripping erases types, so it answers nothing a navigation
  question asks.

So the compiler had to be installed, and the provider had to be taught to ask
it.

## The design this round took

The TypeScript compiler is **a library, not a program**. Python, Java and Go
each answer by running a front end in their own compiler; the TypeScript
compiler answers by being asked, in the same process, through its own language
service. That decision carries three consequences the other three arms do not
have:

1. **no child process** — a TypeScript query costs a language service the
   plugin already holds, not a process it starts;
2. **the compiler is a dependency** — a compiler that answers in process is a
   compiler the bundle must carry, because a machine that has no toolchain
   cannot be asked to download one at query time;
3. **the front end is JavaScript** — the other three front ends are a Python
   script, a Java source file and a Go source file, and this one is a `.mjs`
   module in the same tree, with the same shape: one question in, one answer
   out.

The arm answers the seam's four operations and **not** `documentSymbols`: the
style measurement asks that question in process, and the style measurement for
TypeScript is a text pass whose oracle the corpus declares (see R-31-5).

## R-31-1 — the bundle carries the compiler

**Requirement.** The bundle must carry the TypeScript compiler it drives, so an
installed plugin answers TypeScript on a machine that carries no toolchain.

**The install.** `npm install --save typescript@5.9.3` in the plugin's own
checkout: one package, 23 628 688 bytes unpacked, 0 vulnerabilities. The
manifest now carries `"dependencies": { "typescript": "^5.9.3" }`.

**Why 5.9.3 and not the newest.** The newest 5.x is 5.9.3; 6.x and 7.x exist,
and 7.x is the native port, whose API this front end does not drive. The
version is therefore not the deciding fact — the **capability** is (R-31-3):
a compiler that loads but offers no language service is refused by name.

**Check.** `test/lsp-typescript.test.mjs` and `test/lsp-provider.test.mjs`
both ask the provider for the compiler and get one; the plugin's own copy is
the last candidate, so the suite passes on a machine with no global
`typescript`.

## R-31-2 — the provider reaches the TypeScript front end

**Requirement.** A `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs` or `.cjs` question must
reach the TypeScript front end, whatever language id the host derives for it.

**What was missing.** The extension table already mapped the six extensions to
`typescript`, and the front end was written and wired into the discovery
chain — but the **front-end table** (`FRONT_ENDS`) carried no `typescript`
entry, so every TypeScript question ended in the refusal "no front end serves
this language". And the language id was passed through as the host derived it:
a host that derives `typescriptreact` (a `.tsx` file) or `javascript` (a `.js`
file) never reached the front end that serves it.

**What this round changed.**

- `FRONT_ENDS` gained `typescript: runTypeScriptAnalysis`;
- `languageFor(request)` now answers `normalizeLanguage(languageId)`, and
  `normalizeLanguage` maps every id that starts with `typescript` or
  `javascript` onto `typescript` — `typescriptreact`, `javascript` and
  `javascriptreact` included;
- the extension table answers `typescript` for the six extensions.

**Check.** `test/lsp-provider.test.mjs` section 12 asks the **seam** (not the
provider directly) a TypeScript question over the fixture tree and reads the
seam's own answer shape: the seam routes by extension, hands the provider the
language id, and the provider answers. The suite also checks the three
language ids above, and that a language nobody serves (`ruby`) still refuses
with `LSP_UNAVAILABLE`.

## R-31-3 — the compiler is found by a named chain, and a refusal is named

**Requirement.** The compiler must be found where a person would look for it,
and a machine with no compiler must get the same named refusal the other three
arms get.

**The candidates, in the order they are tried.**

| the candidate | where it comes from |
| --- | --- |
| `DSH_TYPESCRIPT` | the explicit setting — a person who set it meant it |
| the workspace's own compiler | `<workspace>/node_modules/typescript` — a project that has a compiler installed has one that knows that project's types |
| the plugin's own copy | the copy the bundle declares as a dependency |

A compiler is a directory of files and not a program on `PATH`, so a candidate
names the place the package sits in, not a command to run.

**The refusal.** `LSP_COMPILER_UNAVAILABLE`, naming the compiler that was not
found and every candidate that was tried — the same code the Python, Java and
Go arms refuse with, and the same shape as `compilerMissing()`.

**The capability check.** A candidate that loads but does not offer the API
this front end drives is refused by name and with the version it reports:
`it is version <v> and offers no language service`, or `it cannot read a
source file`.

**Check.** `test/lsp-provider.test.mjs` section 12 offers a candidate list of
one path that is not there and reads the refusal: the code, the phrase "no
TypeScript compiler was found", the setting it names (`DSH_TYPESCRIPT`) and
the candidate named as tried.

## R-31-4 — the compiler's own program decides

**Requirement.** The answer must come from the compiler's own program — the
project's own configuration, the project's own module resolution — and not from
a text search.

**What the front end does.** It reads the project's own `tsconfig.json` (or
`jsconfig.json`) when there is one, so the compiler decides the paths, the
module resolution and the strictness the way the project's own build does; a
project with no configuration is read with the compiler's defaults. It opens
the compiler's own language service over that program and asks the compiler:

- `goToDefinition` — the declaration the name at the cursor names, across
  module boundaries, through the compiler's own resolution;
- `findReferences` — the compiler's own binding sites, the import clause
  among them, because an import clause is where the name is bound;
- `goToImplementation` — the member that implements the one at the cursor;
- `hover` — the compiler's own quick info, with the range it covers.

A `.js` file is answered by the same compiler: the compiler reads JavaScript
as well as TypeScript, so one front end serves both.

**Check.** `test/lsp-typescript.test.mjs` builds a TypeScript project in a
temporary directory (its own `tsconfig.json`, a module boundary, an interface
with an implementation elsewhere, and a JavaScript pair) and asks all four
operations across that boundary, then the same question in a `.js` file.

## R-31-5 — the style measurement keeps its text oracle for TypeScript

**Requirement.** The style measurement must not change its answer for
TypeScript: the corpus declares the TypeScript clauses to be measured by the
text pass, and a compiler oracle the corpus did not ask for is a different
measurement, not a better one.

**The trap.** The style measurement asks the provider for the *symbol question*
in process (`documentSymbols`), because a clause that needs to know whether a
declaration is a constant, an interface or a class cannot be decided by the
shape of a line. The provider's table of the languages that answer that
question said Python, Java and Go — and if the TypeScript front end had
answered it, the TypeScript clauses would have flipped to the compiler oracle
and the corpus's own declaration would have been overridden by the tool.

**What this round changed.** The provider publishes the table
(`DOCUMENT_SYMBOL_LANGUAGES = ['python', 'java', 'go']`), and the style
measurement asks the compiler only for the languages in that table. TypeScript
therefore keeps its text pass, and the report says why: *"the seam does not
answer the symbol question for typescript; the text measurement decides it"*.

**Check.** `test/style-check.test.mjs` still asserts that the clean tree
measures `['typescript', 'text']` and `['rust', 'text']` — the oracle and its
reason — and the suite runs 295 checks.

## R-31-6 — the arm is held still by the suite

**Requirement.** The new arm must be held still by its own suite, and the
bundle's own gate must record the movement the round made.

**The suites.**

| the suite | what it holds still | checks |
| --- | --- | --- |
| `test/lsp-typescript.test.mjs` (new) | the front end: the definition across a module boundary, the reference set with the import clause among its sites, the hover, the implementation, the JavaScript file, the missing file, the operation it does not serve, the compiler that is not there | 22 |
| `test/lsp-provider.test.mjs` | the routing: the extension table, the language ids, the seam's own routing of a TypeScript question, the named refusal | 99 |
| `test/style-check.test.mjs` | the style measurement's TypeScript oracle and its reason | 295 |

**The baseline.** `test/fixtures/health-baseline.json` records the movement:
`tools/lsp/index.mjs` 1 240 → 1 474 lines (its longest function, `runJavaAnalysis`,
keeps its 60-line span and moves from line 867 to line 1 023);
`tools/code-style/semantic.mjs` 769 → 778 lines (`goPass` keeps its 84-line
span and moves from line 429 to line 438); and the new module
`tools/lsp/typescript-semantics/typescript-semantics.mjs` at 666 lines (its
longest function, `readProject`, is 46 lines from line 212). The shipped
JavaScript set moves from 15 modules and 11 013 lines to 16 modules and
11 922 lines.

## Close (2026-12-13)

- R-31-1 met: the manifest carries `typescript@^5.9.3` as a dependency, so the
  bundle ships the compiler it drives.
- R-31-2 met: the front-end table carries the TypeScript arm and the language
  id is normalised, so a `.ts`, a `.tsx` and a `.js` question all reach it —
  the suite asks the seam, not the provider, and reads the answer.
- R-31-3 met: the chain is `DSH_TYPESCRIPT`, the workspace's own compiler,
  the plugin's own copy; the refusal carries `LSP_COMPILER_UNAVAILABLE`, names
  the setting and every candidate tried, and a compiler without the API is
  refused with the version it reports.
- R-31-4 met: the front end reads the project's own configuration and asks the
  compiler's own language service; the four operations answer across a module
  boundary, and a JavaScript file is answered by the same compiler.
- R-31-5 met: TypeScript keeps the text oracle and the report names the
  reason; the style suite still measures `['typescript', 'text']`.
- R-31-6 met: the whole suite is green — 28 suites, 2 212 checks, exit 0 — and
  the module-coverage gate is green with the movement recorded.
- Residual: the compiler the bundle carries is the 5.x line; the 7.x native
  port is not what this front end drives, and a copy of it is refused by the
  capability check rather than by its version. The front end answers four
  operations and not the symbol question, so the TypeScript style clauses stay
  on their text pass until the corpus declares a compiler oracle for them.
