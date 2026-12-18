# R-31 report — the TypeScript compiler

Date: 2026-12-13
Requirement of record: `.agents/requirements/typescript-compiler-arm.md`

## What was wrong

The bundle's compiler-backed provider (`tools/lsp/index.mjs`) answers four
navigation operations from a real compiler, and it did so for three languages:
Python from the interpreter's own front end, Java from javac's own semantic
model, Go from the Go toolchain's own type checker. For TypeScript and
JavaScript it answered nothing — and the machine carried no compiler to answer
with.

The user asked the question plainly: *"thanks, is there complier for the
typescript or javascript?"* The answer, measured on this machine on
2026-12-13, was no:

- no `tsc` on `PATH`, and no global `typescript` under the Volta image
  (`C:\Users\leroy\AppData\Local\Volta\tools\image\node\26.13.1\node_modules`);
- no `typescript` package in the profile, in the plugin's checkout, or under
  `D:\project\node_modules`;
- `npx --no-install tsc` failed with *"missing packages and no YES option"*, so
  even a pinned download was not on the machine;
- the installed host ships none either: the packed container's package roster
  carries no `typescript`, so the host cannot lend one.

Two other facts shaped the round. The seam (`@deepseek-ai/dsh-lsp`) is a
routing registry, not a provider — it holds no language knowledge and ships
none — and Node's type stripping erases types, so it answers nothing a
navigation question asks. The compiler had to be installed, and the provider
had to be taught to ask it.

The TypeScript compiler is **a library, not a program**. Python, Java and Go
each answer by running a front end in their own compiler; the TypeScript
compiler answers by being asked, in the same process, through its own language
service. That decision carries three consequences the other three arms do not
have: there is no child process to start, the compiler is a **dependency the
bundle must carry** (a machine with no toolchain cannot be asked to download one
at query time), and the front end is JavaScript — a `.mjs` module in the same
tree as the other three, with the same shape: one question in, one answer out.

## What was changed

**The bundle carries the compiler.** `npm install --save typescript@5.9.3` in
the plugin's own checkout: one package, 23 628 688 bytes unpacked, 0
vulnerabilities. The manifest now carries

```json
"dependencies": { "typescript": "^5.9.3" }
```

The newest 5.x is 5.9.3; 6.x and 7.x exist, and 7.x is the native port, whose
API this front end does not drive. The **version** is therefore not the deciding
fact — the **capability** is (below).

**The front end** is `tools/lsp/typescript-semantics/typescript-semantics.mjs`
(666 lines). It reads the project's own `tsconfig.json` (or `jsconfig.json`)
when there is one, so the compiler decides the paths, the module resolution and
the strictness the way the project's own build does; a project with no
configuration is read with the compiler's defaults. It opens the compiler's own
language service over that program and asks the compiler:

- `goToDefinition` — the declaration the name at the cursor names, across
  module boundaries, through the compiler's own resolution;
- `findReferences` — the compiler's own binding sites, the import clause among
  them, because an import clause is where the name is bound;
- `goToImplementation` — the member that implements the one at the cursor;
- `hover` — the compiler's own quick info, with the range it covers.

A `.js` file is answered by the same compiler: the compiler reads JavaScript as
well as TypeScript, so one front end serves both.

**The provider reaches it.** `FRONT_ENDS` gained `typescript:
runTypeScriptAnalysis`, and `languageFor(request)` now answers
`normalizeLanguage(languageId)`, which maps every id that starts with
`typescript` or `javascript` onto `typescript` — `typescriptreact`,
`javascript` and `javascriptreact` included. The extension table answers
`typescript` for `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs` and `.cjs`.

**The compiler is found by a named chain, and the refusal is named.** The
candidates, in the order they are tried:

| the candidate | where it comes from |
| --- | --- |
| `DSH_TYPESCRIPT` | the explicit setting — a person who set it meant it |
| the workspace's own compiler | `<workspace>/node_modules/typescript` — a project that has a compiler installed has one that knows that project's types |
| the plugin's own copy | the copy the bundle declares as a dependency |

A compiler is a directory of files and not a program on `PATH`, so a candidate
names the place the package sits in, not a command to run. A machine with no
compiler gets the same refusal the other three arms get —
`LSP_COMPILER_UNAVAILABLE`, naming the compiler that was not found and every
candidate that was tried. A candidate that loads but does not offer the API
this front end drives is refused by name and with the version it reports: *it
is version `<v>` and offers no language service*, or *it cannot read a source
file*.

