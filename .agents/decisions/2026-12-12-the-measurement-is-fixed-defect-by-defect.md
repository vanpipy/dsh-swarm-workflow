# Decision — the measurement is fixed, defect by defect

Date: 2026-12-12
Work item: `style-lsp-defect-fixes`
Status: decided by the coordinator on the user's instruction (m20560: *"汇总一下问题 依次
进行修复"* — summarise the problems and fix them one by one); the implementation is in
the lanes named by `task-85`, `task-86`, `task-87`, `task-88`, `task-89` and `task-91`.

## The question

The r23 round put the style measurement on the compiler and then measured the result
against the swarm-lab tree. The round reports
(`.agents/reports/lsp-and-style-on-swarm-lab.md`,
`.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md`) found ten defects and one
batching item, and the user asked for them to be fixed one by one.

Each defect is a question about a RULE, not about a line of code: what a module-scope
name is (D1), what a path in a report points at (D2), what a walk visits (D3), what the
Python front end follows (D4), what happens to a file the compiler refuses (D5, D7), how
far a Java answer reaches (D6), whether the seam answers an operation it does not serve
(D8), who owns an underscore (D9), and how far a Go answer reaches (D10). This file
records the decisions, so that the next round inherits the rules and not the patches.

## The decision

1. **THE CONSTANT FORM IS THE TOOL'S OWN, AND IT IS A QUESTION ABOUT THE NAME.**
   A module-scope name in the constant form IS the constant; any other module-scope name
   is a variable, and a variable is snake_case. The tool's `isUpperSnakeCase`
   (`tools/code-style/detectors.mjs:54`), applied to the name with one leading underscore
   removed, is the authority — and the Python front end asks the same question
   (`is_constant_form`, `tools/lsp/python-semantics/python-semantics.py:110`). A binding
   is NEVER classified by its value: `LIMIT = compute()` is a constant because of its
   NAME. The consequence is stated rather than hidden: a constant is UPPER_CASE by
   construction, so the constant half of `python#15#1` cannot fail in the Python arm. The
   clause is pinned from the other side — a compliant module-scope constant is not
   reported — and the tool's own fixture says so in a comment
   (`test/style-check.test.mjs:519`).
2. **ONE PATH BASE PER REPORT.** Every path a report names — in `measured`, in a
   finding, in `refused`, and inside the oracle's reason — is the path the MEASUREMENT
   carries the file under, relative to the process working directory. The base is the
   invocation's base; two invocations from two directories produce two strings for the
   same file, and that is the price of a report you can read. The refusal MESSAGE quotes
   the compiler's own diagnostic and may carry an absolute path; the report's own fields
   do not.
3. **THE WALK VISITS SOURCE FILES.** `__pycache__`, `.venv`, `.git`, `node_modules`,
   `.pytest_cache` and the `.pyc` files are not visited (`tools/code-style/check.mjs:67`).
   A directory that is not source is not "not measured" — it is not seen at all, so it is
   named neither in `measured` nor in `notMeasured`.
4. **A PYTHON MODULE IS NAMED BY ITS PACKAGE ROOT, AND THE FRONT END FOLLOWS THE
   RE-EXPORT.** A module's name is the chain of packages that hold it (`src/pkg/core.py`
   is `pkg.core`), not the path under the request's root. A name re-exported by
   `__init__.py` resolves to the definition it was re-exported from, and the use sites
   are found THROUGH the re-export. The search space is the request's root, the project
   root and the parent of a `src` directory, because a src-layout project's tests live
   BESIDE its src — a search confined to the request's root would never find them.
5. **A FILE THAT DOES NOT COMPILE IS REFUSED, AND IT STAYS MEASURED.** The Java front
   end attaches a `DiagnosticCollector` to the compilation and refuses the file the
   compiler refused, naming the compiler's own diagnostic
   (`tools/lsp/java-semantics/JavaSemantics.java:1330`); a diagnostic in ANOTHER file of
   the package does not refuse the requested file, and a broken member is skipped in the
   package answer. The report keeps the file in `measured` (the text pass still decides
   what it can), lists the refusal in `refused`, and the language's oracle entry reads
   `mixed` with the reason naming the files the compiler refused and what it said.
6. **THE JAVA FRONT END ANSWERS A WHOLE PACKAGE FROM ONE QUESTION, AND IT CROSSES THE
   PACKAGES.** The source path is the file's own folder, the derived source root and the
   workspace root, so the `goToDefinition` answer is the same with the tree root and with
   the source root. The `documentSymbols` answer about a file names every file of its
   package — a consumer that expects one file's symbols must read `files` first. The
   price of the batching is the answer's width; the price of not batching was 4 772 ms
   for a package of three, against 1 573 ms for the one question.
7. **THE SEAM SERVES FOUR OPERATIONS AND REFUSES THE FIFTH.** The seam refuses
   `documentSymbols` with a message naming the operation and the four it serves. The
   refusal is a FAILURE (code `LSP_UNSUPPORTED_OPERATION`), not a third answer kind and
   not an empty locations answer. The provider's own in-process client still serves
   `documentSymbols`: the seam's contract and the tool's contract are different
   contracts, and the seam no longer answers for the tool.
