# LSP — the compiler-backed provider (round `global-design r20`)

Date: 2026-12-11
Work item: `lsp-compiler-provider`
Requirement set: `.agents/requirements/lsp-compiler-provider.md` (R-LSP-1 .. R-LSP-6)
Board task: `task-66`
Design of record: `.agents/designs/plugin-global-design.md` (the r20 amendment)

## 1. The instruction and the choice

The evaluation of round r19 (`.agents/reports/lsp-frontier-evaluation.md`) ended with
three options and one verdict: the native LSP stack is the right front end for a lane's
navigation and the wrong one for the style measurement — the corpus's fifteen decided
rules are statements about sets of declarations, and the seam's four point operations
carry no set-of-declarations answer, so the seam decides 0 of the 15 and a grammar
decides 15.

The user (m14028): *"I think we should follow the B because the base should be from the a
compiler, the clone has been done, please check D:\project\deepseek-harness to finish the
config first"*.

Option B was chosen: the "customed compiler frontier" as an agent capability — a seam
the plugin talks to, backed by a provider that answers from a **compiler's** semantic
model rather than from a language server or a text search. The user's ordering was
explicit: the **configuration first**, then the provider.

## 2. The configuration, as measured

The configuration is on the user's own desktop profile
(`C:\Users\leroy\.dsh\profiles\desktop`), and it is done.

**What was installed.** `dsh plugin --profile desktop add '@deepseek-ai/dsh-lsp@0.2.1-rc.5'`
succeeded under the host's own supply-chain policy (pnpm 11.28.5, a 78-entry lockfile,
42.6 s). The version is not a guess: it is the only published line whose peer set this
host can accept. The host runs cordis **4.0.5** and its `dsh-*` set at **0.2.1-rc.5**, and
`0.2.1-rc.5` of the LSP packages peers exactly on cordis `~4.0.5` plus the `dsh-*` set at
`0.2.1-rc.5`. The install produced one side effect, reported to the user at the time:
`billion-context` moved from `0.1.218` to `^0.1.219`.

**How it composes.** The CLI answered, and the answer changed the design:

> dsh: warning: @deepseek-ai/dsh-lsp declares no dsh.bundle — installed as a plain
> dependency, not a profile layer

So a name in `dsh.profile.bundles` mounts **nothing** for this package: a probe profile
with `bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-lsp"]` dumped 361 composed
lines with zero `lsp` entry. The inert `bundles` edit to the desktop profile was
therefore **reverted** — the bundles array is back to base, web-app, billion-context,
dsh-swarm-workflow, graph-memory and experimental-agent-team-profile — and the seam is
composed by a **patch insert** instead:

```yaml
# The LSP seam: the service the compiler-backed provider registers on.
# The package declares no dsh.bundle manifest, so it composes through this
# insert; dsh.profile.bundles alone would not mount it.
- insert:
    - id: lsp
      name: '@deepseek-ai/dsh-lsp'
```

**No second instance.** The profile's `node_modules\@deepseek-ai` holds exactly one
package — `dsh-lsp`. No cordis, no `dsh-llm`: the seam's peers resolve to the host's own
copies in the asar, so there is nothing to reconcile. The lockfile records
`@deepseek-ai/dsh-lsp@0.2.1-rc.5` and `billion-context@0.1.219`.

## 3. The deployment shape, measured in the running host

Four facts were measured in the installed host (the probe profile booted with
`dsh --profile probe web --port 1699 --no-open`), not assumed:

