# r25 — the name inside an import statement resolves, or refuses by name

Date: 2026-12-12. Work item: R-25-2 (`task-92`). Requirement: `.agents/requirements/lab-go-cross-and-import-name.md`.

## The requirement, and what it did not allow

A name inside an import statement must resolve, through `goToDefinition`, to what it names,
where the language makes it decidable; where it does not, the front end must refuse with a
reason that names the operation, never answer an empty set silently. The corpus is not
changed by this round, and the r24 behaviours stay.

## What changed

### Python — `tools/lsp/python-semantics/python-semantics.py`

The lane's diagnosis, confirmed by the coordinator's own measurement:

- `_import_site` put every import site on the STATEMENT's line with the alias's column. A
  parenthesised import (`from textmetrics.core import (` … `count_words,` … `)`) left the
  alias's own line with no site, so `occurrence_at` found nothing and the answer was an
  empty set — a silent one. A one-line import was never affected, which is why the r24 check
  passed.
- `_across_module_definition` answered a plain `import pkg.mod` with the import statement
  itself, and `_attribute_definition` returned `None` — a silent empty set again.

The change: a `Refusal` exception; `_import_site` takes the alias's own line, column and end
column; `_across_module_definition` raises `Refusal` instead of answering nothing and
answers the imported module's own file (`_imported_module_location`) for a plain import;
`_attribute_definition` is rebuilt on `_module_chain`/`_chain_module` and raises `Refusal`
instead of returning `None`; `answer()` catches `Refusal` and answers
`{"error": "<operation>: <reason>"}`.

The seam needed no change: `tools/lsp/index.mjs` maps a front end's `{"error": …}` onto
`failure.code = 'LSP_COMPILER_ERROR'` with that message.

### Go — `tools/lsp/go-semantics/go-semantics.go`

`identAt` matches only `*ast.Ident` and `*ast.SelectorExpr`, so a cursor on an import PATH
refused with "the cursor at line %d character %d is not on an identifier" — a refusal that
named no operation. A cursor on an import ALIAS answered the alias's own position: the
import statement, not what it names.

The change: the compiler now remembers each imported package's CLAUSE. The source importer
records `clauses[importPath] = the clause's name` when it checks a package from source
(`sourceImporter.check`), and the compiler reads it (`compiler.clauses`). `importPathAt`
tells an import path from an identifier; a cursor on a path refuses, naming the operation;
an import that names a package under another name answers that package's clause.

### Java — `tools/lsp/java-semantics/JavaSemantics.java`

For an import, the innermost tree at the cursor is a `JCFieldAccess`. A package segment binds
a `PACKAGE` element, and the old answer was a silent empty set; a static import member binds
nothing at all, and the old answer was a silent empty set too.

The change: a name that names a package refuses (`packageNameAnswer`), and a name the
compiler binds nowhere refuses (`unboundNameAnswer`) — both naming the operation. A position
that holds no name at all still answers the true empty set: that is the r24 contract, and the
provider suite's own check ("a position the compiler cannot resolve claims no location")
caught the first version of this change, which refused there too. `holdsName` now tells the
two apart: the tree under the cursor is a name when it is an identifier, a qualified name, an
imported member or an import.

## The measurement (the coordinator's own, over the working tree's provider)

The provider was asked through `askCompiler` from `tools/lsp/index.mjs`, the same seam the
host uses.

| question | before | after |
| --- | --- | --- |
| Python: the alias in a parenthesised import (`tests/test_public_api.py:40:5`) | an empty set | `src/textmetrics/core.py:47:5` |
| Python: the use site (`:271:12`) | `core.py:47:5` | `core.py:47:5` (unchanged) |
| Python: the attribute (`:271:39`) | `core.py:47:5` | `core.py:47:5` (unchanged) |
| Python: findReferences at `core.py:47:5` | 12 locations | 12 locations, the alias site among them |
| Go: the alias in an import | the alias's own position | the imported package's clause |
| Go: the import path | "not on an identifier" | `goToDefinition: … is on an import path; an import path names a package, not a declaration` |
| Java: the type in an import | the declaration | the declaration (unchanged) |
| Java: the package segment | an empty set | `goToDefinition: … names a package, not a declaration` |
| Java: a static import member | an empty set | `goToDefinition: … is on nothing the compiler binds` |

## The checks, and the proof that they can fail

| suite | checks | the new checks | the red proof |
| --- | --- | --- | --- |
| `test/lsp-python.test.mjs` | 37 | 8 | the expected file, line and text were mutated → FAILED 8 of 37 |
| `test/lsp-go.test.mjs` | 9 | 2 | the expected clause column and the expected refusal text were mutated → FAILED 2 of 9 |
| `test/lsp-java.test.mjs` | 16 | 3 | the expected declaration column and the two expected refusal texts were mutated → FAILED 3 of 16 |

Every mutation was reverted and the file was checked for the mutation's absence afterwards.

`node test/run.mjs` → `24 test suites, 2045 checks executed`,
`ALL SUITES PASSED (24 suites, 2045 checks)`.

## What is left open

- A Go package that is loaded from export data rather than from source has no clause in this
  front end's compiler, so the import that names it answers the refusal "whose clause is not
  among the sources this front end compiled".
- Java's static import member is bound by javac nowhere: the member's USE resolves, and the
  import itself refuses by name rather than answering nothing.
- The Python attribute form whose root is not an import still answers an empty set. That is
  the r24 behaviour, and it is not a name inside an import statement.
