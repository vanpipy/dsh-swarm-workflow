# The corpus census: what the shipped craft rests on

The criterion this census measures against is a definition's **provenance**: a rule is admitted
because an authority states it, not because the plugin can check it. This report is the "before"
column — the numbers any later design has to improve on. It measures the nine shipped craft files
under `skills/swarm-engineering/` and nothing else.

**Headline:** the corpus is **809 rules**. **510 (63.0 %)** are feature-usage rules, **185 (22.9 %)**
fit none of the three families, **68 (8.4 %)** are classic development principles and **46 (5.7 %)**
are code-style rules. **701 (86.6 %)** are editorial — the plugin's own judgement with no named
source — and only **108 (13.3 %)** name a source (60 an authority, 48 a version floor). The corpus
is **76 % language-file feature usage** (618 of 809 rules) and its evidence base is a demonstration
base: **529 rules (65.4 %)** carry a worked example, but only **156 (19.3 %)** carry a snippet.

---

## Method

### The counting unit

One rule = one bullet. A bullet is a line that begins with `* `; a bullet that continues on
indented lines is still one rule. The heading in force (`##` or `###`) gives the bullet its
section. Prose paragraphs are **not** bullets and are **not counted** — this matters, because
`shared.md` §1, §2 (the three checks) and §4 (the seven stack paragraphs) are prose. The
consequence is stated plainly in *What the census does not measure*.

The unit is the one the gap summary already used, and it reproduces that summary's published
numbers exactly at the commit the summary measured (see *The totals*).

### The three families

Each rule is given exactly one family, in this order of precedence:

1. **STYLE** — the object of the instruction is a *name*, a comment, a docstring, a file layout or
   a formatter's output: what a style guide says a good file looks like.
2. **FEATURE USAGE** — the rule names a concrete artefact of the language or toolchain (a backticked
   API, type, command or file name), or it names a language/tool version: what the language's
   authority says about using a feature and its counter-idiom.
3. **CLASSIC** — the instruction is about a design property: dependency direction, substitutability,
   separation of concerns, composition over inheritance, DRY, KISS, YAGNI, fail fast, make illegal
   states unrepresentable, parse-don't-validate, least privilege.
4. **NEITHER** — the rule fits none of the three. It may be a process rule, a testing rule, a
   logging rule, a trap list, or a principle in words the table does not recognise.

### What counts as an authority

The rule **names** a source that states the rule: a published standard or guide (`PEP 8`,
`PEP 561`, `ES2020`, `ES2019`, `ISO 8601`, `JUnit 5`, the Go memory model, `doclint`), a documented
tool rule (`gofmt`, `rustfmt`, `cargo clippy`, `go vet`, `tsc --noEmit`, `mypy`, `prettier`,
`npm ci`, `go mod verify`, `cargo tree`, `cargo build --locked`, `GOFLAGS`), or a named source of
truth ("the standard library", "the compiler", "the JVM"). A bare API name is **not** an
attribution — `pytest` names the subject of the rule, not its warrant, and is not counted.

Provenance is reported on three columns:

* **authority** — the rule names a source as above (60 rules);
* **floor** — the rule names a language/tool version and nothing else external (48 rules);
* **editorial** — the rule is the plugin's own judgement with no named source (701 rules).

**Honesty note on the authority column:** 10 of the 60 match the published table on the phrase
"the standard library" alone (`shared.md:142`, `developer.md:76`, `python.md:148`, `python.md:192`,
`java.md:164`, `go.md:56`, `go.md:152`, `go.md:193`, `typescript.md:134`, `rust.md:131`). That is a
weaker attribution than a named standard, so a strict count is **50**, not 60. Both numbers are
given here; the table uses the published table's 60.

### What counts as a worked example

A rule carries a **worked example** when it (a) names a concrete artefact — a backticked API, type,
command or file — or (b) carries a concrete counter-example (a quoted wrong form or a named API
called out). **Snippet** is the stricter subset: an inline code fragment or a quoted literal.
Both are counted separately; snippet ⊆ worked.

