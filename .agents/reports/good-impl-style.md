# The code-style family: what the style authorities demand

The style family is the one family whose authorities state, in writing, what a
good implementation *looks like* — the layout of a file, the shape of a name,
the grammar of a comment. The corpus already carries a good deal of it
(`skills/swarm-engineering/languages/*.md` §15 in every language, and
`shared.md` §3.12). What it does not carry is the **authority**: every style
bullet in the shipped corpus is stated as the plugin's own word, with no source
behind it. This report harvests the style authorities and says which of their
definitions the corpus already has, which it does not, and where each missing
one would have to land.

The criterion is the sibling report's (`.agents/reports/good-implementation-definitions.md`
§1.2): **a definition is admitted because an authority states it.** Checkability
is reported beside the definition (`enforced` / `observable` / `unenforceable`,
sibling §1.3) and is never the filter. Nothing below says a rule is good
because a tool can check it.

---

## Method

**What counted as a style definition.** A rule about the *text* of an
implementation: layout and file structure, indentation and line length, naming,
comment and documentation form, import and declaration order. Rules about
behaviour, concurrency, error semantics and API shape belong to the feature
family and are not harvested here.

**Where the authorities come from.** Thirteen style authorities across five
languages, every one fetched in this investigation with its status recorded:

| Authority | URL | HTTP |
| --- | --- | --- |
| PEP 8 | https://peps.python.org/pep-0008/ | 200 |
| PEP 257 | https://peps.python.org/pep-0257/ | 200 |
| Google Java Style Guide | https://google.github.io/styleguide/javaguide.html | 200 |
| Go Code Review Comments | https://go.dev/wiki/CodeReviewComments | 200 |
| Effective Go | https://go.dev/doc/effective_go | 200 |
| Google Go Style Guide | https://google.github.io/styleguide/go/guide | 200 |
| Uber Go Style Guide | https://raw.githubusercontent.com/uber-go/guide/master/style.md | 200 |
| Google TypeScript Style Guide | https://google.github.io/styleguide/tsguide.html | 200 |
| Microsoft TypeScript Coding Guidelines | https://github.com/microsoft/TypeScript/wiki/Coding-guidelines | 200 |
| typescript-eslint | https://typescript-eslint.io/ | 200 |
| Rust Style Guide (rustfmt's reference) | https://doc.rust-lang.org/style-guide/ | 200 |
| Rust API Guidelines | https://rust-lang.github.io/api-guidelines/ | 200 |
| Rust API Guidelines — checklist / documentation / naming | .../checklist.html · .../documentation.html · .../naming.html | 200 · 200 · 200 |
| Clippy | https://doc.rust-lang.org/clippy/ | 200 |

Two fetch notes, both verified here: the Uber guide must be fetched from the
`raw.githubusercontent.com` URL — the GitHub blob page returns 200 but renders
only the site's chrome, and the `main` branch and `/src/style.md` paths are
404. `go.dev/wiki/CodeReviewComments` times out intermittently and needs a
retry.

**How a quote was admitted.** Every quoted passage was cross-checked against the
fetched page in this investigation. Where the flattened text of a page was
ambiguous the passage is quoted short and exactly; where a source's own code
example could not be separated from its markup (the Java guide, the TS guide
and the Rust pages render their examples as HTML blocks) the row says the
example exists and is described, and does not reproduce it.

**How "already in the corpus" was decided.** By reading the shipped craft
files — the five language files and `shared.md` — in full, then grepping them
for each harvested rule's distinctive tokens (naming forms, indentation,
column limits, import grouping, `==`/`===`, `null`, `unknown`, doc-comment
markers, the tool names). A rule counts as **carried** when the corpus states
it; **partial** when a related bullet exists but the harvested rule does not
(it is usually the same habit with the interesting half missing); **missing**
when nothing in the corpus states it.

**How a placement was decided.** Only the five cells the sibling report
enumerates (§1.5) are used: a numbered section §1–§19 of one of the five
language files (the titles are pinned by `test/method.test.mjs`), a shared
piece §3.1–§3.12 of `shared.md`, one of the thirteen topics of the proposed
`skills/swarm-engineering/practices.md`, a worked-example slot, or
`no home — the shape must change`. Every address used below was verified to
exist in the shipped files.

**One note on provenance.** The Microsoft TypeScript wiki carries the warning
"STOP READING IMMEDIATELY" and "THIS PAGE PROBABLY DOES NOT PERTAIN TO YOU" and
states that it is "NOT a prescriptive guideline for the TypeScript community".
Its rows are `sourced` but carry the lowest authority weight of anything
harvested here; they are marked where they appear.

