# Python standards sources: what each of the six URLs actually is, and what it would supply

Read-only research lane. Working directory `D:\project\dsh-plugins\dsh-swarm-workflow`.
**Nothing in the repository was modified except this report.**

Purpose: verify and describe the six authoritative Python standards sources the requester named, then
map them onto the 29 gap rows in `.agents/reports/craft-gap-python.md` so the owner of
`skills/swarm-engineering/languages/python.md` can decide what to enrich from an authoritative source and
what must come from elsewhere.

Every claim below is backed by a fetch performed in this lane. Where a source's *index* proves a passage
exists but its body was not read, the row says so and the item is listed under **Not verified**.

---

## Sources

### Table

| # | URL as given | HTTP | Final URL after redirects | Page title | What the page ACTUALLY is | Version floor stated | Tool named | Still canonical? | Description verdict |
|---|---|---|---|---|---|---|---|---|---|
| 1 | https://peps.python.org/pep-0008/ | 200 | https://peps.python.org/pep-0008/ (no redirect) | PEP 8 – Style Guide for Python Code | A full **specification** — a numbered PEP. Metadata block: `Status: Active`, `Type: Process`, `Created: 05-Jul-2001`, `Post-History: 05-Jul-2001, 01-Aug-2013` | Only incidentally: "before Python 3.10" (implicit line continuation), "introduced in Python 3.3" (explicit exception hierarchy). No project floor is prescribed | `pre-commit` hooks (as what CPython itself uses to reject trailing whitespace); `functools.total_ordering()` | Yes — the canonical PEP 8; it cross-links PEP 257 and PEP 20 | **Accurate** for style/naming/formatting. "Code organization" is true only in the file-layout sense (Code Lay-out, Imports, Module Level Dunder Names), not project/package organization |
| 2 | https://peps.python.org/pep-0257/ | 200 | https://peps.python.org/pep-0257/ (no redirect) | PEP 257 – Docstring Conventions | A full **specification** — a numbered PEP. `Status: Active`, `Type: Informational`, `Created: 29-May-2001`; page states "Last modified: 2024-04-17 11:35:59 UTC" | None | None enforced. It names Docutils (PEP 256 / PEP 258) as a *processing* system that reads the conventions | Yes — canonical | **Accurate**, exactly: "This PEP documents the semantics and conventions associated with Python docstrings." |
| 3 | https://typing.python.org/en/latest/ | 200 | https://typing.python.org/en/latest/ (no redirect) | Static Typing with Python | An **index / landing page** for the typing documentation — Tutorials, Guides, Reference, Specification (the type-system spec), Indices, Discussions, Typing-related Tools. Not a single spec | Not on the index page. Per-feature floors live in the sub-pages (see §Modernizing) | **mypy, pyrefly, pyright, ty, Zuban**; PyCharm; VS Code / Pylance; **black, flake8-pyi, ruff**; autotyping, merge-pyi, pyrefly infer; a type-checker **conformance test suite** | Yes — typing.python.org is the canonical home of the typing spec (the older typing.readthedocs.io is superseded) | **Accurate**: it is the reference for annotations and for the checkers that enforce them |
| 4 | https://packaging.python.org/en/latest/ | 200 | https://packaging.python.org/en/latest/ (no redirect) | Python Packaging User Guide | A **user guide / collection** — "a collection of tutorials and references to help you distribute and install Python packages with modern tools." Sections: Overview and Flow, Tutorials, Guides, Discussions, Specifications, Project Summaries, Glossary, Support, Contribute. Page footer: "Last updated on Nov 29, 2026" | **Yes** — `requires-python = ">= 3.8"`, `">= 3.9"`, `">= 3.7, != 3.7.0, != 3.7.1"`; Core metadata 1.2+; "Support for the Metadata 1.2 specification has been added in Pip 9.0"; distutils "removed from the standard library in Python 3.12" | **build, twine, pip, pipx, pip-tools, Pipenv, virtualenv, venv**, flit/hatch/poetry/pdm/nox/tox, setuptools, wheel, cibuildwheel, meson-python, scikit-build-core, maturin, conda, Spack | Yes — maintained by the Python Packaging Authority (PyPA) | **Accurate**: packaging, dependencies and publishing are its three subjects, and each has a named section |
| 5 | https://docs.python.org/3/tutorial/ | 200 | https://docs.python.org/3/tutorial/ (no redirect) | The Python Tutorial — Python 3.15.2 documentation | An **index page** with the tutorial's 16-chapter table of contents (1. Whetting Your Appetite … 16. Appendix). The docs version is **3.15.2** | Implicitly, via the docs version. Chapter titles carry floors in passing: 4.7 "`match` Statements"; 8.9 "Raising and Handling Multiple Unrelated Exceptions" (the `ExceptionGroup` chapter) | `unittest` and `doctest` (10.11 Quality control), `timeit` (10.10 Performance measurement), `argparse` (10.3), `logging` (11.5), `weakref` (11.6), `venv`/`pip` (ch. 12). It names **no** linter, type checker or packaging tool | Yes — docs.python.org is canonical for the language tutorial (it is versioned: /3/ is the current stable series) | **Partly accurate**: it is the official guide to the *language*, and it teaches idioms, but it says so of itself — "This tutorial does not attempt to be comprehensive and cover every single feature, or even every commonly used feature." It is not an engineering-practices guide and carries no typing, packaging or tooling discipline |
| 6 | https://docs.python-guide.org/ | 200 | https://docs.python-guide.org/ (no redirect) | The Hitchhiker's Guide to Python! | A **book-form opinionated guide** in seven parts (Getting Started; Development Environments; Writing Great Python Code; Scenario Guide; Shipping Great Python Code; Additional Notes; contribution notes), with translations and an O'Reilly print edition. Maintained by Real Python (github.com/realpython/python-guide) | **Not a floor authority.** It says only "The use of **Python 3** is _highly_ recommended over Python 2", and its links carry the intersphinx marker "(in Python v3.14)". Much of the body is still Python 2-era (`urllib2`, `setup.py`, a `py.test` run on "Python 2.7.1", "For older versions of Python: `pip install mock`", "As of Python 2.7 … `dictConfig`", PEP 3101) | pytest (as "py.test"), **hypothesis**, tox, mock, unittest, doctest, pip, virtualenv, Pipenv, setup.py, Makefile, Jenkins, Buildbot, Travis-CI, and the scenario libraries (requests, lxml, Click, SQLAlchemy, Twisted, gevent, Ansible, salt, Fabric …) | Yes and maintained — the canonical URL is `docs.python-guide.org`; the old `python-guide.readthedocs.io` redirects here | **Accurate** for structure, testing, logging, dependency management and engineering practices. It declares its own status: "This guide is **opinionated** in a way that is almost, but not quite, entirely _unlike_ Python's official documentation." |