### The script and its output

Script: `C:\Users\leroy\AppData\Local\Temp\census.mjs` (a temp file, outside the repository; not a
deliverable). Run with `C:\Program Files\Volta\node.exe C:\Users\leroy\AppData\Local\Temp\census.mjs`.
It writes two evidence files: `…\census-dump.txt` (one line per rule: file, line, family,
provenance, worked/snippet flags, section, text) and `…\census-out.txt` (per-section counts).

The classifier tables, verbatim, so a second reader can repeat the run:

```js
const STYLE  = /camelCase|snake_case|PascalCase|UPPER_CASE|UPPER_SNAKE|SCREAMING_SNAKE|CamelCase|kebab-case|naming|named after|underscore|Name a type|package name|the name (says|states)|lowercase word|docstring|doc comment|documentation comment|Javadoc|commented-out|comment says|comment explains|gofmt|rustfmt|prettier|format of record|style of record|lint of record|formatter|linter|indent|line length|file name is the class name|one public class per file|package by feature|receiver name|trailing newline|import type|readable enough|doc comment starts/i

const CLASSIC = /one reason to change|the module is two modules|depend on the public name|its internals|no cycles|cycle means|dependency points|points one way|circular|import cycle|public surface|separate the claim|separation of concerns|one source of truth|two copies|duplicat|drift apart|simplest|smallest|simplif|minimal|speculative|not asked for|widened|premature|until you need|fail fast|fail early|guard clause|illegal state|impossible to represent|cannot exist|closed set|sum type|sealed|discriminated union|must not both be true|closed hierarchy|parse at the boundary|parse,? don't|validate once|at the boundary|convert at the boundary|trust inside|assume validit|least privilege|never build a command line|never evaluate data as code|do not log secrets|never log|stays under the root|under the root|secrets come from|never from source|not from source|untrusted|without concatenat|argument list|never a shell|validate what you did not produce|composition over inheritance|inherit|substitut|\bcontracts?\b|the caller|cannot fix|not a shell string|the shape of the data|serialise at the edge|immutable|mutable state|half-updated|one owner|lock is not an owner/i

const SOURCE = /PEP 8|PEP 561|ES20\d\d|ES2019|ISO-?8601|ISO 8601|JUnit 5|gofmt|rustfmt|cargo fmt|cargo clippy|clippy|go vet|prettier|tsc\b|mypy|\bruff\b|doclint|maven-enforcer-plugin|npm ci|npm install|pip-tools|\buv\b|\bpoetry\b|\bmiri\b|go mod tidy|go mod verify|cargo tree|cargo build --locked|GOFLAGS|go build -trimpath|go build -gcflags|go test -race|cargo bench|criterion|cargo flamegraph|samply|\bperf\b|JFR|JMH|pprof|cargo fmt --check|tsc --noEmit|node --test|go test \.\/\.\.\.|the compiler|the standard library|the JVM|the Go memory model|the language (reference|specification)|the Rust (reference|API Guidelines)|the spec\b|exactOptionalPropertyTypes|noUncheckedIndexedAccess|isolatedModules|skipLibCheck|maven\.compiler\.release|requires-python|rust-version|engines\.node|deny_unknown_fields|the tool of record|the formatter|ECMAScript/i

const FLOOR  = /Python 3\.\d+|Java (8|9|11|16|17|19|21)\b|Go 1\.\d+|Node (13|16|17|18|20)(\.\d+)?|Rust 1\.\d+|Cargo 1\.\d+|TypeScript (4|5)(\.\d+)?|edition 202\d|Cargo 1\.56|Symbol\.dispose/i

const RUNTIME = /\b(Python|Java|JDK|TypeScript|Node|npm|Cargo|Rust|Maven|Gradle|ECMAScript)\b/
```

Family order in the code is STYLE → FEATURE → CLASSIC → NEITHER; provenance is decided
independently (authority → floor → editorial).

**The script's output** (stdout of the run, verbatim; the run continued with the 60 authority rules
listed one per line — they are listed below as `file:line`):