---

## The table

### Python — PEP 8 and PEP 257

| # | Authority | Passage (quoted) | What it requires | The source's own example | Tool the source names | Placement | Grade | Corpus verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | PEP 8 (https://peps.python.org/pep-0008/, 200) | "Limit all lines to a maximum of 79 characters." / "For flowing long blocks of text with fewer structural restrictions (docstrings or comments), the line length should be limited to 72 characters." | Code lines ≤79; docstrings and comments ≤72 — two different numbers for two different kinds of text | None attached to the rule; the PEP carries 28 "Correct:" and 31 "Wrong:" blocks for its other rules | none named | python.md §15 | observable | **missing** — no length rule anywhere in the file |
| P2 | PEP 8 (200) | "Use 4 spaces per indentation level." | One indentation width, stated once | Yes — a hanging-indent pair labelled "Correct:" and "Wrong:" | none named | python.md §15 | observable | **missing** — no indentation rule |
| P3 | PEP 8 (200) | "Surround top-level function and class definitions with two blank lines. Method definitions inside a class are surrounded by a single blank line." | Blank-line count that depends on the nesting of the definition | Yes — the two-blank-lines example | none named | python.md §15 | observable | **missing** |
| P4 | PEP 8 (200) | "Function names should be lowercase, with words separated by underscores as necessary to improve readability. Variable names follow the same convention as function names." | snake_case for functions and variables | Yes — `mixedCase` is allowed "only in contexts where that's already the prevailing style (e.g. threading.py)" | none named | python.md §15 | observable | **carried** — python.md:177 |
| P5 | PEP 8 (200) | "all capital letters with underscores separating words. Examples include MAX_OVERFLOW and TOTAL." | Constants in ALL CAPS with underscores between words | Yes — `MAX_OVERFLOW`, `TOTAL` | none named | python.md §15 | observable | **carried** — python.md:178 (`UPPER_CASE`) |
| P6 | PEP 8 (200) | "trailing whitespace is visually indistinguishable and some editors (or more recently, reindent.py) will trim them." | No trailing whitespace; the PEP's reason is that an editor may delete it and change your diff | None at this passage | `reindent.py` (trims; does not fail a build) | python.md §15 | observable | **missing** — python.md:111–112 covers trailing *newline*, not whitespace |
| P7 | PEP 8 (200) | "Write docstrings for all public modules, functions, classes, and methods." | A docstring on every public unit — an obligation, not a preference | None at this passage | none named | python.md §15 | observable | **missing** — the corpus says what a docstring says, never that one is required |
| P8 | PEP 257 (https://peps.python.org/pep-0257/, 200) | "For consistency, always use \"\"\"triple double quotes\"\"\" around docstrings." | One quote form for every docstring | Yes — the one-liner `def kos_root(): """Return the pathname of the KOS root directory."""` | none named (Docutils is named as a *processing* system, PEP 256/258 — not an enforcer) | python.md §15 | observable | **missing** — no quote-style rule |
| P9 | PEP 257 (200) | "There are two forms of docstrings: one-liners and multi-line docstrings." / "closing quotes on a line by themselves. This way, Emacs' fill-paragraph command can be used on it." | A docstring has one of two shapes; the multi-line shape ends with the closing quotes alone on a line | Yes — the one-liner and the multi-line forms are both shown | none named | python.md §15 | observable | **missing** |
| P10 | PEP 257 (200) | "The docstring is a phrase ending in a period. It prescribes the function or method's effect as a command (\"Do this\", \"Return that\"), not as a description" | Mood and shape of a docstring: imperative, ends in a period | None at this passage | none named | python.md §15 | observable | **missing** — shared.md §3.12 says what a docstring must carry, not how it reads |

### Java — the Google Java Style Guide

| # | Authority | Passage (quoted) | What it requires | The source's own example | Tool the source names | Placement | Grade | Corpus verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| J1 | Google Java Style (https://google.github.io/styleguide/javaguide.html, 200) | "For a source file containing classes, the file name consists of the case-sensitive name of the top-level class (of which there is exactly one), plus the .java extension." | The file name *is* the class name, case-sensitively | Yes — the guide states it as a worked naming rule | none named | java.md §1 | observable | **carried** — java.md:27 |
| J2 | Google Java Style (200) | "Each top-level class resides in a source file of its own." | One top-level class per file | None at this passage | none named | java.md §1 | observable | **carried** — java.md:27 |
| J3 | Google Java Style (200) | "Wildcard (\"on-demand\") imports, static or otherwise, are not used." | No `import java.util.*`; every import names one type | Yes — the guide gives a module-import example beside the rule | none named | java.md §1 | observable | **missing** |
| J4 | Google Java Style (200) | "An ordinary source file consists of these sections, in order" — "License or copyright information, if present", "Package declaration", "Imports", "Exactly one top-level class declaration", "Exactly one blank line separates each section that is present." | A fixed section order in the file, separated by one blank line | Yes — the guide lists the sections in order as the example | none named | java.md §1 | observable | **missing** |
| J5 | Google Java Style (200) | "Each time a new block or block-like construct is opened, the indent increases by two spaces. When the block ends, the indent returns to the previous indent level." | Two-space indentation, in and out of every block | Yes — the guide's indentation examples | none named | java.md §15 | observable | **missing** — no indentation rule |
| J6 | Google Java Style (200) | "Java code has a column limit of 100 characters. A \"character\" means any Unicode code point." | A column limit, and a *definition of what counts as a character* (code point, not byte) | Yes — the guide sets the limit and then defines the unit | none named | java.md §15 | observable | **missing** |
| J7 | Google Java Style (200) | "In Google Style, special prefixes or suffixes are not used. For example, these names are not Google Style: name_, mName, s_name and kName." | No `mName`, no `name_`, no Hungarian prefixes | Yes — the four rejected names | none named | java.md §15 | observable | **partial** — java.md:186 bans underscores in members, which is a different rule (Google allows them in a few named cases) |
| J8 | Google Java Style (200) | "A method is marked with the @Override annotation whenever it is legal." | The annotation on every overriding method — the compiler can check it | None at this passage | none named | java.md §3 | observable | **missing** |
| J9 | Google Java Style (200) | "Any of the standard \"block tags\" that are used appear in the order @param, @return, @throws, @deprecated, and these four types never appear with an empty description." | A fixed order for Javadoc tags, and no tag without text | Yes — the guide lists the order | none named | java.md §15 | observable | **partial** — java.md:189 names `@param`, `@return`, `@throws` but no order and no "never empty" |
| J10 | Google Java Style (200) | "This is a fragment" — "a noun phrase or verb phrase, not a complete sentence." (the Javadoc summary fragment) | The first sentence of a Javadoc is a phrase, not a sentence | Yes — the guide shows good and bad summary fragments | none named | java.md §15 | observable | **missing** |
| J11 | Google Java Style (200) | "Example code in this document is non-normative. That is, while the examples are in Google Style, they may not illustrate the only stylish way to represent the code. Optional formatting choices made in examples should not be enforced as rules." | An example illustrates; the passage states the rule | Yes — the guide's own examples are its example | none named | shared.md §3.12 | observable | **missing** — and it is the rule the plugin needs before it writes its first example |

### Go — Code Review Comments, Effective Go, the Google Go guide, the Uber Go guide

| # | Authority | Passage (quoted) | What it requires | The source's own example | Tool the source names | Placement | Grade | Corpus verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G1 | Go Code Review Comments (https://go.dev/wiki/CodeReviewComments, 200) | "Run gofmt on your code to automatically fix the majority of mechanical style issues. Almost all Go code in the wild uses gofmt." | The formatter, not the reviewer, decides the mechanical style | None needed — the tool is the example | `gofmt` | go.md §15 | enforced | **carried** — go.md:189, 30–31 |
| G2 | Go Code Review Comments (200) | "Words in names that are initialisms or acronyms (e.g. \"URL\" or \"NATO\") have a consistent case." … "As an example: ServeHTTP not ServeHttp." | One consistent case for every initialism, and never the title-case form | Yes — `ServeHTTP` not `ServeHttp`; `urlPony`, `URLPony` | none named | go.md §15 | observable | **partial** — go.md:183 gives the outcome (`UserID`) but not the consistency rule nor the rejected form |
| G3 | Go Code Review Comments (200) | "All references to names in your package will be done using the package name, so you can omit that name from the identifiers." | Do not repeat the package name inside the package | Yes — the `chubby.ChubbyFile` → `chubby.File` example | none named | go.md §15 | observable | **missing** |
| G4 | Go Code Review Comments (200) | "Avoid meaningless package names like util, common, misc, api, types, and interfaces." | A package name that says what is in it | Yes — the list of six rejected names | none named | go.md §15 | observable | **partial** — go.md:184 says "no `util`" only |
| G5 | Go Code Review Comments (200) | "The name of a method's receiver should be a reflection of its identity; often a one or two letter abbreviation of its type suffices (such as \"c\" or \"cl\" for \"Client\"). Don't use generic names such as \"me\", \"this\" or \"self\"" | A short receiver name, and never a generic one | Yes — "c" or "cl" for "Client" | none named | go.md §15 | observable | **partial** — go.md:187 carries the consistency half only |
| G6 | Go Code Review Comments (200) | "Error strings should not be capitalized (unless beginning with proper nouns or acronyms) or end with punctuation, since they are usually printed following other context." | A shape for the error message itself, because it is usually printed after other text | Yes — `fmt.Errorf("something bad")` not `fmt.Errorf("Something bad")` | none named | go.md §6 | observable | **missing** |
| G7 | Go Code Review Comments (200) | "There is no rigid line length limit in Go code, but avoid uncomfortably long lines." | No number — a judgement about the line | None | none named | go.md §15 | unenforceable | **missing** — and it contradicts the corpus's silence in a way that matters (see below) |
| G8 | Go Code Review Comments (200) | "Try to keep the normal code path at a minimal indentation, and indent the error handling, dealing with it first." | The happy path stays flat; the error path is nested | None at this passage | none named | go.md §6 | observable | **missing** |
| G9 | Uber Go Style Guide (https://raw.githubusercontent.com/uber-go/guide/master/style.md, 200) | "Avoid lines of code that require readers to scroll horizontally or turn their heads too much. We recommend a soft line length limit of **99 characters**." | A soft length limit for Go code | Yes — the guide pairs a "Bad:" and a "Good:" block | `golangci-lint` (named as the lint runner) | go.md §15 | unenforceable | **missing** — a second Go authority with a *different* answer to G7 |
| G10 | Uber Go Style Guide (200) | "There should be two import groups" — "Standard library", "Everything else"; "This is the grouping applied by goimports by default." | Exactly two import groups, in that order | Yes — a "Bad:"/"Good:" import pair | `goimports` | go.md §1 | enforced | **missing** |
| G11 | Uber Go Style Guide (200) | "Go supports grouping similar declarations." | Declare a run of similar things together | Yes — a "Bad:"/"Good:" pair (4 "Bad:" and 2 "Good:" labels on the page) | none named | go.md §15 | observable | **missing** |
| G12 | Uber Go Style Guide (200) | "If a variable is set in both branches of an if, it can be replaced with a single if." | Do not write a variable twice to carry it past an if | Yes — a "Bad:"/"Good:" pair | none named | go.md §15 | observable | **missing** |
| G13 | Effective Go (https://go.dev/doc/effective_go, 200); the Google Go guide (https://google.github.io/styleguide/go/guide, 200) states the same rule | "Finally, the convention in Go is to use MixedCaps or mixedCaps rather than underscores to write multiword names." / "For example, a constant is MaxLength (not MAX_LENGTH) if exported and maxLength (not max_length) if unexported." | Multi-word names in camel case, never in underscores | Yes — the guide's own example: `MaxLength`, `maxLength` | none named | go.md §15 | observable | **carried** — go.md:183 |

### TypeScript — the Google TS guide, the Microsoft wiki, typescript-eslint

| # | Authority | Passage (quoted) | What it requires | The source's own example | Tool the source names | Placement | Grade | Corpus verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | Google TS Style Guide (https://google.github.io/styleguide/tsguide.html, 200) | "All TypeScript files must pass type checking using the standard tool chain." | The compiler is the gate on every file | None needed — the compiler is the rule | `tsc` | typescript.md §2 | enforced | **carried** — typescript.md:27 |
| T2 | Google TS Style Guide (200) | "Always use triple equals (===) and not equals (!==)." | One equality operator | Yes — the guide's equality examples | none named | typescript.md §15 | observable | **partial** — typescript.md:219 has the trap ("`==` where `===` was meant"), not the rule |
| T3 | Google TS Style Guide (200) | "Use type annotations (: Foo) instead of type assertions (as Foo) to specify the type of an object literal." | Annotate a literal; do not assert its type | Yes — the guide shows the annotated and asserted literal | none named | typescript.md §2 | observable | **partial** — typescript.md:39 says "`as` only silences" and typescript.md:212 has the trap, but neither states the rule for literals |
| T4 | Google TS Style Guide (200) | "Use unknown (instead of any or {}) as the intermediate type." | `unknown` where a value is not yet known | None at this passage | none named | typescript.md §2 | observable | **carried** — typescript.md:36–38 |
| T5 | Google TS Style Guide (200) | "Most identifier names should follow the casing in the table below, based on the identifier's type." The table's rows pair "UpperCamelCase" with "class / interface / type / enum / decorator / type parameters / component functions in TSX / JSXElement type parameter", "lowerCamelCase" with "variable / parameter / function / method / property / module alias", and "CONSTANT_CASE" with "global constant values, including enum values"; then: "#ident private identifiers are never used." | The casing depends on the *kind* of identifier | Yes — the guide's casing table is the example | none named | typescript.md §15 | observable | **partial** — typescript.md:165–166 carries the three common cases; the enum-value case, the module alias and the ban on `#ident` are missing |
| T6 | Google TS Style Guide (200) | "Names must be descriptive and clear to a new reader. Do not use abbreviations that are ambiguous or unfamiliar to readers outside your project, and do not abbreviate by deleting letters within a word. Exception: Variables that are in scope for 10 lines or fewer, including arguments" | A spelled-out name — with a stated exception and a stated threshold | Yes — the guide's naming examples | none named | typescript.md §15 | unenforceable | **partial** — shared.md §3.12 has the spirit ("`total_tokens`, not `n2`"); the 10-line exception is missing |
| T7 | Google TS Style Guide (200) | "Treat abbreviations like acronyms in names as whole words, i.e. use loadHttpUrl, not loadHTTPURL, unless required by a platform name (e.g. XMLHttpRequest)." | An acronym in a camel-case name is one word | Yes — `loadHttpUrl` not `loadHTTPURL` | none named | typescript.md §15 | observable | **missing** — and it is the *opposite* of Go's G2 |
| T8 | Google TS Style Guide (200) | "Type parameters, like in Array<T>, may use a single upper case character (T) or UpperCamelCase." | One letter or UpperCamelCase for a type parameter | Yes — `Array<T>` | none named | typescript.md §15 | observable | **carried** — typescript.md:166 |
| T9 | Google TS Style Guide (200) | "Module namespace imports are lowerCamelCase while files are snake_case, which means that imports correctly will not match in casing style, such as import * as fooBar from './foo_bar';" | The binding name and the file name deliberately disagree | Yes — the import line | none named | typescript.md §15 | observable | **missing** |
| T10 | Google TS Style Guide (200) | "Code must not use unary plus (e.g. +str) or parseFloat to coerce strings to numbers." … "In both cases, prefer Number instead." | No implicit-looking coercion; `Number` parses, and the result is checked for `NaN` | Yes — the guide's coercion snippets | none named | typescript.md §19 | observable | **missing** |
| T11 | Microsoft TypeScript wiki (https://github.com/microsoft/TypeScript/wiki/Coding-guidelines, 200) — *lowest authority weight: the page says it is "NOT a prescriptive guideline for the TypeScript community"* | "Use undefined. Do not use null." | One absent value, not two | None at this passage | none named | typescript.md §2 | observable | **missing** — the corpus avoids `null` in one shape (typescript.md:48) but states no rule |
| T12 | Microsoft TypeScript wiki (200) — *lowest authority weight* | "Do not introduce new types/values to the global namespace. Shared types should be defined in types.ts." | No global types; shared types live in one named file | Yes — `types.ts` | none named | typescript.md §1 | observable | **missing** |
| T13 | Microsoft TypeScript wiki (200) — *lowest authority weight* | "1 file per logical component" … "Do not add new files." (the direct fetch truncated the sentence mid-phrase; the full wording is as quoted in the standards report for this same URL) | One file per logical component | None at this passage | none named | typescript.md §1 | observable | **missing** |
| T14 | typescript-eslint (https://typescript-eslint.io/, 200) | "typescript-eslint enables ESLint, Prettier, and more to support TypeScript code." | For TypeScript there is a *linter* layer that can refuse the mechanical rules, not only a formatter | Yes — the site is the tool's own documentation | `ESLint`, `Prettier` (via typescript-eslint) | typescript.md §15 | enforced | **partial** — typescript.md:170 names prettier but has no authority behind it, and the Google guide names only `tsc` |

### Rust — the Rust Style Guide, the API Guidelines, Clippy

| # | Authority | Passage (quoted) | What it requires | The source's own example | Tool the source names | Placement | Grade | Corpus verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | Rust Style Guide (https://doc.rust-lang.org/style-guide/, 200) | "Use spaces, not tabs. Each level of indentation must be 4 spaces (that is, all indentation outside of string literals and comments must be a multiple of 4). The maximum width for a line is 100 characters." | Four spaces, 100 columns | Yes — the guide sets the width and the indent together | `rustfmt` ("there are productivity benefits to using a formatting tool (such as rustfmt)") | rust.md §15 | enforced | **missing** — rust.md:186 names rustfmt but sets no number |
| R2 | Rust Style Guide (200) | "Prefer block indent over visual indent" … "This makes for smaller diffs" | One indentation style, chosen because it diffs small | Yes — the guide shows the two forms side by side | `rustfmt` | rust.md §15 | enforced | **missing** |
| R3 | Rust Style Guide (200) | "Prefer line comments (//) to block comments (/* ... */)." | One comment form | Yes — the guide's comment examples | none named | rust.md §15 | observable | **missing** |
| R4 | Rust Style Guide (200) | "Put doc comments before attributes." | A fixed order between the doc comment and the attribute | Yes — the guide shows the order | none named | rust.md §15 | observable | **missing** |
| R5 | Rust Style Guide (200) | "Prefer outer doc comments (/// or /** ... */), only use inner doc comments (//! and /*! ... */) to write module-level or crate-level documentation." | `///` for items; `//!` only for the module or crate | Yes — the guide's two forms | none named | rust.md §15 | observable | **partial** — rust.md:188–189 states the two markers but not the restriction on `//!` |
| R6 | Rust API Guidelines (https://rust-lang.github.io/api-guidelines/, 200) | "With a few exceptions, the get_ prefix is not used for getters in Rust code." | No `get_` on a getter | Yes — the checklist item C-GETTER, with a rustdoc example | none named | rust.md §15 | observable | **missing** |
| R7 | Rust API Guidelines (200) | "CamelCase, acronyms and contractions of compound words count as one word: use Uuid rather than UUID, Usize rather than USize or Stdin rather than StdIn. In snake_case, acronyms and contractions are lower-cased: is_xid_start." | An acronym is one word, and is lower-cased in snake_case | Yes — `Uuid`, `Usize`, `Stdin`, `is_xid_start` | none named | rust.md §15 | observable | **missing** — note this agrees with Go's G2 on the *word* and differs on the *case* |
| R8 | Rust API Guidelines (200) | "In snake_case or SCREAMING_SNAKE_CASE, a \"word\" should never consist of a single letter unless it is the last \"word\". So, we have btree_map rather than b_tree_map, but PI_2 rather than PI2." | Where word boundaries fall | Yes — `btree_map`, `PI_2` | none named | rust.md §15 | observable | **missing** |
| R9 | Rust API Guidelines (https://rust-lang.github.io/api-guidelines/documentation.html, 200) | "Error conditions should be documented in an \"Errors\" section." / "Panic conditions should be documented in a \"Panics\" section." | Named sections in the doc comment, so a reader can find the failure modes | Yes — the checklist's documentation items | none named | rust.md §15 | observable | **partial** — rust.md:190–191 says the doc comment carries the panics, but names no sections |
| R10 | Clippy (https://doc.rust-lang.org/clippy/, 200) | "There are over 800 lints included in this crate!" | A linter of record whose defaults are the enforcement | Yes — the category and default-level table | `clippy` | rust.md §15 | enforced | **carried** — rust.md:186–187 |
| R11 | Rust API Guidelines (https://rust-lang.github.io/api-guidelines/checklist.html, 200) | "All items have a rustdoc example (C-EXAMPLE)" | A definition without an example is not finished | Yes — every checklist item carries one | `rustdoc` | **no home — the shape must change** | observable | **missing** — the five language files and `shared.md` ship zero fenced code blocks, so this rule has nowhere to land |

---

## The yield

**59 rows harvested.** Every row carries a fetched authority, a quoted
passage, the source's own example (or "none"), the tool the source names (or
"none named"), a placement cell that exists, and a checkability grade.

| | Count | Share |
| --- | --- | --- |
| Rows harvested | 59 | 100% |
| Already carried in full by the shipped corpus | 10 | 17% |
| Partially carried — a related bullet exists, the harvested rule does not | 12 | 20% |
| **Not carried at all** | **37** | **63%** |
| Rows that carry something the corpus does not already carry (partial + missing) | 49 | 83% |

**By language:** Python 10 rows (2 carried, 8 missing) · Java 11 (2 carried, 2
partial, 7 missing) · Go 13 (2 carried, 3 partial, 8 missing) · TypeScript 14
(3 carried, 5 partial, 6 missing) · Rust 11 (1 carried, 2 partial, 8 missing).

**Enforcement split.** Seven rows are `enforced` — a tool the authority itself
names refuses the violation: **gofmt** (G1), **goimports** (G10), **tsc** (T1),
**ESLint/Prettier via typescript-eslint** (T14), **rustfmt** twice over (R1, R2),
and **clippy** as the lint of record (R10). Three rows are `unenforceable`: the Go
line-length judgement (G7), Uber's soft 99-character limit (G9), and the
descriptive-name rule (T6). The remaining 49 are `observable` — a reviewer can
see them, a tool could be pointed at them, nothing in the authority fails a
build over them.

**What the corpus already had.** The corpus is not short of style: it has the
naming conventions, the comment rule, the formatter-of-record line and the
doc-comment rule in all five languages, and shared.md §3.12 carries the
cross-language form. What it does not have is the authority behind any of it,
and it has **no numeric style at all** — no line length, no indentation width,
no quote form, no import grouping, no tag order, no column limit.

---

## What the style family contributes that the other two do not

**1. Numbers, and the proof that the numbers are per-language.** The feature
family can tell a worker what a library does; the classic-principles family can
tell a worker what shape a module has. Only the style family can say *how wide
a line is* — and the authorities disagree, on purpose: 79 columns for Python
code and 72 for its prose (P1), 100 for Java (J6), 100 for Rust (R1), a soft 99
for Go at Uber (G9), and *no limit at all* in Go's own review guide, which says
"There is no rigid line length limit in Go code, but avoid uncomfortably long
lines" (G7). A plugin that writes one global number into `shared.md` would be
wrong in at least one language. The corpus currently writes none — which is
safe but leaves every worker guessing.

**2. The authorities disagree about names, and that disagreement is the
finding.** Go says an initialism keeps one case throughout and never the
title-case form: "ServeHTTP not ServeHttp" (G2). TypeScript says the opposite
for camel case: "use loadHttpUrl, not loadHTTPURL" (T7). Rust says an acronym
is one word and is lower-cased in snake_case: `Uuid`, `is_xid_start` (R7). The
corpus's §15 in each language states the *result* (`UserID`, `PascalCase`)
without saying which authority decides it — so a worker cannot tell whether
`userId` or `UserID` is the house style in TypeScript, because two reputable
authorities disagree and the corpus cites neither. The classic-principles
family cannot settle this; only the style authorities can, and only by being
quoted.

**3. The style family is where the plugin's own enforcement story can be
grounded.** Seven of the 59 rows are enforced by a tool the authority names, and
five of those tools (`gofmt`, `rustfmt`, `clippy`, `tsc`, `prettier`) are
*already* named in the shipped corpus — the corpus names the right tools with
no authority behind them. The style family is the family that can turn "run
`gofmt -l .`" from a preference into a citation.

**4. Two rules that are about the plugin's own writing, not about a
language.** The Google Java guide states that its examples are non-normative:
"Optional formatting choices made in examples should not be enforced as rules"
(J11). The Rust API Guidelines state that a definition without a rustdoc
example is not finished: "All items have a rustdoc example (C-EXAMPLE)" (R11).
Both are about how *we* should write our craft text, and the five language
files and `shared.md` ship **zero** fenced code blocks today (the only fenced
blocks anywhere in the craft directory are two in `swarm-engineering.md`, and
they mark a template, not an example) — so R11 has no cell at all. This is the
one place where the style family reaches past the code and into the
documentation, and it is where the "worked-example slot" the design proposes
would find its first content: the style rules are the ones that demonstrate
themselves with a before and an after.

**5. The authorities disagree about the *form* of a documentation comment, and
the corpus has said nothing about it.** Go: "Comments documenting declarations
should be full sentences"; Rust: "Comments should usually be complete
sentences. Start with a capital letter, end with a period (.)"; but Java says
the opposite about its own summary line: "This is a fragment—a noun phrase or
verb phrase, not a complete sentence." (J10), and PEP 257 says a docstring is
"a phrase ending in a period" that prescribes the effect as a command (P10).
So two authorities want a sentence and two want a phrase, and each means it
for its own language. The corpus's shared.md §3.12 has only the *content*
rule ("A docstring says what the caller must know"); it has no form rule at
all, which is why each language's §15 should carry its own language's wording
of it rather than one shared sentence.

**6. The style family is the only family whose authorities grade their own
examples.** Java says its examples are non-normative (J11); Rust says every
rule has an example (R11); Go's review comments carry a "Bad/Good" pair per
rule and the Uber guide four. A family that grades examples is a family that
can tell the plugin what a worked example in *our* text owes the reader.

---

## Not covered

* **The uber-go guide's rule bodies beyond the twelve quoted here.** Only the
  passages listed were verified verbatim this round; the page's other sections
  ("Avoid `init()`", "Exit in Main", "Naming Printf-style Functions", the
  pattern chapters) were not extracted. The Bad/Good pairs were counted (four
  "Bad:" and two "Good:" labels, 346 fences on the page), not read.
* **Every source's code examples were not reproduced.** The Java guide, the TS
  guide and the Rust pages render their examples as HTML blocks, which this
  investigation's flattening did not separate; those rows describe the example
  instead of quoting it. PEP 8's examples were counted (28 "Correct:", 31
  "Wrong:") and the Uber guide's, likewise, but they were not extracted.
* **The Google Go guide's `/go/decisions` and `/go/best-practices` sub-documents
  were not fetched.** Only `/go/guide` was used, and it carries one rule
  (MixedCaps) — the Go rules in this report come from Code Review Comments and
  the Uber guide.
* **The Rust Style Guide's "Principles used for deciding these guidelines",
  "Cargo.toml conventions" and "Non-formatting conventions" chapters were not
  read**, and the API Guidelines' remaining chapters (predictability,
  flexibility, type safety, dependability, future-proofing, interoperation,
  macros) were not harvested — those are API-design rules and belong to the
  feature family.
* **Clippy's ~800 lints were counted, not read.** R10 is the authority that the
  lint catalogue exists; the individual lints are not rows.
* **The Microsoft TypeScript wiki's remaining sections** (React guidance,
  `types.ts` layout detail) were not harvested, and the whole authority is
  self-declared non-prescriptive.
* **No style row was placed in `practices.md`.** The thirteen proposed topics
  are operational (deadlines, retries, rate limits, failure shapes,
  concurrency, load, testing, supply chain, API evolution, flags,
  observability, input hardening, transport safety). Style has no cell there,
  and that is the sibling report's finding too: the classic principles are
  "*pieces*, not *practices*".
* **No version floors were recorded for these authorities**, deliberately:
  PEP 8, PEP 257 and the Google Java guide state none, the Rust Style Guide
  states no edition or MSRV, and the Go and TypeScript guides do not apply.
  Floors belong to the feature family.
* **The corpus census covered the five language files and `shared.md` only** —
  `skills/swarm-engineering/{developer,reviewer,tester}.md` and `craft/` were
  read for placement context but not censused for style rules.

---

## Method: tool calls used

**41 investigation calls** against an investigation budget of 26 — fifteen
over, and the overspend is disclosed rather than hidden.

The first 22 calls were the harvest itself: **two skill loads**
(`swarm-engineering`, `swarm-craft-shared`), **six report and craft-file
reads** (the five `standards-sources-*.md` reports, `craft/craft-map.json`,
`shared.md`), **ten corpus reads** (the five language files in full, plus the
targeted line ranges that settle each already-carried verdict against the real
text), and **network fetches** of the thirteen authorities through `curl.exe`,
with retries where a page timed out (`go.dev/wiki/CodeReviewComments`;
`go.dev/doc/effective_go`, which needs a browser user agent or it returns
nothing).

The remaining 19 calls were the last mile the acceptance criteria demand, and
they are the overspend: one consolidated fetch pass to pull the passages the
first pass had not captured (the Java file-name rule, the Go package-name
sentence, the TypeScript coercion passage, the Uber "Don't Panic" body), two
corpus token scans over all five language files and `shared.md`, a heading
sweep to verify every placement address, one pass to measure which authorities
actually carry code examples, and the quote verification below.

**Quote verification.** Every quoted fragment in this report — 114 of them,
table and prose alike — was checked by script against the fetched pages, with
the shipped craft files and the sibling report as the additional corpus for
the quotes taken from them. The check is whitespace-insensitive, because the
HTML flattening that makes a page searchable inserts spaces around inline code
and punctuation; it is otherwise exact. The first run found 6 fragments in the
table that did not match their source and 4 more in the prose, and every one of
the 10 was a real defect: four were quotes reconstructed from memory or from a
table rendering rather than copied from the source (the Java file-section
list, the Java summary-fragment sentence, Uber's import-group rule, the
TypeScript casing table), and six were quotations of a paraphrase. All ten were
replaced with the source's own wording, and the script now reports zero
unmatched fragments.

**Report self-check.** Eight further calls checked the finished file: re-
reading it, re-counting its 59 rows and their verdicts and grades by script,
and confirming that every placement address it names exists. That check found
three arithmetic errors — the partial-row count, the enforced-row count, and a
claim about fenced code blocks that was true of the five language files but not
of the whole craft directory — all fixed above.

**No shipped file was modified; the only file written is this report.**