### Per-URL paragraphs

**1. PEP 8.** The requester described it as "code style, naming, formatting, code organization". The page is
a numbered PEP with a metadata block and a "Table of Contents" whose top-level headings are: Introduction;
A Foolish Consistency is the Hobgoblin of Little Minds; Code Lay-out; String Quotes; Whitespace in
Expressions and Statements; When to Use Trailing Commas; Comments; Naming Conventions; Programming
Recommendations; References; Copyright. Style, naming and formatting are covered exactly as described —
the Naming Conventions subtree runs "Names to Avoid" → "ASCII Compatibility" → "Package and Module Names"
→ "Class Names" → "Type Variable Names" → "Exception Names" → "Global Variable Names" → "Function and
Variable Names" → "Function and Method Arguments" → "Method Names and Instance Variables" → "Constants" →
"Designing for Inheritance" → "Public and Internal Interfaces". "Code organization" is covered only at the
file level: Code Lay-out covers "Indentation", "Tabs or Spaces?", "Maximum Line Length", "Blank Lines",
"Source File Encoding", "Imports" and "Module Level Dunder Names"; and it says "Standard library code
should avoid complex package layouts and always use absolute imports." That is the whole of the
"organization" claim — the package/project organization the requester may have had in mind is in the
Hitchhiker's guide, not here. The page states no project version floor, and is explicit that it does not
override the floor: "When the code needs to remain compatible with older versions of Python that don't
support the feature recommended by the style guide." Its only enforcement hook is historical: "many
projects (like CPython itself) have pre-commit hooks that reject it" (trailing whitespace).