1. **The seam activates** from the patch insert. A failed entry only warns ("1 entry did
   not activate"); the seam entry was silent, i.e. it mounted.
2. **The consumer receives the seam even when it mounts later.** This is the shape that
   matters, because the plugin's own patch is a bundle layer and the profile's patch layer
   comes after it. A consumer that waits with `ctx.inject(['lsp'], fiber)` got the service
   (`childCtx.lsp=PRESENT`) and a round trip through it
   (`{"kind":"locations","locations":[{"uri":"file://x.probe", …}],"resolvedWorkspaceUri":"x.probe"}`),
   with the probe entry composed *before* the seam entry — the reverse order also worked.
3. **The seam is bound to the host's own Cordis.** `registerProvider` succeeded, and the
   seam's registration path reserves inside `ctx.effect(...)` — that is only possible when
   the seam shares the host's Cordis instance. The duplicate-instance risk that the
   evaluation flagged is retired by this measurement, not managed by a policy.
4. **The seam routes by the file's final extension and releases on dispose.** After the
   provider was disposed, the same query reported `no LSP provider handles "x.probe"` with
   the code `LSP_UNAVAILABLE`.

One more fact shaped the plugin's side: reading `ctx.lsp` in a plugin body throws
`cannot get property "lsp" without inject` unless the **patch entry** declares
`inject: ['lsp']`. The plugin's own `export const inject` is a different mechanism, and
the house pattern (`ctx.inject(wanted, fiber)`) needs neither. So the plugin waits for
the seam the way it waits for every other service, and a host without the seam costs the
plugin nothing.

## 4. The code that landed

### 4.1 The analyzer — `tools/lsp/python-semantics.py` (797 lines)

The provider needs a compiler, not a search. For Python the compiler that is already on
the machine is the interpreter itself, and its front end is two trees: `ast` for the
program's shape and the positions, `symtable` for the scopes the compiler resolved and
the names bound in them. The analyzer drives both and answers from the pair. A module's
own file is found with `importlib.util.find_spec`, so an import can be answered with a
place on disk.

The protocol is one JSON request on stdin and one JSON answer on stdout, written as
ASCII bytes. The positions in the request are **zero-based** (the seam's convention) and
so are the ranges in the answer. The kinds it records are `KIND_DEF`, `KIND_CLASS`,
`KIND_PARAM`, `KIND_ASSIGN`, `KIND_IMPORT`, `KIND_USE`, `KIND_ATTRIBUTE` and
`KIND_EXCEPT`.

Two details are the interpreter's, not the plugin's, and the analyzer carries both:

* the tree counts a column in **bytes** and the seam counts in **UTF-16 units**, so the
  analyzer converts before it answers (`Source.utf16_col`);
* a comprehension had no scope of its own before Python 3.12 and has one after, so the
  analyzer carries `COMPREHENSION_HAS_SCOPE = sys.version_info < (3, 12)` and pairs the
  scopes accordingly. The interpreter measured on this machine is **Python 3.12.14**.

The analyzer's failures are named, never swallowed: an unreadable file, a file that does
not parse, and a request the analyzer cannot answer each come back as
`{"error": "<the failure>"}`, and a crash is caught and reported as
`{"error": "<Type>: <message>"}`.

The file is read the way **the compiler reads it**, not the way a text editor happens to
save it. `read_source(path)` reads the bytes and decodes them with the encoding
`tokenize.detect_encoding` names, so a UTF-8 byte-order mark and a
`# -*- coding: latin-1 -*-` cookie are both ordinary Python. This was a defect the
coordinator's own probe found: with the plain UTF-8 read the analyzer answered a file
saved with a mark `the compiler cannot parse this file: invalid non-printable character
U+FEFF (line 1)` — and a BOM is ordinary Python (PEP 263) and is what a Windows editor
writes by default. The fix is in §5.3, with its proof.

### 4.2 The provider — `tools/lsp/index.mjs` (430 lines)

The module exports the pieces the plugin and the suite need: `SWARM_LSP_PROVIDER_ID`
(`swarm-compiler-python`), `PYTHON_EXTENSIONS` (`{'.py': 'python'}`), `LSP_OPERATIONS`,
`ANALYZER_SCRIPT`, `resetInterpreterCache()`, `pythonCandidates(options)`,
`resolvePythonInterpreter(options)`, `resolveFilePath(request)`,
`runAnalysis(request, options)`, `toSeamResult(answer, request)` and
`createCompilerProvider(options)`.

**The interpreter is found, not assumed.** The candidates are tried in this order: the
explicit `DSH_PYTHON`; the runtime beside the running node (the plugin is usually running
under the host's own node, whose `dependencies/python` is the interpreter that was
shipped with it); the Python the **DSH runtime** installed
(`~/.dsh/dsh-runtimes/*/dependencies/python`), which is how a plugin installed into that
host finds the interpreter even when it runs under any other node; and last the names
`python3` and `python` on `PATH`. Every path candidate is asked for its own version
(`-c "import sys"`), so a launcher that opens a window and exits is not mistaken for an
interpreter — which is exactly what the Microsoft Store aliases on `PATH` are on this
machine. The search happens **once** and the answer is kept: a navigation question is
asked many times in a session and the machine does not change its interpreter in the
middle of one. `options.candidates` replaces the machine's list, which is how the suite
asks about a machine that has none.

**The provider is the seam's shape.** It is `{id, extensionToLanguage, query(request,
signal)}`; `query` runs the analysis and turns the answer into the seam's result union —
`{kind:'locations', locations:[{uri, range}], resolvedWorkspaceUri}` for the three
navigations and `{kind:'hover', hover:{contents, range?}}` for the hover.

**Every failure names what is missing.** `LSP_COMPILER_UNAVAILABLE` (no interpreter: the
message names the interpreter, every candidate tried and the setting to set),
`LSP_COMPILER_FAILED` (the interpreter exited non-zero, with its own stderr),
`LSP_MALFORMED_RESPONSE` (the answer was not JSON) and `LSP_COMPILER_ERROR` (the
analyzer named the failure). None of them returns an answer with no locations: an empty
answer is the false claim "there is no definition here", and a caller cannot tell it
apart from the answer a compiler gives when a symbol really has none. This is the one
place where the requirement file and the code disagreed, and the disagreement is
recorded as **Amendment 1** in `.agents/requirements/lsp-compiler-provider.md`.

### 4.3 The tool and the wiring — `index.js` (+307 lines)

`swarm_lsp` is the fifth tool, the last entry of the definitions array (the names array
and the definitions array share one order). Its parameters are `operation` (the four),
`file_path`, `line`, `character` and `workspace_root`; the required ones are the
operation, the file and the two coordinates. The output schema is a **flat object** —
`kind`, `locations`, `resolvedWorkspaceUri`, `hover` — because the house's rule for a
tool's output schema is `type: 'object'`, not a bare `oneOf`. The render prints the
places as `uri:line:character` or the hover text.

The execute path is where the two coordinate systems meet. The **model** counts from 1;
the **seam** counts from 0 in UTF-16 units. The tool validates that the operation is one
of the four and that the coordinates are one-based, finds the seam with
`optionalService(ctx, 'lsp')`, resolves the workspace root (the named one, else the
host's own `workingDirectory.ensure`), converts to zero-based and asks the seam. A seam
failure is re-thrown with the seam's own code (`swarm_lsp could not answer:
LSP_UNAVAILABLE: …`), never renamed.

The provider is registered where the other services are registered: after the tools loop
in `apply(ctx)`, through `registerWhenAvailable(ctx, ['lsp'], 'swarm-compiler-provider', …)`,
which waits for the service instead of sampling it. The provider module is imported
**lazily** inside that fiber, so a provider module that fails to load costs one reported
refusal (`swarm: the host refused to register the compiler-backed language server
provider: <reason>`) and not the plugin's other four tools. A host **without** the seam
loses nothing: the tool is not built (`SWARM_TOOL_SERVICES.agents_lsp = 'lsp'`), the
provider is never registered, and the other four tools register exactly as before.

### 4.4 The suite and the fixture

`test/lsp-provider.test.mjs` (543 lines, 39 checks) drives the plugin against a **fake
seam** that models the host's own validation (a non-empty id, a duplicate id refused
with `LSP_CONFLICT`, at least one extension matching `^\.[^./\\]+$` with a non-empty
language, routing by the file's final extension, `LSP_UNAVAILABLE` when nobody claims
the file) and a `ModelContext` that mounts the plugin's own `apply(ctx)`.

The fixture `test/fixtures/lsp/shadowing.py` (46 lines) is built so that a text search
and the compiler disagree: a module-level `value = 1` (line 12) that a function rebinds
to `value = 2` (line 17) and uses (line 18); a function that uses the **module's**
`value` (line 23); a use of the builtin `len` (line 28); an `import helper` (line 9)
whose module has its own file (`test/fixtures/lsp/helper.py`); a class `Shape` (line 31)
with a method `area` (line 34); an **annotated** call `shape.area()` (line 41) whose
annotation names the class; and an **untyped** call `value.area()` (line 46) whose
receiver has no type the compiler could use.

One file was deleted rather than kept: `tools/lsp/analyzer.py` (528 lines) had no
`__main__` guard, produced no output when it was run, and nothing imported it. It is
superseded by the analyzer above, and keeping it would have shipped a file that reads
like a second front end and answers nothing.

## 5. The verification

### 5.1 The suite run

`node test/run.mjs` → **`ALL SUITES PASSED (19 suites, 1693 checks)`**. The new suite
reports:

```
SUITE ARM: the compiler's answers = RAN (C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe)
SUITE CHECKS: 39
ALL CHECKS PASSED (39)
```

The arm RAN: the compiler's own answers were checked on this machine, not skipped for
want of an interpreter.

The compiler's answers, measured (the fixture's lines are 1-based, as a reader sees
them; the wire positions are zero-based):

| The question | The compiler's answer | What a text search would have said |
| --- | --- | --- |
| the `value` used inside `shadow()` (line 18) | the **local** binding, line 17 | the first `value` in the file, line 12 |
| the `value` used in `reads_the_module_name()` (line 23) | the module binding, line 12 | the first `value`, line 12 |
| the references of the local binding | lines 17 and 18 alone | lines 12, 17, 18 |
| the references of the module binding | lines 12 and 23 alone | lines 12, 17, 18 |
| the builtin `len` (line 28) | **no location**; the hover says `builtin len` | line 28 (a use of the word) |
| `import helper` (line 9) | the imported module's own file | the word `helper` in the file |
| `shape.area()` (line 41) | the method at line 34, **through the annotation** | the word `area` |
| `value.area()` on the untyped receiver (line 46) | nothing — the compiler cannot type the receiver | the word `area` |

The last row is the provider being honest: the compiler has no type for an unannotated
parameter, so the answer is no location, and the provider returns that rather than a
guess.

### 5.2 The requirement verdicts

| Requirement | Verdict | The evidence |
| --- | --- | --- |
| **R-LSP-1** the provider is registered on the seam | met | the suite mounts the plugin against the fake seam: exactly one registration, a non-empty id equal to `SWARM_LSP_PROVIDER_ID`, the provider claims `.py` → `python` and no other extension, and the seam routes a Python query to the provider's `query` with the language id `python`. A file nobody claims is the seam's own `LSP_UNAVAILABLE` |
| **R-LSP-2** a host without the seam loses nothing | met | the suite mounts `apply(ctx)` against a context with no `lsp`: the other four primitives register and **no** LSP tool is registered. The house's `gating.test.mjs` still asserts the four primitives, and `swarm-tools.test.mjs` asserts that a host without the `lsp` service builds no `swarm_lsp` |
| **R-LSP-3** the answers come from a compiler, not from text | met | the analyzer's own source: `ast` and `symtable` (`_pair_symtables`), and the measurements in §5.1 — the shadowed name resolves to the local binding, the builtin claims no location, the annotation resolves the method |
| **R-LSP-4** the tool speaks the model's coordinates and the seam's failures | met | the suite calls the tool with one-based coordinates (18/12) and sees zero-based positions (17/11) reach the provider; the operation, the workspace root and the signal are forwarded; an unknown operation, a blank file, a zero line and a zero character are each refused with a message that says which; a seam failure surfaces the seam's own `LSP_UNAVAILABLE` |
| **R-LSP-5** the provider never guesses | met, **as amended** | `createCompilerProvider({candidates: []})` refuses with the code `LSP_COMPILER_UNAVAILABLE` and a message naming `no Python interpreter was found`, `DSH_PYTHON` and every candidate tried; no answer claims a location. Amendment 1 records the change of shape (a refusal rather than an empty answer) and the reason |
| **R-LSP-6** the suite proves it and can fail | met | §5.3 |

### 5.3 The check that can fail

One expectation in `test/lsp-provider.test.mjs` was broken on purpose: the shadowing
check was pointed at the **module-level** binding — the answer a textual search would
give — and the suite was run:

```
SUITE CHECKS: 38
FAILED 1 of 38 checks
  FAIL the shadowed name resolves to the binding the compiler made — [16]