```
== per-file ==
file	rules	style	feature	classic	neither	authority	floor	editorial	worked	snippet	crossRef
shared.md	72	7	6	31	28	1	0	71	8	2	1
developer.md	45	6	3	9	27	1	0	44	3	1	13
tester.md	38	1	1	4	32	0	0	38	2	1	1
reviewer.md	36	0	0	3	33	0	0	36	1	1	1
python.md	99	6	74	6	13	6	4	89	78	23	0
java.md	123	7	94	5	17	10	10	103	95	26	0
go.md	150	8	115	6	21	15	16	119	121	33	0
typescript.md	131	7	109	4	11	14	13	104	112	32	0
rust.md	115	4	108	0	3	13	5	97	109	37	1
== shared+role group (4 files) ==
191	14	10	47	120	2	0	189	14	5	16
== five language files ==
618	32	500	21	65	58	48	512	515	151	1
== totals ==
809	46	510	68	185	60	48	701	529	156	17
```

The 60 authority rules, by file:line:

```
shared.md:142        developer.md:76
python.md:128 148 177 192 194 196
java.md:26 33 82 137 153 164 174 175 189 206
go.md:30 31 56 66 84 148 152 158 174 179 189 193 195 196 203
typescript.md:27 40 52 60 70 134 138 170 176 179 180 204 215 216
rust.md:25 27 29 50 131 147 176 178 187 198 200 202 226
```

### The ten hand spot-checks

Ten sections were opened by hand and their bullets counted against the script's per-section count.
All ten agree.

| section | script | hand | agrees |
|---|---|---|---|
| `skills/swarm-engineering/languages/python.md:146` §12. Testing | 6 | 6 | ✔ |
| `skills/swarm-engineering/languages/python.md:222` §19. The common traps | 13 | 13 | ✔ |
| `skills/swarm-engineering/languages/java.md:123` §10. Time and clocks | 9 | 9 | ✔ |
| `skills/swarm-engineering/languages/java.md:233` §19. The common traps | 10 | 10 | ✔ |
| `skills/swarm-engineering/languages/go.md:191` §16. Dependencies and environments | 9 | 9 | ✔ |
| `skills/swarm-engineering/languages/go.md:229` §19. The common traps | 15 | 15 | ✔ |
| `skills/swarm-engineering/languages/typescript.md:136` §12. Testing | 7 | 7 | ✔ |
| `skills/swarm-engineering/languages/typescript.md:187` §17. Logging and diagnostics | 6 | 6 | ✔ |
| `skills/swarm-engineering/languages/rust.md:233` §19. The common traps | 14 | 14 | ✔ |
| `skills/swarm-engineering/shared.md:291` §5. What this directory does not cover | 5 | 5 | ✔ |

---

## The census

| file | rules | style | feature usage | classic | neither | authority | floor | editorial | worked | snippet |
|---|---|---|---|---|---|---|---|---|---|---|
| `shared.md` | 72 | 7 | 6 | 31 | 28 | 1 | 0 | 71 | 8 | 2 |
| `developer.md` | 45 | 6 | 3 | 9 | 27 | 1 | 0 | 44 | 3 | 1 |
| `tester.md` | 38 | 1 | 1 | 4 | 32 | 0 | 0 | 38 | 2 | 1 |
| `reviewer.md` | 36 | 0 | 0 | 3 | 33 | 0 | 0 | 36 | 1 | 1 |
| `python.md` | 99 | 6 | 74 | 6 | 13 | 6 | 4 | 89 | 78 | 23 |
| `java.md` | 123 | 7 | 94 | 5 | 17 | 10 | 10 | 103 | 95 | 26 |
| `go.md` | 150 | 8 | 115 | 6 | 21 | 15 | 16 | 119 | 121 | 33 |
| `typescript.md` | 131 | 7 | 109 | 4 | 11 | 14 | 13 | 104 | 112 | 32 |
| `rust.md` | 115 | 4 | 108 | 0 | 3 | 13 | 5 | 97 | 109 | 37 |
| **total** | **809** | **46** | **510** | **68** | **185** | **60** | **48** | **701** | **529** | **156** |