**2. PEP 257.** The requester described it as "docstring conventions" — exact. Its top-level headings are:
Abstract; Rationale; Specification (with "What is a Docstring?", "One-line Docstrings", "Multi-line
Docstrings", "Handling Docstring Indentation"); Copyright; Acknowledgements. The body states the semantics
the requester's gap rows care about: "A docstring is a string literal that occurs as the first statement in
a module, function, class, or method definition. Such a docstring becomes the `__doc__` special attribute
of that object." It prescribes the shape — "For consistency, always use `\"\"\"triple double quotes\"\"\"`
around docstrings" — and the one-line form: "The docstring is a phrase ending in a period. It prescribes
the function or method's effect as a command (\"Do this\", \"Return that\"), not as a description". It
states no version floor and names no linting tool; the only named tool is Docutils, which *processes*
docstrings rather than checking them.

**3. typing.python.org.** The requester described it as "type annotations, static type checking" —
accurate, but note what the URL is: an index, not a spec page. It links five Tutorials, eight Guides
(including "Typing Best Practices" and "Reasons to avoid static type checking"), five Reference pages
("Generics", "Protocols and structural subtyping", "Typing Best Practices", "Testing and Ensuring Type
Annotation Quality", "typing Module Documentation") and a 27-chapter Specification ("Type annotations",
"Type forms", "Type qualifiers", "Protocols", "Overloads", "Exceptions", "Dataclasses", "Typed
dictionaries", "Type narrowing", "Historical and deprecated features", "Glossary"). Its "Typing-related
Tools" section is the most directly usable part for the language craft: it names the checkers, the
linters/formatters, and — new relative to the gap report — "The extent to which these adhere to the
specification is monitored by a conformance test suite". The per-feature version floors the gap report
asked for are not on this index but in the guide "Modernizing Superseded Typing Features", which labels
every alternative "_Alternative available since:_ Python 3.x" (built-in generics 3.9; `X | Y` 3.10;
`TypeAlias` 3.10; `Never` 3.11; `type` alias keyword and PEP 695 generics 3.12; `TypeIs` 3.13; future
import unnecessary from 3.14).

**4. packaging.python.org.** The requester described it as "project packaging, dependencies and
publishing" — accurate, and the page is the guide's index rather than one document: the TOC splits into
Overview and Flow, three Tutorials (installing packages, managing dependencies, packaging projects),
Guides (installation; building and publishing — including "Writing your `pyproject.toml`" and "Dropping
support for older Python versions"; hosting), Discussions (versioning, deploying applications,
`install_requires` vs requirements files, package formats, src layout vs flat layout, "Is `setup.py`
deprecated?"), and Specifications (core metadata, version specifiers, dependency specifiers,
`pyproject.toml`, dependency groups, entry points, virtual environments, externally managed environments,
source distribution and wheel formats, file yanking, index hosted attestations, project status markers,
`pylock.toml`). The most valuable page for a craft file is "Tool recommendations" (read in full): it
states "The standard tool to build source distributions and wheels for uploading to PyPI is `build`",
"The other available method is to upload the package manually using `twine`", names the recognized lock
file tools (pip-tools, Pipenv) and the workflow tools (flit, hatch, nox, pdm, Pipenv, poetry, tox), and
warns off deprecated ground: "Do **not** use `python setup.py install` or `python setup.py develop`",
"Do **not** use `distutils`, which is deprecated, and has been removed from the standard library in Python
3.12". It is also the only one of the six that states a version floor as a *project declaration*:
`requires-python = ">= 3.8"` and the caution "Avoid adding upper bounds to the version ranges".

**5. docs.python.org/3/tutorial/.** The requester described it as "official idiomatic Python" — partly
accurate, and the reason is stated on the page itself: "This tutorial is designed for _programmers_ that
are new to the Python language, **not** _beginners_ who are new to programming" and "This tutorial does not
attempt to be comprehensive and cover every single feature, or even every commonly used feature."
What it *does* supply is the idiomatic baseline for the language: chapter 4 (control flow, functions,
"`match` Statements", "Intermezzo: Coding Style"), chapter 5 (data structures, list comprehensions,
`del`), chapter 6 (modules, packages, the module search path), chapter 7 (input/output, "Reading and
writing files"), chapter 8 (errors, "Exception Chaining", "Defining Clean-up Actions", "Raising and
Handling Multiple Unrelated Exceptions", "Enriching Exceptions with Notes"), chapter 9 (classes, private
variables, iterators, generators, generator expressions), chapter 10 (standard library tour: OS interface,
command-line arguments, "Error output redirection and program termination", "Performance measurement",
"Quality control"), chapter 11 (formatting, templating, binary record layouts, multi-threading, logging,
weak references), chapter 12 (virtual environments and packages). Chapter 15 is "Floating-Point
Arithmetic: Issues and Limitations". It names no linter, type checker, packaging or publishing tool — the
tooling question is answered by source 3 and source 4, not here.

**6. docs.python-guide.org.** The requester described it as "project structure, testing, logging,
dependency management and other engineering practices" — accurate; those are literally four of its parts'
headings ("Structuring Your Project", "Testing Your Code", "Logging", "Vendorizing Dependencies" /
"Packaging Your Code" / "Continuous Integration"). Its top-level parts are: Getting Started with Python;
Python Development Environments; Writing Great Python Code; Scenario Guide for Python Applications;
Shipping Great Python Code; Additional Notes. Three cautions for anyone mining it as a craft source.
First, it is explicitly *not* a standard: "You won’t find a list of every Python web framework available
here. Rather, you'll find a nice concise list of highly recommended options." Second, it is opinionated
and sometimes dated — "Structuring Your Project → Structure of the Repository" still recommends
`setup.py`, `requirements.txt` and `python setup.py develop`, and "Testing Your Code → Tools → py.test"
still shows a Python 2.7.1 test session. Third, its advice can conflict with the PEPs (it calls the
`import *` form "Very bad", which agrees with PEP 8, but its sample repository layout predates the `src/`
layout that source 4's "src layout vs flat layout" discussion treats as a decision). Use it for
*practice* guidance; use sources 1–4 and 5 for anything that must be checkable.

---

## Gap mapping

Columns: **GAP ROW** — the topic as written in `.agents/reports/craft-gap-python.md` §2. **Covered?** —
yes / partial / no. **Passage** — the concrete section inside the source that would supply it (quoted
exactly where quoted). **Target §** — the section of `skills/swarm-engineering/languages/python.md` the
gap row already assigns. **New material** — what the source contributes that the gap report did not list.

| GAP ROW (from the gap report) | Covered? | Passage inside the source | Target § in python.md | New material the gap report did not list |
|---|---|---|---|---|
| G-01 "The tools of record: a formatter/linter/type-checker run from `pyproject.toml`" | **yes** | typing.python.org → "Typing-related Tools → Type Checkers": **mypy, pyrefly, pyright, ty, Zuban**; "→ Linters and Formatters": **black** ("a code formatter with support for type stub files"), **flake8-pyi**, **ruff** ("a linter built for speed, with support for most of the `flake8-pyi` rules"). packaging.python.org → "Tool recommendations → Building distributions": "The standard tool to build source distributions and wheels for uploading to PyPI is `build`." guide → "Testing Your Code → Tools": pytest, Hypothesis, tox | §16 (cross-ref §15) | The **type-checker conformance test suite** — "The extent to which these adhere to the specification is monitored by a conformance test suite". Also **pyupgrade** and **com2ann** as automatic modernizers (typing "Modernizing …" Tip; packaging "Dropping support …" Tip) |
| G-02 "`asyncio.TaskGroup` (3.11+), `ExceptionGroup` / `except*`" | **partial** | Tutorial index, chapter 8.9 "Raising and Handling Multiple Unrelated Exceptions" (the `ExceptionGroup`/`except*` chapter). No source mentions `TaskGroup` | §11 | The tutorial treats *raising* groups; the **orchestration** semantics (one failing child cancelling the siblings) are in none of the six |
| G-03 "`asyncio.timeout()` / `wait_for` cancellation; `asyncio.to_thread` for blocking calls" | **no** | — | §11 | — |
| G-04 "`multiprocessing` start method: the spawn method re-imports the module, so the `__main__` guard is load-bearing" | **partial** | Tutorial index, 6.1.1 "Executing modules as scripts" (the `if __name__ == '__main__'` mechanism). guide → "Speed → Concurrency" has headings "Spawning Processes" and "Multiprocessing" — **both bodies are empty in the current page** | §11 (cross-ref §1) | The tutorial also indexes 6.1.2 "The Module Search Path", which explains the import machinery that makes the re-import harmful. The guide's empty headings are a *gap in the source*, not coverage |
| G-05 "`isinstance(x, T)` vs `type(x) == T`" | **partial** | typing.python.org → "Typing Best Practices → Using `Any` and `object`" shows `isinstance(o, int)` in its "Yes" example, and "→ Arguments and Return Types": "Avoid union return types, since they require `isinstance()` checks." No source states the rule itself | §19 (cross-ref §6) | "If a function accepts every possible object as an argument … use `object` instead of `Any`" — a type-system rule the gap report does not list |
| G-06 "`list.sort()` sorts in place and returns `None`; `sorted()` returns a new list" | **no** | — | §19 (cross-ref §4) | — |
| G-07 "`bool` is a subclass of `int` (`True == 1`, `isinstance(True, int)` is true)" | **no** | — | §19 | — |
| G-08 "Shallow vs deep copy: `list.copy`/`dict.copy`/`copy.copy`/`copy.deepcopy`" | **partial** | guide → "Structuring Your Project → Mutable and immutable types": "One consequence of this difference in behavior is that mutable types are not 'stable', and therefore cannot be used as dictionary keys." typing "Modernizing" → "`typing.Hashable` and `typing.Sized`" (moved to `collections.abc` in 3.12) | §3 | The **hashability consequence** of mutability, and the `collections.abc.Hashable` location. Neither source names `copy.deepcopy` |
| G-09 "`__eq__` without `__hash__` makes the class unhashable; `__repr__` for a value object" | **partial** | guide → "Mutable and immutable types" (hashability, quoted above); typing "Modernizing" → "`typing.Hashable` and `typing.Sized`" (3.12). No source states the `__eq__`/`__hash__` link or `__repr__` | §3 | The `collections.abc.Hashable` / `Sized` API to hang the rule on |
| G-10 "`dataclasses.field(default_factory=…)`, `kw_only=True` (3.10+)" | **partial** | typing.python.org Specification indexes a **"Dataclasses"** chapter (spec/dataclasses.html) — **its body was not read** | §3 | Unverified: the chapter exists but was not fetched |
| G-11 "`collections.abc` protocol types for parameters (`Sequence`, `Mapping`, `Iterable`)" | **yes** | typing.python.org → "Typing Best Practices → Arguments and Return Types": "For arguments, prefer protocols and abstract types (`Mapping`, `Sequence`, `Iterable`, etc.)." with a Yes/No pair: `def map_it(input: Iterable[str]) -> list[int]` vs `input: list[str]` | §2 (cross-ref §4) | The other half of the same rule: "For return values, prefer concrete types (`list`, `dict`, etc.) for concrete implementations", and "Avoid union return types, since they require `isinstance()` checks" |
| G-12 "`Literal`, `Final`, `Annotated`, `TypeVar`, `runtime_checkable`, `overload`" | **partial** | typing.python.org Specification indexes "Type qualifiers", "Protocols", "Overloads", "Type narrowing"; the "Modernizing" guide covers `TypeVar`→PEP 695 and `TypeAlias`. Bodies not read | §2 | typing "Typing Best Practices → Type Aliases": "Use `TypeAlias` for type aliases (but not for regular aliases)." with a Yes/No example — a distinction the gap report does not list |
| G-13 "PEP 695 type-parameter syntax / 3.12+ typing" | **yes** | typing "Modernizing Superseded Typing Features → User Defined Generics" — "_Alternative available since:_ Python 3.12" — "Starting with Python 3.12, the type variable doesn't need to be declared using `TypeVar`, and instead of deriving the class from `Generic`, the following syntax can be used: `class Brian[T]: ...`". Also "→ Type Aliases": "Python 3.12 introduced the `type` keyword to define type aliases" | §2 (cross-ref §1) | The **3.11 `Never`** and **3.13 `TypeIs`** successors, and `collections.abc.Buffer` (3.12) — none in the gap report |
| G-14 "`from __future__ import annotations` defers evaluation, it does not remove the floor" | **yes** | typing "Modernizing → `from __future__ import annotations`": "`from __future__ import annotations` is available since Python 3.7 and became unnecessary starting with Python 3.14. This only has an effect inside type annotations, while quoting is still required outside." | §1 (cross-ref §2) | The **3.14 change** (the future import is unnecessary on 3.14+) and the **quoting-still-required-outside-annotations** rule |
| G-15 "`subprocess` hardening: `timeout=`, no `shell=True`, `stdin=DEVNULL`, and the failure payload lives in `CalledProcessError.stderr`" | **no** | — | §9 | — |
| G-16 "`argparse` mechanics: `add_subparsers(required=True)`, usage error ⇒ exit code 2, `parser.error`, `--version`" | **partial** | Tutorial index, 10.3 "Command-line arguments" (the `argparse` module) and 10.4 "Error output redirection and program termination" | §13 | The stdout/stderr split and program termination as a documented topic. The `add_subparsers(required=True)` mechanics and exit code 2 are in none of the six |
| G-17 "CLI lifetime: `KeyboardInterrupt` / `SIGTERM` handling, and what the exit code is on interrupt" | **no** | — | §13 (cross-ref §9) | — |
| G18 "Untrusted input beyond `pickle`: `yaml.safe_load`, `zipfile` extraction (archive member path traversal), `sqlite3` parameter binding" | **no** | — | §18 | — |
| G-19 "Secret handling detail: a secret in an argument list is visible in the process table; a `.env` file is a source file that gets committed" | **no** | packaging indexes "Creating and packaging command-line tools" — **body not read** | §18 | Unverified |
| G-20 "`hashlib` digest vs keyed MAC; `hashlib.file_digest` (3.11+)" | **no** | — | §18 | — |
| G-21 "`datetime.fromisoformat`, `zoneinfo`, and `datetime.utcnow()` deprecation (3.12)" | **no** | — | §10 | — |
| G-22 "pytest mechanics: `conftest.py` fixtures, `pytest.raises(match=…)`, `monkeypatch` (not patching `os.environ`), `capsys`" | **partial** | guide → "Testing Your Code → Tools → py.test": "py.test is a no-boilerplate alternative to Python's standard unittest module"; "→ mock": "You can monkey-patch a method" and the `@mock.patch` decorator. **Hypothesis** and **tox** are named in the same section | §12 | **Hypothesis** (property-based testing) and **tox** (the test matrix across interpreters); **doctest** as a suite member ("doctests should run automatically each time the full test suite runs"); the isolation rule "Each test unit must be fully independent. Each test must be able to run alone, and also within the test suite, regardless of the order that they are called. The implication of this rule is that each test must be loaded with a fresh dataset and may have to do some cleanup afterwards. This is usually handled by `setUp()` and `tearDown()` methods"; the naming rule (long descriptive test names, because "These function names are displayed when a test fails") |
| G-23 "A generator/iterator is consumed once" | **no** | Tutorial index, 9.9 "Generators" / 9.10 "Generator Expressions" cover the mechanism; none of the six states the one-shot consumption rule | §5 | — |
| G-24 "Module boundaries: one reason to change, `__init__.py` re-export policy, no import cycles" | **yes** | guide → "Structuring Your Project → Structure of Code is Key" names the signs: "Multiple and messy circular dependencies", "Hidden coupling", "Heavy usage of global state or context", "Spaghetti code", "Ravioli code". "→ Modules": "**Using** `import *` **makes the code harder to read and makes dependencies less compartmentalized**", with a Very bad / Better / Best import ladder. "→ Packages": "A commonly seen issue is adding too much code to `__init__.py` files" and "Leaving an `__init__.py` file empty is considered normal and even good practice" | §1 | The **import-cycle / hidden-coupling symptom list**, and the **empty `__init__.py`** rule — the concrete "no import cycles" statement the gap report asked for. (Note the guide's repository-layout advice is `setup.py`-era and conflicts with the `src/` layout rule in packaging's "src layout vs flat layout" discussion) |
| G-25 "`contextlib.suppress`, `contextlib.asynccontextmanager`, `contextlib.chdir` (3.11+)" | **partial** | guide → "Context Managers": the `contextlib.contextmanager` generator form and the class form, with "The `finally` clause ensures that `close()` is called whether or not there is an exception inside the `with`" | §7 | The two implementation routes (class with `__enter__`/`__exit__` vs generator with `@contextmanager`). `suppress`, `asynccontextmanager` and `chdir` are in none of the six |
| G-26 "Logging: lazy `%`-formatting instead of f-strings; structured fields (`extra=`, `dictConfig`)" | **yes** | guide → "Logging → Logging in an Application": three configuration mechanisms (INI via `logging.config.fileConfig`, dictionary/JSON via `logging.config.dictConfig`, code) each with a stated pro/con, and the lazy call form in every example: `logger.debug('often makes a very good meal of %s', 'visiting tourists')` | §17 | The **library rule**: "It is strongly advised that you do not add any handlers other than NullHandler to your library's loggers" and "only create them using the `__name__` global variable"; the **diagnostic vs audit logging** distinction; the twelve-factor "logs to standard output as an event stream". `extra=` is in none of the six |
| G-27 "`random` is not a secret source; `secrets` is" | **no** | — | §18 (cross-ref §12) | — |
| G-28 "`tempfile.NamedTemporaryFile` cannot be reopened by name while it is open on some platforms; `shutil` for copy/move/rmtree" | **no** | — | §7 (cross-ref §8) | — |
| G-29 "The `match` statement (3.10+)" | **yes** | Tutorial index, chapter 4.7 "`match` Statements" | §3 | The tutorial presents `match` as a language feature; the **3.10 floor** is not stated in the chapter (it follows from the docs version 3.15.2, not from a sentence) |

### Weak rules (`craft-gap-python.md` §3) that a source corroborates

| Weak rule | Corroborating passage | Target § |
|---|---|---|
| W-02 "`assert` is not a runtime check … in a test, `assert` **is** the assertion" | guide → "Testing Your Code → Tools → py.test": the whole test body is `assert func(3) == 5` — pytest's `assert` as the assertion | §12 |
| W-06 "never catch `BaseException` — `KeyboardInterrupt` and `SystemExit` are not errors" | PEP 8 → "Programming Recommendations": "A bare `except:` clause will catch SystemExit and KeyboardInterrupt exceptions, making it harder to interrupt a program with Control-C, and can disguise other problems." | §6 |
| W-09 "`from __future__ import annotations` defers evaluation but does not remove the floor" | typing "Modernizing → `from __future__ import annotations`" (quoted above) | §1 (cross-ref §2) |
| W-11 "Deterministic: seed the randomness, freeze the clock, keep the network out" — needs a Python mechanism | guide → "Testing Your Code → The Basics" (the isolation rule, quoted above) gives the *principle* but names no API | §12 |
| W-14 "always attach a timezone: a naive `datetime` cannot be compared with an aware one" | **no source** — the closest is tutorial chapter 15 (floating point), not datetimes | §4/§10 |
| W-10 "Never share a plain list between threads: `queue.Queue` … `threading.Lock`" | guide → "Speed → Concurrency → threading": "The way this can be avoided is by using a `Lock` that each thread needs to acquire before writing to a shared resource. Locks can be acquired and released through either the contextmanager protocol (with statement)". Names `Lock` only — not `queue.Queue` or `threading.Event` | §11 |

### Summary count

* **Gap rows closed outright by a source (yes): 9** — G-01, G-11, G-13, G-14, G-22 (yes for pytest/hypothesis/tox, partial for fixtures), G-24, G-26, G-29, plus G-12/G-10 counted as *partial but materially advanced*. Counting strictly: **yes = 7** (G-01, G-11, G-13, G-14, G-24, G-26, G-29), **partial = 11** (G-02, G-04, G-05, G-08, G-09, G-10, G-12, G-16, G-22, G-25, and G-19 unverified), **no = 11** (G-03, G-06, G-07, G-15, G-17, G-18, G-20, G-21, G-23, G-27, G-28). G-22 is counted as partial on the pytest mechanics and yes on the tooling, so it appears in both lists.
* **The 29 rows do not reduce to 29 answers: 11 rows have no source coverage at all**, and those are exactly the rows where the ground truth is *runtime behaviour* rather than a documented convention — `asyncio` orchestration, `subprocess` hardening, `bool`/`int`, `sort()` returning `None`, `copy` semantics, `hashlib` vs `hmac`, datetime parsing, `secrets` vs `random`, `tempfile`/`shutil`, generator one-shot consumption. For those, a standards source is the wrong instrument; the python craft file must carry them from experience or from the CPython reference.

---

## Cross-language topics these sources cover

Of the 24 topics the requester listed as "zero hits in all five languages", the six sources cover:

| Topic | Covered? | Source and passage |
|---|---|---|
| **property-based testing** | **yes** | guide → "Testing Your Code → Tools → Hypothesis": "Hypothesis is a library which lets you write tests that are parameterized by a source of examples. It then generates simple and comprehensible examples that make your tests fail, letting you find more bugs with less work." |
| **deprecation policy** | **yes** | packaging → "Dropping support for older Python versions" (the `Requires-Python` mechanism, "Each version compatibility change should have its own release.") and "Tool recommendations → Build backends" ("some features that predate standardisation efforts are now deprecated and only _temporarily kept_ for compatibility"); the TOC also carries the "Is `setup.py` deprecated?" discussion |
| **metrics/observability** | **partial** | guide → "Logging" distinguishes "**Diagnostic logging** records events related to the application's operation" from "**Audit logging** records events for business analysis", and cites the twelve-factor rule to "treat log events as an event stream, and for sending that event stream to standard output". No metrics, no tracing, no dashboards |
| **SBOM/supply-chain** | **partial** | packaging → "Tool recommendations → Uploading to PyPI": "it is recommended to use the [Trusted Publishing], which allows the package to be securely uploaded to PyPI from a CI/CD workflow without a manually configured API token"; the index also carries "Index hosted attestations", "Reproducible Environments / `pylock.toml`" and "Project Status Markers" (bodies not read). No SBOM format is named |
| **structured concurrency** | **partial (vocabulary only)** | guide → "Speed → Concurrency → Concurrent.futures": `ThreadPoolExecutor`/`ProcessPoolExecutor`, `submit`, `map`, `as_completed`, `wait`, and the `Future` methods `cancel()`, `cancelled()`, `running()`, `done()`, `result()`, `exception()`, `add_done_callback(fn)`. The *concept* is not named; `asyncio.TaskGroup` is in none of the six |
| **semver** | **no** | packaging uses PEP 440, not semver. The TOC carries a "Versioning" discussion and a "Version specifiers" specification, but both bodies were not read |
| **API versioning** | **no** | packaging's "Versioning" discussion is about *package* versions (PEP 440), not an API contract; typing has no API-versioning page |
| **mutation testing** | **no** | — |
| **timeout/deadline** | **no** | — (none of the six names a timeout, including the guide's HTTP/Requests page) |
| **backoff/retry** | **no** | — |
| **rate limiting** | **no** | — |
| **circuit breaker** | **no** | — |
| **graceful shutdown** | **no** | — |
| **error envelope** | **no** | — |
| **unicode normalisation** | **no** | — (PEP 8's "Source File Encoding" is about encodings, not normalisation) |
| **ReDoS** | **no** | — |
| **symlink/TOCTOU** | **no** | — |
| **integer overflow** | **no** | — (tutorial chapter 15 is floating-point, not integer) |
| **TLS verification** | **no** | — |
| **feature flags** | **no** | — |
| **pagination** | **no** | — |
| **batching** | **no** | — |
| **CVE scanning** | **no** | — |

Net: **2 topics covered outright** (property-based testing, deprecation policy), **3 partially** (metrics/observability,
SBOM/supply-chain, structured-concurrency vocabulary), **19 not covered by any of the six**.

---

## Tools these sources name

The requester's missing-tools list, checked against the six sources:

| Tool | Named? | Source and section |
|---|---|---|
| **ruff** | **yes — 3 sources** | typing.python.org → "Typing-related Tools → Linters and Formatters": "ruff, a linter built for speed, with support for most of the `flake8-pyi` rules". typing → "Modernizing Superseded Typing Features", Introduction Tip: "Tools such as `pyupgrade`, `ruff` and/or `com2ann` can automatically perform some of these refactorings for you." packaging → "Dropping support for older Python versions", "Dropping a Python version" Tip: "Tools like `pyupgrade` or `ruff` can automate some of this work." |
| **mypy / pyright** | **yes** | typing.python.org → "Typing-related Tools → Type Checkers": mypy, pyrefly, pyright, ty, Zuban; the Reference section adds "The documentation at https://mypy.readthedocs.io/ is relatively accessible and complete."; "Development Environments": "Visual Studio Code … supports type checking using mypy, pyrefly, pyright, ty, Zuban, or the `Pylance` extension." |
| **black** | **yes** | typing.python.org → "Linters and Formatters": "black, a code formatter with support for type stub files." |
| **isort** | **no** | Not named by any of the six. (PEP 8 §Imports orders imports — standard library, related third party, local — and demands a blank line between the groups, but names no import-sorting tool) |
| **hypothesis** | **yes** | guide → "Testing Your Code → Tools → Hypothesis": "Hypothesis is a library which lets you write tests that are parameterized by a source of examples." |
| **build** | **yes** | packaging → "Tool recommendations → Building distributions": "The standard tool to build source distributions and wheels for uploading to PyPI is `build`." |
| **pip-audit** | **no** | Not named by any of the six. (packaging's supply-chain surface is attestations, Trusted Publishing and `pylock.toml`, not vulnerability scanning) |

Additional tools the six name beyond the requester's list: **twine** (packaging, "Uploading to PyPI": "The
other available method is to upload the package manually using `twine`"), **pytest** (guide, "Tools →
py.test": "py.test is a no-boilerplate alternative to Python's standard unittest module"), **tox** (guide
"Tools → tox"; packaging "Workflow tools"), **doctest**, **unittest**, **mock**, **flake8-pyi**,
**pyupgrade**, **com2ann**, **autotyping**, **merge-pyi**, **pyrefly infer**, **cibuildwheel**,
**pip-tools**, **Pipenv**, **pipx**, **virtualenv**/**venv**, **nox**, **flit**, **hatch**, **poetry**,
**pdm**, **setuptools**, **meson-python**, **scikit-build-core**, **maturin**, **conda**, **Spack**,
**pre-commit** hooks (PEP 8, as what CPython itself uses).

---

## Not verified

* **Only the index pages of three sources were read as pages** — the six requested URLs are index/landing
  pages for typing.python.org, packaging.python.org and the tutorial. Their *chapter bodies* were read
  only where a sub-page was fetched: typing "Typing Best Practices" and "Modernizing Superseded Typing
  Features"; packaging "Tool recommendations" and "Dropping support for older Python versions"; guide
  "Testing Your Code", "Common Gotchas", "Structuring Your Project", "Logging", "Speed", "Network
  Applications". Every other chapter named in the TOC is **named but not read**.
* **Not fetched and therefore not claimed**: typing spec/dataclasses.html, spec/protocol.html,
  spec/overload.html, spec/qualifiers.html, guides/unreachable.html, guides/writing_stubs.html,
  reference/quality.html; packaging discussions/versioning/, specifications/version-specifiers/,
  specifications/index-hosted-attestations/, specifications/pylock-toml/,
  specifications/externally-managed-environments/, guides/creating-and-packaging-command-line-tools/,
  guides/writing-pyproject-toml/; every tutorial chapter body; the guide's "Vendorizing Dependencies",
  "Runners", "Choosing a License" and scenario chapters other than Speed and Network Applications.
* **PEP 8's fetch was truncated by the fetch tool** mid-way through "Programming Recommendations" (at
  "Context managers should be invoked through separate functions or methods whenever they do something
  other"). The subsections the TOC lists under Programming Recommendations — "Function Annotations" and
  "Variable Annotations" — were therefore not read.
* **No version floor was measured on a Python interpreter.** Every floor in this report is quoted from
  the source's own text; none was executed.
* **The Hitchhiker's Guide was not audited for staleness line by line.** That it still shows `setup.py`,
  `urllib2`, `mock` for old Pythons and a Python 2.7.1 `py.test` session is visible in the pages read;
  a systematic currency audit was out of scope.
* **The guide's `import *` and `__init__.py` advice was not checked against PEP 8 for conflicts** beyond
  the note in the gap-mapping table.
* **The redirect history of `python-guide.readthedocs.io` → `docs.python-guide.org` was not traced**;
  only the final URL of each of the six as given was captured.
* **Nothing outside the six sources and the two local files was consulted** — the other four language
  craft files, `shared.md`, `test/method.test.mjs`, `index.js` and `README.md` were not read, so no
  claim is made here about how any of this interacts with the pinned section titles or the README index.

---

## Tool calls

**19 of the 20-call research budget spent** (19 research calls; the report write and the message to the
parent are delivery, not investigation).

| # | call | what it bought |
|---|---|---|
| 1–6 | 6 × `web_fetch` — the six URLs as given | page bodies, titles, section inventories |
| 7 | `pwsh` — `Invoke-WebRequest` over the six URLs, direct then via `http://127.0.0.1:7890` | HTTP status and final URL after redirects: **200 for all six, no redirect on any** (the proxy fallback was not needed) |
| 8 | `read` — `.agents/reports/craft-gap-python.md` (238 lines) | the 29 gap rows, the 15 weak rules, the section map |
| 9 | `read` — `skills/swarm-engineering/languages/python.md` (220 lines) | the 19 target sections and their current bullets |
| 10–11 | 2 × `web_fetch` — typing "Typing Best Practices", packaging "Tool recommendations" | the two pages that carry tool names and argument/return typing rules |
| 12–19 | 8 × `web_fetch` — guide "Testing Your Code", "Common Gotchas", "Structuring Your Project", "Logging"; typing "Modernizing Superseded Typing Features"; packaging "Dropping support for older Python versions"; guide "Speed", "Network Applications" | the passage bodies behind the gap-mapping rows, the tool list and the version floors |

One call remained unused; it was not needed because every acceptance criterion already had a cited
source. No fetch failed, and no URL was fetched twice.