**The style measurement keeps its text oracle for TypeScript.** The style
measurement asks the provider for the *symbol question* in process
(`documentSymbols`), because a clause that needs to know whether a declaration
is a constant, an interface or a class cannot be decided by the shape of a
line. The provider's table of the languages that answer that question said
Python, Java and Go — and if the TypeScript front end had answered it, the
TypeScript clauses would have flipped to the compiler oracle and the corpus's
own declaration would have been overridden by the tool. The provider now
publishes that table (`DOCUMENT_SYMBOL_LANGUAGES = ['python', 'java', 'go']`),
the style measurement asks the compiler only for the languages in it, and the
report says why: *"the seam does not answer the symbol question for
typescript; the text measurement decides it"*.

**The arm is held still by its own suite.** `test/lsp-typescript.test.mjs`
(22 checks) builds a TypeScript project in a temporary directory — its own
`tsconfig.json`, a module boundary, an interface with an implementation
elsewhere, and a JavaScript pair — and asks all four operations across that
boundary, then the same question in a `.js` file. `test/lsp-provider.test.mjs`
(section 12, 99 checks) holds the routing: the extension table, the three
language ids, the seam's own routing of a TypeScript question, and the named
refusal for a candidate that is not there.

**The gate recorded the movement.** `test/fixtures/health-baseline.json` is
re-recorded as G30: `tools/lsp/index.mjs` 1 240 → 1 474 lines,
`tools/code-style/semantic.mjs` 769 → 778 lines, the new module
`tools/lsp/typescript-semantics/typescript-semantics.mjs` at 666 lines (its
longest function, `readProject`, is 46 lines from line 212), and the shipped
JavaScript set moves from 15 modules and 11 013 lines to 16 modules and
11 922 lines.

## The evidence

The compiler the bundle carries, as npm reports it:

```
dsh-swarm-workflow@2.0.0 D:\project\dsh-plugins\dsh-swarm-workflow
`-- typescript@5.9.3
```

The arm, measured by the suite, naming the compiler it measured with:

```
SUITE ARM: the TypeScript front end's answers = RAN (D:\project\dsh-plugins\dsh-swarm-workflow\node_modules\typescript, version 5.9.3)
SUITE CHECKS: 22
ALL CHECKS PASSED (22)
```

The compiler's own answers, asked through the provider outside the suite — the
definition across the module boundary, and the hover (the compiler's own quick
info, with the declaration's documentation):

```
{"kind":"locations","locations":[{"uri":"file:///D:/project/dsh-plugins/dsh-swarm-workflow/test/fixtures/lsp/ts/base.ts","range":{"start":{"line":7,"character":16},"end":{"line":7,"character":21}}}],"resolvedWorkspaceUri":""}
{"kind":"hover","hover":{"contents":"(alias) greet(name: string): string\nimport greet\n\ngreet says hello to the name.","range":{"start":{"line":4,"character":9},"end":{"line":4,"character":14}}}}
```

The whole suite, with no environment variable set:

```
  style-check.test.mjs   295 checks
  lsp-provider.test.mjs   99 checks
  lsp-python.test.mjs     37 checks
  lsp-java.test.mjs       16 checks
  lsp-go.test.mjs          9 checks
  lsp-typescript.test.mjs  22 checks
  host-runtime.test.mjs   14 checks
  28 test suites, 2212 checks executed

ALL SUITES PASSED (28 suites, 2212 checks)
```

The suite is green and no arm was skipped: the runner prints
`ARM SKIPPED, NOT VERIFIED` when any arm was skipped, and it did not.

## What was not done

* The compiler the bundle carries is the 5.x line. The 7.x native port is not
  what this front end drives; a copy of it is refused by the capability check
  rather than by its version, so the decision is made by what the compiler can
  answer, not by what it calls itself.
* The arm answers four operations and **not** the symbol question, so the
  TypeScript style clauses stay on their text pass until the corpus declares a
  compiler oracle for them. The provider publishes the table of the languages
  that answer that question, so the corpus's declaration and the tool's table
  are one thing to read.
* The bundle was not re-packed into a tarball and not re-installed into the
  profile. The profile holds the plugin as a link to this checkout, so the
  compiler the provider finds is this checkout's own
  `node_modules/typescript`; a packed install would carry the dependency and
  npm would fetch the compiler itself.
* A session's tool set is assembled when the session starts, so the running
  app needs a **new session** before the `swarm_lsp` tool answers a TypeScript
  question. The code is live in the checkout now; the session that asks is the
  one that has to be new.