Every row adds up on all four independent sums: style+feature+classic+neither = rules; authority+floor+editorial = rules; and the file rows sum to the total row.

Two groups, because the corpus has two layers and they behave differently:

| group | rules | style | feature | classic | neither | sourced (authority+floor) | editorial | worked | snippet |
|---|---|---|---|---|---|---|---|---|---|
| shared + role (4 files) | 191 | 14 (7.3 %) | 10 (5.2 %) | 47 (24.6 %) | 120 (62.8 %) | 2 (1.0 %) | 189 (99.0 %) | 14 (7.3 %) | 5 (2.6 %) |
| five language files | 618 | 32 (5.2 %) | 500 (80.9 %) | 21 (3.4 %) | 65 (10.5 %) | 106 (17.2 %) | 512 (82.8 %) | 515 (83.3 %) | 151 (24.4 %) |

The two layers are mirror images: the **shared/role layer carries the principles and cites almost
nothing** (2 of 191 sourced, 0 floor); the **language layer carries the citations and almost no
principles** (21 of 618 classic, 0 in `rust.md`).

---

## The totals

* **Corpus total: 809 rules** across nine files. 618 (76.4 %) in the five language files, 191
  (23.6 %) in `shared.md` + the three role files.
* **Family split:** feature usage 510 (63.0 %), neither 185 (22.9 %), classic 68 (8.4 %),
  style 46 (5.7 %).
* **Sourced vs editorial:** authority 60 (7.4 %) + floor 48 (5.9 %) = **108 sourced (13.3 %)** vs
  **701 editorial (86.6 %)**. On a strict reading of the authority table (a named standard or tool
  rule only) the sourced count is 98 (12.1 %).
* **Worked examples:** 529 (65.4 %) overall — 515 of 618 language rules (83.3 %) against 14 of 191
  shared/role rules (7.3 %). **Snippets:** 156 (19.3 %) — 151 language (24.4 %) against 5 shared/role
  (2.6 %).
* **Cross-references:** 17 rules point at `shared.md` §N — 16 of them in the role files, 1 in the
  language layer.
* **Concentration of the classic layer:** `shared.md` alone holds 31 of the corpus's 68 classic rules
  (45.6 %) and 31 of the shared layer's 47 (66.0 %). `rust.md` holds **0**.
* **`reviewer.md`** is the most process-shaped file in the corpus: 0 style, 0 feature, 3 classic,
  **33 of 36 neither (91.7 %)**, and **0 sourced**.
* **`tester.md`**: 32 of 38 neither (84.2 %), 0 sourced.

### Reconciliation with the gap summary (the counts are not mine alone)

`.agents/reports/craft-gap-summary.md` measured the corpus at commit `20eded5` and published a
per-file bullet table at lines 24-30, and "a bullet-by-bullet audit of all 569 bullets" at line 201.
Re-running the same unit over `git show 20eded5:<path>` reproduces those numbers exactly:

| file | gap summary @ `20eded5` | this census @ HEAD | delta | source of the delta |
|---|---|---|---|---|
| `python.md` | 89 | 99 | +10 | commit `593eee6` |
| `java.md` | 113 | 123 | +10 | commit `593eee6` |
| `go.md` | 140 | 150 | +10 | commit `593eee6` |
| `typescript.md` | 121 | 131 | +10 | commit `593eee6` |
| `rust.md` | 106 | 115 | +9 | commit `593eee6` |
| sum | **569** | **618** | **+49** | `593eee6` "feat(craft): the craft text becomes true, and a gate holds it" |

The four shared/role files are unchanged between the two revisions (72 / 45 / 38 / 36 at both). The
§19 trap list reconciles the same way: the gap summary's §19 column (13 / 10 / 7 / 13 / 14) matches
this census for python, java, typescript and rust; `go.md`'s +8 traps are exactly the `593eee6`
addition (hand count 15 at HEAD, 7 at `20eded5`).

---

## Twelve worked examples of the classification