```

The detail `[16]` is the **zero-based** line of the local binding (line 17 in the file),
which is the proof of two things at once: the check discriminates, and the provider was
answering with the compiler's binding while the expectation asked for the text's. The
expectation was restored and the suite was green again
(`ALL CHECKS PASSED (38)`, `SUITE ARM: the compiler's answers = RAN`).

**A second expectation, broken the same way.** The byte-order-mark check was added
because the coordinator's own probe of the analyzer's failure paths found the defect it
guards against (§4.1): with the plain UTF-8 read the analyzer could not parse a file
saved with a mark, and the file is ordinary Python. The fix was taken away on purpose
(the one line that decodes with the tokenizer's encoding was replaced by a plain
`raw.decode("utf-8")`) and the suite was run:

```
SUITE CHECKS: 39
FAILED 1 of 39 checks
  FAIL a file with a byte-order mark is read the way the compiler reads it — [] — the compiler cannot parse this file: invalid non-printable character U+FEFF (line 1)
```

and with the fix restored, `ALL CHECKS PASSED (39)`.

That proof also found a second defect, in the suite itself: the first run of it did not
report at all — the raised `LSP_COMPILER_ERROR` came out of the check as an unhandled
rejection and the process died before the report. A suite that crashes on a regression
cannot report one. The suite's `ask()` now catches a raised failure and returns an
answer that claims nothing with the reason attached, and the new `describe(answer)`
helper puts that reason into the report, so a regression is a **reported failed check**
(the line above) and never a crash.