8. **THE UNDERSCORE HAS ONE OWNER.** `java#15#1` owns a TYPE that holds an underscore;
   `java#15#2` owns a METHOD or a FIELD that holds an underscore; the constants are
   exempt from both. The corpus bullets are byte for byte as they were and the anchoring
   check is untouched — only the two `decides` strings move.
9. **THE GO FRONT END LOADS THE IMPORTERS: ONE HOP, AFTER THE TARGET.** The importers
   are collected from the module's own packages, checked AFTER the target (so the names
   they use are the names the target declares), and they share the target's `types.Info`
   — one object for the use site and the declaration it names. An importer that does not
   type-check is dropped to the export-data path instead of sinking the target's answer.

## The costs

- The Java package answer widens what it carries: a consumer that expects one file's
  symbols must read `files` first.
- The Go front end pays one `go list -e -json ./...` per question and at most one
  `go list -e -json -export` call.
- The Python front end walks the workspace; the walk stops at 400 files.
- The seam's refusal means a host that asks `documentSymbols` gets an error. That is the
  point of the refusal: an empty answer would have read as "there is nothing there".
- The report's path base is the process working directory, so a report is comparable
  within one invocation and not across two.
- The shipped JavaScript grew from 10 095 lines to 10 178 (`tools/code-style/check.mjs`
  456 → 491, `tools/code-style/semantic.mjs` 747 → 769, `tools/lsp/index.mjs`
  1 188 → 1 214); the health baseline carries the movement.

## The evidence

- **THE SUITE.** `node test/run.mjs` → `ALL SUITES PASSED (24 suites, 2032 checks)`, and
  the arms RAN: the Python compiler's answers, the Java front end's answers (`javac`,
  OpenJDK 17.0.19), the Go front end's answers (`go1.27.5`) and the seam's refusal.
- **THE RED PROOFS.** Every new check was proved red on a mutated expectation: the
  Python lane, three mutations (the module name, the re-export chain, the search space),
  2 + 4 + 1 checks red; the Java lane, three mutations (the refusal, the source root, the
  per-file asking), 5 + 7 + 3 checks red; the Go lane, eight mutations on a copy of the
  tree under `%TEMP%`, the pre-fix front end extracted byte-exactly from HEAD, with the
  tree's SHA-256 identical before and after; the seam lane, two mutations, 9 + 2 checks
  red; the style lane, eighteen mutations, every one of the 23 new checks red under at
  least one.
- **THE MEASUREMENT, DEFECT BY DEFECT.** The BEFORE is the published package 2.0.0
  (`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`), byte
  identical to the repo's tool and seam by SHA-256 per file; the AFTER is the repo.

  | defect | before | after |
  | --- | --- | --- |
  | D1 the constant form | 1 412 `python#15#1` findings, e.g. "variable 'LAB' is not snake_case" | 43, each a real violation ("class '_TaskAdvanceArgs' is not PascalCase") |
  | D2 the path base | 2 021 absolute and 751 relative paths | 0 absolute and 398 relative |
  | D3 the walk | 638 measured and 1 053 not-measured files | 112 measured and 331 not-measured |
  | D4 the Python imports | the use site answered with the import statement; the reference set named only the defining module | the use site answers `src/textmetrics/core.py:47`; the reference set names 12 sites, the call sites in the tests included |
  | D5 the broken Java file | `javabroken/Broken.java` decided as if it compiled | refused with the compiler's own diagnostic ("Broken.java:3:23: illegal start of type"); the file stays measured |
  | D6 the Java crossing | with the tree root the answer was empty ("package com.example.model does not exist") | the same answer with the tree root and with the source root (`pkg/a/A.java:7`) |
  | D7 the hidden refusal | the java oracle read `compiler` with NO reason | `mixed`, with the reason "the compiler refused on 1 of 5 files (…/Broken.java): …" |
  | D8 the seam's fifth operation | an empty locations answer | the refusal `this provider does not answer "documentSymbols"; it answers goToDefinition, findReferences, goToImplementation and hover.` |
  | D9 the underscore's owner | the type `Greeter_Tool` was reported under `java#15#2` | `java#15#1` names it ("type 'Greeter_Tool' is not PascalCase"); `java#15#2` names the method and the field |
  | D10 the Go crossing | the use site answered with the import line; the reference set named only the defining package | the selector answers `pkg/a/a.go:4`; the reference set names `pkg/b/b.go:6` |
  | the batching item | one file per question; 4 772 ms for a package of three | one question per package; 1 573 ms |

## What this decision does not do

- It does not add a fifth operation to the seam, and it does not make the seam serve
  `documentSymbols`.
- It does not change the corpus: the bullets are byte for byte as they were and the
  anchoring check is untouched.
- It does not make the constant clause of `python#15#1` failable in the Python arm.
- It does not prove, by a new check, the plural refusal list, the all-refused `text`
  oracle branch, or each skipped directory on its own; each is one check away.
- It does not answer a `goToDefinition` asked on the name inside an import statement
  (that answer is still empty); the recorded defect named the use site and the reference
  set, and both are fixed.