Sixteen rules, with the file:line, the class, and why the class was chosen. Four per family and
four "neither".

**STYLE**

1. `skills/swarm-engineering/languages/python.md:177` — "PEP 8: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_CASE` for constants." — *style* (and authority: PEP 8). The object of the instruction is the **name** of a thing, not the program's behaviour; it is exactly what a style guide states.
2. `skills/swarm-engineering/languages/go.md:189` — "`gofmt` is the style of record — its output beats a reviewer's taste." — *style* (authority: `gofmt`). The object is the formatter's output; the rule is a rule about files, not about APIs.
3. `skills/swarm-engineering/languages/rust.md:187` — "`rustfmt` is the format of record (`cargo fmt --check` to verify) and `clippy` the lint of record (…)". — *style* (authority: `rustfmt`, `clippy`). Same shape: a file-level rule with a named tool.
4. `skills/swarm-engineering/languages/typescript.md:170` — "The formatter and the type-aware linter are the record: `prettier --check` runs in CI." — *style* (authority: `prettier`).

**FEATURE USAGE**

5. `skills/swarm-engineering/languages/python.md:196` — "A `py.typed` marker (PEP 561) in the package root tells a type checker that the inline types are exported." — *feature usage* (authority: PEP 561), and a worked example: a named artefact the reader can go and look at.
6. `skills/swarm-engineering/languages/java.md:153` — "JUnit 5: `assertEquals(expected, actual)` — expected first." — *feature usage* (authority: JUnit 5), worked: the API plus the argument order that is the whole point.
7. `skills/swarm-engineering/languages/go.md:56` — "`maps.Keys` is in the standard library from Go 1.23 and returns an iterator; below that it is not there, and the `golang.org/x/exp/maps` for…" — *feature usage* (floor: Go 1.23). This is also one of the eight already-gated rules (`test/craft-truth.test.mjs:14` in the gate's header list).
8. `skills/swarm-engineering/languages/typescript.md:204` — "`Number` is a float64: a whole number above `Number.MAX_SAFE_INTEGER` (2^53-1) is rounded silently — use `BigInt` (ES2020, and `target: ES2020`…)." — *feature usage* (authority: ES2020), worked: the feature, its counter-idiom and the alternative.
9. `skills/swarm-engineering/languages/rust.md:25` — "Declare the floor in `Cargo.toml` as `rust-version = \"1.85\"`." — *feature usage*, **editorial** (it names a tool artefact, not a warrant). Worked: the file and the key.
10. `skills/swarm-engineering/languages/java.md:137` — "`LocalDate.parse` accepts ISO-8601 and nothing else; the parser is strict where the formatter is not." — *feature usage* (authority: ISO-8601), worked: the API and its asymmetry.

**CLASSIC**

11. `skills/swarm-engineering/shared.md:142` — "The standard library first. A dependency is a contract you did not write and cannot fix; take one on when it removes a real problem, not when it saves a line." — *classic* (dependency direction; and authority, weakly: "the standard library"). The corpus's one dependency-direction rule in the shared layer — and it rests on the plugin's own judgement.
12. `skills/swarm-engineering/languages/go.md:193` — "The standard library first: a dependency is a contract you did not write." — *classic*: the same principle restated inside a language file, where it competes with 115 feature-usage rules.
13. `skills/swarm-engineering/languages/java.md:189` — "`@param`, `@return`, `@throws` on the public surface; doclint must pass." — *classic* ("the public surface") and authority (`doclint`). The design property — the boundary of the type — carries the rule; the doclint clause is its warrant.
14. `skills/swarm-engineering/languages/typescript.md:134` — "Shared mutable state needs one owner; the standard library has no mutex." — *classic* (one owner) and authority.

**NEITHER**

15. `skills/swarm-engineering/languages/python.md:226` — "A mutable default argument." — *neither*: a language trap in the checklist, not a style rule, not a feature-usage rule, and (as written) not a design principle.
16. `skills/swarm-engineering/languages/java.md:246` — "A resource opened inside a try body, so nothing closes it." — *neither*: a resource-lifetime trap.
17. `skills/swarm-engineering/languages/go.md:234` — "A goroutine blocked on a channel nobody closes." — *neither*: a concurrency trap.
18. `skills/swarm-engineering/languages/typescript.md:190` — "Levels mean something: error — someone must act; warn — a tolerated surprise." — *neither*: a logging-semantics process rule.

**Where the classifier is blind.** The "neither" bucket is the interesting one, and it is where the
table's limits show: "A mutable default argument" (15) and "A resource opened inside a try body"
(16) are arguably *fail fast* / *illegal state* principles — a classic in words the table does not
recognise. 185 rules land in that bucket; some are genuinely process rules, and some are classic
principles wearing a trap's clothes. A census of provenance cannot tell them apart; a later design
that admits a definition only on an authority's word has to decide which of the 185 it will hold to
that standard.

---

## The eight already gated

`test/craft-truth.test.mjs` holds eight wrong phrases out of all nine craft files. Each is held
twice — once negatively (the wrong text is gone) and once positively (the true text is there) —
and a final sweep refuses a wrong rule simply moving to another file.

| # | gate file:line | wrong text | true text | craft file |
|---|---|---|---|---|
| 1 | `test/craft-truth.test.mjs:52-58` (`rust-question-mark`) | "`?` needs `E: Debug`" | "`?` needs `From<E>`" | `rust.md` |
| 2 | `test/craft-truth.test.mjs:59-65` (`rust-windows-path`) | "check `canonicalize` and `starts_with`" | "returns a verbatim" | `rust.md` |
| 3 | `test/craft-truth.test.mjs:66-72` (`go-map-order`) | "sort the keys when the order matters" | "slices.Sorted(maps.Keys(m))" | `go.md` |
| 4 | `test/craft-truth.test.mjs:73-79` (`go-close-error`) | "To see the close error: `defer`" | "To see the close error, name the result it assigns to" | `go.md` |
| 5 | header `:12` (the `RULES` entry was not read) | "the type system carries no nullness, so absence is modelled" | not read in this lane | `java.md` |
| 6 | header `:13` (the `RULES` entry was not read) | "`exitValue()` throws while the child still runs" | not read in this lane | `java.md` |
| 7 | header `:14` (the `RULES` entry was not read) | "`maps.Keys` is standard from Go 1.23 and returns an iterator" | not read in this lane | `go.md` |
| 8 | header `:15` (the `RULES` entry was not read) | "a wall-clock timestamp is `SystemTime::duration_since`" | not read in this lane | `rust.md` |

Rules 1-4 quote the gate's own `wrong` and `right` strings verbatim, taken from the `RULES` array
(`test/craft-truth.test.mjs:51`, entries at `:52-58`, `:59-65`, `:66-72`, `:73-79`). Rules 5-8 are
quoted from the gate's header list of the eight rules (`test/craft-truth.test.mjs:8-15`): only
`test/craft-truth.test.mjs:1-83` was read in this lane, so the `RULES` entries for rules 5-8 were
not opened and their `wrong`/`right` strings are not quoted here.

The per-rule check bodies, the corpus-wide sweep and the suite's exit are **not cited here**: only
`test/craft-truth.test.mjs:1-83` was read in this lane, so their line numbers are not evidence I
hold. What the gate's own header states is quoted instead: each rule "is held twice — once
negatively (the wrong text is gone from the file that carried it) and once positively (the true
text is there)" (`:17-18`), "a last check holds the eight wrong phrases out of all nine craft
files, so a wrong rule cannot simply move to the next file" (`:19-20`), and a ninth rule — the
integer-overflow trap — "belongs to every language" (`:22-23`). By arithmetic that is 16 (8 × 2)
+ 5 (the overflow trap, one per language file) + 1 (the corpus-wide sweep) = 22 checks; the suite
was **not executed by this lane**, so that count is stated as arithmetic, not as observed output.

Note the distribution: the eight gated rules sit in three language files (rust 3, go 3, java 2) and
**nowhere in `shared.md` or the role files**. The layer that states the general principles is the
layer the gate does not hold.

---

## What the census does not measure

**This census measures provenance and form, not truth.** A rule can be classified correctly, carry
an authority, and still be wrong — that is precisely what the eight already-gated rules were. Every
one of them sat in the corpus, correctly classified, until somebody ran them on the ground. The
number this report produces is therefore a floor for the "before" column, not a verdict on any
rule.

Specifically, it does not measure:

* **correctness** — no rule was executed, compiled or checked against a toolchain;
* **prose rules** — `shared.md` §1, §2 (the three checks) and §4 (the seven stack paragraphs) are
  prose, not bullets, and are **not counted at all**. `shared.md`'s 72 is its bullet count only, so
  the shared layer's content is understated here;
* **the "neither" bucket's content** — 185 rules are classified by what they are *not*; a classic
  principle in disguise (examples 15 and 16 above) lands in the same bucket;
* **whether a rule is well-worded, unambiguous or actionable**;
* **ordering, priority and section fit** — where a rule sits, and whether it should be somewhere
  else, is not measured;
* **coverage of the work** — nothing here says whether the corpus is sufficient for the tasks a
  lane is given; there is no coverage model behind the counts;
* **the fenced-code question** — the corpus ships no fenced code blocks; every snippet is an
  inline one-liner, which is why the snippet column (156) is much smaller than the worked column
  (529);
* **the "worked example" quality** — a backticked name is counted as worked even when the rule
  needs no demonstration, and a rule can carry a worked example and still leave the reader
  guessing.

One known bias of the method: the artefact rule counts **any** backticked token, so a prose pointer
to a skill name (`shared.md:294`, "`swarm-engineering` skill") is counted as feature usage. That
inflates the feature column slightly in the shared/role group.

---

## Not covered

* **The five standards reports** the brief mentions as committed: they are outside the frozen
  target list, and this lane did not open them. The census is measured against the shipped craft
  files only; where a standard report bears on the "before" column, it is not represented here.
* **The canonical copy** of the craft text under `D:\project\lazible-jcode\config\skills\swarm-craft-<lang>\SKILL.md`
  (`.agents/reports/craft-gap-summary.md:138-147`): the plugin's language files are copies of it, and
  this lane did not diff the plugin's copies against the canonical. Outside the frozen target list.
* **`test/method.test.mjs`** — the structure gate that pins section titles and order — was not read;
  only `test/craft-truth.test.mjs` was in scope.
* **The `593eee6` diff itself was not read line by line**; the +49 bullets are reconciled by count
  (and by the §19 column), not by a review of what each added.
* **`shared.md` §4's seven stack paragraphs** were not classified (prose), and the gap summary's
  S2 observation about them (`:129-136`) was read but not re-verified here.
* **The eight gated rules' current truth** was not re-derived; the gate's `wrong`/`right` strings
  were read, and the suite was not run.
* **The plugin's `runtime-note.md` and `index.js`** — not in the target list; the craft files'
  registration was not checked.

---

## Method: tool calls used

* **Investigation: 26 tool calls — the budget, reached.** The investigation ended when the census
  run printed the per-file table and the totals added up; the two classification revisions it
  needed (`c.rules` never set; a capitalised "The standard library" missed by a case-sensitive
  table) were fixed in that same phase.
* **Validation (the brief's VALIDATION section, not charged to the investigation): 3 pwsh calls** —
  the gate-file extraction with the ten hand-counted sections, the script's per-section values for
  those ten sections, and the reconciliation counts over `git show`.
* **Deliverables: 1 write (this report) + 1 `send_message`.** Context management (2 compress, 1
  status) is not investigation.
* **Failures met on the way, and their fixes:** (a) `node` is not on `PATH` — the run uses
  `C:\Program Files\Volta\node.exe`; (b) piping that run's output into `Select-Object -First N`
  kills it with exit code 1 — the per-section table is written to a file instead of piped; (c) the
  first classifier counted a `null` group because `mk()` was called after the group object was
  built; (d) `c.rules` was never assigned, so the rules column read 0.