### 5.4 The records that moved

The module-coverage baseline moved because the tree moved, and the movement is recorded
in the baseline itself (`updatedBy`, `updatedAt`, `previous`, `previousNote`), in this
report and in the ledger row:

* one shipped module is new: `tools/lsp/index.mjs`, 430 lines, longest function
  `runProcess` (47 lines);
* `index.js` grew from 2 234 to **2 538** lines, and `buildSwarmToolDefinitions` from
  676 to **856** lines (the last fifteen of them are the render, which prints the places
  one-based and grouped by file);
* the shipped set moves from 12 modules and 7 657 lines to **13 modules and 8 391
  lines**. No other recorded span moved.

The README moved with it: the suite count (`18 suites` → `19 suites`), a new `###
swarm_lsp` section, a row in the file tree for `tools/lsp/`, and the Tests prose that
now names what the LSP suite holds still. The analyzer itself (`python-semantics.py`) is
a Python file, so it is not a module the gate measures — it ships because `tools/` ships,
and the provider finds it beside itself.

### 5.5 The deployed seam, exercised

The suite's fake seam is a model of the seam's contract. The seam itself — the
package that is installed in this host's desktop profile
(`@deepseek-ai/dsh-lsp` 0.2.1-rc.5, `lib/index.js`) — was therefore driven
directly against the plugin's real provider, with the two peer imports it
cannot resolve outside the host (`@deepseek-ai/cordis`'s `Service` and
`@deepseek-ai/dsh-llm`'s `HarnessError`) stubbed and the context reduced to the
one method the seam calls (`ctx.effect`). The seam's own validation, routing and
disposal ran; only the container around it was reduced:

```
REGISTERED ok, id = swarm-compiler-python extensions = {".py":"python"}
ANSWER {"kind":"locations","locations":[{"uri":"file:///D:/project/dsh-plugins/dsh-swarm-workflow/test/fixtures/lsp/shadowing.py","range":{"start":{"line":16,"character":4},"end":{"line":16,"character":9}}}],"resolvedWorkspaceUri":"file:///D:/project/dsh-plugins/dsh-swarm-workflow"}
UNAVAILABLE LSP_UNAVAILABLE | no LSP provider handles "D:/project/dsh-plugins/dsh-swarm-workflow/x.ts"
CONFLICT LSP_CONFLICT | an LSP provider with id "swarm-compiler-python" is already registered
INVALID LSP_INVALID_PROVIDER | an LSP provider id must be a non-empty string
INVALID LSP_INVALID_PROVIDER | LSP provider "x" maps extension ".py" to an empty language id
DISPOSED LSP_UNAVAILABLE | no LSP provider handles "D:/project/dsh-plugins/dsh-swarm-workflow/test/fixtures/lsp/shadowing.py"
```

Six facts, all of them the seam's own doing: the deployed seam accepted the
provider; it routed the `.py` question to it and the answer came from the
compiler (the shadowed name resolved to the **local** binding at zero-based
line 16, not the module's); a file no provider claims is `LSP_UNAVAILABLE`; a
second registration of the same id is `LSP_CONFLICT`; a malformed provider is
`LSP_INVALID_PROVIDER`; and the disposer released the route, after which the
same question is `LSP_UNAVAILABLE` again.

The same deployed seam was then put behind the **plugin's own tool**, with the
plugin applied to a host context that carries the real seam instance. This is
the whole path a lane takes — the model's coordinates in, the compiler's answer
out — and it ran against the seam that is installed in this host's profile:

```
TOOLS ["swarm_worktree","swarm_task","swarm_graph","swarm_child","swarm_lsp"]
RESULT {"kind":"locations","locations":[{"uri":"file:///D:/project/dsh-plugins/dsh-swarm-workflow/test/fixtures/lsp/shadowing.py","range":{"start":{"line":16,"character":4},"end":{"line":16,"character":9}}}],"resolvedWorkspaceUri":"file:///D:/project/dsh-plugins/dsh-swarm-workflow","hover":{"contents":"","range":{"start":{"line":17,"character":11},"end":{"line":17,"character":11}}}}
RENDER "swarm_lsp goToDefinition D:/project/dsh-plugins/dsh-swarm-workflow/test/fixtures/lsp/shadowing.py:18:12\n  file:///D:/project/dsh-plugins/dsh-swarm-workflow/test/fixtures/lsp/shadowing.py\n    17:5"
REFUSED swarm_lsp does not know the operation "nonsense". Use one of: goToDefinition, findReferences, goToImplementation, hover.
REFUSED swarm_lsp needs the line of the name, and the line is one-based: the first line is 1, not 0. Got 0.
```

The tool was asked at line 18, character 12 — the model's own one-based
coordinates — and the answer came back with the compiler's zero-based range
(line 16, character 4), which the render prints as the one-based `17:5` the
caller can use. The probe was a throwaway and was deleted after it ran.

## 6. What this round does not prove

1. **Only Python.** The provider claims `.py` and only `.py`. The seam's contract is
   language-agnostic — an id, an extension map, a query — and that is the shape another
   language would extend, but no other language was implemented and no other language
   was measured.
2. **The analyzer is a front end, not a type checker.** It reports what the compiler
   resolved; it does not infer types the compiler did not. The untyped receiver in the
   fixture is the honest limit: no location, not a guess.
3. **The pairing of the two trees is a heuristic.** `symtable` and `ast` are separate
   trees; the analyzer pairs a scope with the node that opened it by position. It is
   right on the fixture and on the ordinary shapes; nothing in this round measures how
   often a file's scopes and nodes fail to line up, and a file that defeats the pairing
   would be answered wrongly rather than not at all.
4. **One Python version was measured.** 3.12.14. The comprehension-scope flag carries
   the 3.11 behaviour, but 3.11 was not run here.
5. **The provider was not driven through a live host session.** It was verified against
   the seam's own source (`packages/lsp/lsp/src/types.ts` and `index.ts`), against the
   suite's fake seam, and against the **deployed** seam package (§5.5) — the seam's own
   validation, routing and disposal ran against the real provider. What did not happen
   is a session in the running host: the host imports a plugin's code once per
   process, so the running GUI still holds the plugin as it was at its start, and
   restarting it would end the session this round is being reported in. The seam's own
   composition was measured in the running host in round r19.
6. **The prompt advertisement is out of scope.** `prompt-overlay.md` was not touched;
   the tool is registered and callable, and the prompt that names it is a separate
   change.
7. **On a host that ships the host's own `lsp` tool, the two overlap.** The host's
   `packages/lsp/tool-lsp` queries the same seam, so the provider this round lands also
   makes *that* tool answer Python questions — and the two tools now differ in their
   render: the host's prints the places one-based and grouped by file, and so does this
   plugin's `swarm_lsp` after the change this round made to match it. The plugin's copy
   exists because the plugin has to work in hosts that do not ship `tool-lsp`; on a host
   that does, a lane has two ways to ask the same question, and this round did not
   measure whether that is confusing.

## 7. The review

Two reviews stand behind this round. The first is the coordinator's own reading of the
tree: the code was read end to end, the round's claims were re-derived against the
sources they rest on, and the checks were broken on purpose to see them go red. The
second is an independent lane the round dispatched to do the same reading with its own
eyes. Both are recorded here — what each verified, what each found, and what neither
checked.

### 7.1 The coordinator's own review of the tree

**What was verified, and how**

* *The answers come from the compiler, not from the text.* `tools/lsp/python-semantics.py`
  was read end to end (805 lines). The binding is decided by the compiler's own symbol
  table: `_binding_scope` asks the symbol the compiler recorded whether the name is
  local to the scope, free in it, or global in it, and the class scopes are left out of
  the chain a nested function searches (`_enclosing_functions`), which is Python's own
  rule. The tree (`ast`) supplies the shape and the positions. The one place the line's
  text is read is the exact column of a name the tree does not place — the name after
  `def` or `class`, and the name an `as` binds (`_keyword_site`, `_import_site`). The
  binding is never read from the text.
* *Every failure names what is missing.* Each path was read and each was exercised: a
  file that cannot be opened ("the file could not be read: …"), an encoding the compiler
  cannot read ("the compiler cannot read this file: …"), a file that does not parse
  ("the compiler cannot parse this file: … (line N)"), a request that is not JSON ("the
  request is not JSON: …"), a request that is not an operation the analyzer answers
  ("unknown operation: …"), a malformed answer (`LSP_MALFORMED_RESPONSE`), a non-zero
  exit (`LSP_COMPILER_FAILED`), a machine with no interpreter
  (`LSP_COMPILER_UNAVAILABLE`, naming `DSH_PYTHON` and every candidate that was tried),
  and the seam's own codes (`LSP_UNAVAILABLE`, `LSP_INVALID_PROVIDER`, `LSP_CONFLICT`)
  surfaced unchanged. No path answers an empty locations result in place of a failure.
* *The seam's contract.* The provider's shape (`id`, `extensionToLanguage`, `query`) was
  read against the seam's own source and against the deployed package (§5.5), and the
  deployed seam's routing, validation and disposal ran against the real provider: a
  second registration is `LSP_CONFLICT`, an extension the provider does not claim is
  `LSP_UNAVAILABLE`, and once the disposer has run the reservation is gone.
* *The package carries the analyzer.* `npm pack --dry-run --json` lists 63 files, among
  them `tools/lsp/index.mjs` and `tools/lsp/python-semantics.py`; the provider finds the
  analyzer beside itself, so an installed plugin carries its own front end.
* *The checks can fail.* Two expectations were broken on purpose, each restored
  afterwards, and each red run is in §5.3.

**The findings** — three were fixed in this review, two are recorded as limits.

1. **Material — fixed: an unknown operation could be answered with an empty locations
   answer.** `answer()` asked the file about the operation only after it had found a name
   under the cursor, so a question it does not answer, asked where no name stands, came
   back as `{"kind": "locations", "locations": []}` — a claim ("there is nothing here")
   the compiler never made, and the one thing the provider's own documentation says it
   will not do. The analyzer now carries the four operations it answers (`OPERATIONS`)
   and refuses anything else before it reads a file; the provider surfaces the refusal
   as `LSP_COMPILER_ERROR`, the same code the other named failures use. The suite is
   green after the change (`ALL SUITES PASSED (19 suites, 1693 checks)`).
2. **Non-blocking — fixed: the module's own docstring overstated what the code does.**
   It said "Nothing in this module searches the text for a name", while `_keyword_site`
   and `_import_site` do read the line's text — for the column of a name the tree does
   not place, not for its binding. The sentence now says exactly that: no answer is
   bound by a text search; the text is read for one thing only, the exact column of a
   name after `def`/`class` or after an `as`.
3. **Non-blocking — fixed: two dead locals.** `binding_scope` was read and never used in
   `references_of` and in `implementation_of`; both are `_` now.
4. **Non-blocking — recorded, not fixed: the pairing of the two trees is positional.**
   The analyzer pairs a scope with the compiler's table by kind and line
   (`_pair_symtables`); a scope the compiler did not open, or one the analyzer opened and
   the compiler did not, is left unpaired and the answer falls back to the tree alone.
   This is §6.3 restated, and it is the honest limit of the design.
5. **Non-blocking — recorded, not fixed: an imported module is located next to the file
   only.** `_module_location` searches the analysed file's own directory, the way the
   interpreter searches the directory of the script it runs; a module installed elsewhere
   is not located, and the answer falls back to the import site itself — so
   `goToImplementation` on such an import names the import, not the module's file.

**What this review did not check**

* any language other than Python, and any Python other than 3.12.14 — the
  comprehension-scope flag carries 3.11's behaviour, but 3.11 was not run;
* a session in the running host (§6.5);
* how long an answer takes on a large file — every answer spawns an interpreter;
* a host that ships a provider for another language beside this one, beyond the seam's
  own routing by extension;
* the plugin's prompt advertisement (§6.6).

### 7.2 The independent lane

The round dispatched an independent lane to do the same reading with its own eyes. Its
brief: re-derive the seam's contract from the seam's own source
(`packages/lsp/lsp/src/types.ts` and `index.ts`); confirm that every answer comes from
the interpreter's front end and never from the text; hunt the check that cannot fail;
break one expectation on purpose and record the red output and the restore; and look
for the defects this section lists — an answer read out of the text instead of the
compiler's, an empty answer in place of a failure, a disposal that leaks, a coordinate
or UTF-16 error, a portability problem on another machine or another Python, and
anything that would break the plugin's other four tools on a host with no `lsp`
service. It was given board task `task-67` and exactly one write of its own:
`.agents/reports/lsp-compiler-provider-review.md`. It was told to change no shipped code,
no README, no requirement and no ledger row, and to commit nothing.

**It did not land.** The lane ran for over an hour, was steered once with the round's
changes and asked to report what it had even in part, was asked a second time to wrap
up with what it had, and wrote nothing: the report file never appeared and the lane
left no closing message. It was stopped.

The cost of the loss is exactly what it was dispatched for — a second pair of eyes on
the claims in §5, on the checks §7.1 re-derived, and on the defects §7.1 lists — and
nothing more, because the round's evidence never rested on it: the suite run, the two
red proofs, the deployed-seam probes and the packaging check were the coordinator's
own, and §7.1 is the coordinator's own reading of the same tree.

So the round has **one** review, not two, and the ledger row for this round says so.
What no review checked is in §7.1's last list and in §6. A second independent review is
the user's to start.


