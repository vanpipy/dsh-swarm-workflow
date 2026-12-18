# G9 — the worked examples must describe: the corpus teaches by imitation

Date: 2026-12-08. Round: G9, the round after G8 (the Code Health effectiveness
round). Owner: the lead. Status: **IN PROGRESS** — the five language lanes and
the sample arm are running; §§4–6 are written when they land.

## 1. The design

### 1.1 The claim under test

The user's ruling (2026-12-08): *"演示代码我们可以从各类指南中演化出来，但是
languages/* 下的内容很少描述"* — the demonstration code can be evolved out of
the various guides, but the content under `languages/*` rarely describes.

The round turns that into three questions, in this order:

1. **Does the corpus describe?** What the thirty worked examples say today.
2. **Can it?** The gate that keeps it true, the caps it needs, and the
   mechanism that puts an example in front of a lane.
3. **Does describing it change what a lane writes?** One arm, one fixture, one
   requirement, the house model in the brief against G8's two arms, which
   received no sample.

### 1.2 The arms

| Arm | What it does | Board task |
| --- | --- | --- |
| the five language lanes | describe the six examples of one language file, each in that language's house form | task-42 … task-46 |
| the sample arm | implements R-15 in `D:\project\g9\lab-3` with the corpus's house model in its brief, and reports the docstring it wrote | task-47 |
| the measurer | independently measures the corpus after the lanes land | to be created |
| the coordinator | the caps, the fifth gate check, the records, the verdict | task-48 |

The five lanes are independent: five files, five write sets, no shared state.
The sample arm runs in its own fixture and touches none of them.

### 1.3 The honest limits

- **n = 1 per arm.** The sample arm is one lane, one change, one fixture.
- **The sample arrives in the brief, not through the injection path.** The
  plugin is not reloaded in this session, so what the arm measures is "a
  described example in context" — the mechanism the injection uses — and not
  "the host delivered the example".
- **The toolchain limit was stated too strongly, and measurement corrected it.**
  Go and Rust are genuinely absent on this host (`go`, `cargo` and `rustup`
  resolve to nothing), so those two files' descriptions can rest only on the
  cited guide, the gate and the reader — the same limit G7 recorded. Python and
  Java are **present**: `D:\project\swarm-lab\.venv\Scripts\python.exe` is
  CPython 3.12.0, and
  `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin\javac.exe` is a JDK
  17. TypeScript has `node` but no `tsc`. The Python and Java descriptions are
  therefore checked by **execution**, not only by reading — and that check is
  what falsified one of them (§3.4).
- **The corpus growth cap is nearly spent.** The 20 % cap the G7 design set
  leaves about 2 900 bytes; the descriptions spend most of them, and the
  SOLID example that G2 will unlock needs about 1 500 more. The cap will have
  to be revisited when G2 lands — a finding for that round, not a change to
  make here.
- **The injection path delivers an example only on a caret address.** The
  automatic path (a topic card, a core card) delivers rules with no sample
  beside them. The change that closes that gap belongs to G2 (task-20), which
  rewrites the same functions of `craft/inject.mjs`; this round does not touch
  that file.

## 2. The corpus before

### 2.1 The thirty examples

The corpus ships six worked examples per language file — one per section
(6, 7, 11, 12, 15, 18), each bound to one rule ordinal, each with a meta line
carrying its rule id, its version floor and its source guide. Measured with
the repository's own parser (`craft/parse-craft.mjs`, `parseExamples`), on
2026-12-08, before the lanes:

| Language | File | Examples | Example characters | Longest code | Described |
| --- | --- | --- | --- | --- | --- |
| python | `languages/python.md` | 6 | 1 714 | 9 lines | 1 |
| java | `languages/java.md` | 6 | 1 719 | 7 lines | 0 |
| go | `languages/go.md` | 6 | 1 720 | 12 lines | 2 |
| typescript | `languages/typescript.md` | 6 | 1 755 | 10 lines | 0 |
| rust | `languages/rust.md` | 6 | 1 606 | 9 lines | 1 |
| **total** | | **30** | **8 514** | | **4** |

**Twenty-six of the thirty examples carry no description at all.** The four
that do are `python#15#3` (the house model), `go#15#3`, `go#18#1` and
`rust#15#3`.

Two of the undescribed examples are unidiomatic by their own file's §15 rule:
`go#6#2` `parsePort` and `go#7#1` `fileSize` are exported functions with no
doc comment, while the same file says *"A doc comment starts with the name it
documents"*; and `rust#6#2` `pub struct CfgError` carries no `///`, while the
same file says `///` is the published documentation.

### 2.2 What that costs a lane that imitates

G8 measured it: with no example in context, both arms wrote a **13-line**
docstring — a summary, four or five lines of prose restating the rule, and two
doctest blocks that no test in the fixture collects. The house model is three
description lines and one sentence of contract, and exactly one example in
thirty shows it.

### 2.3 The mechanism that delivers an example

`craft/inject.mjs`, read in full (413 lines):

- `parseAddresses` (`:90-112`) matches `\b(languages)\s*#\s*(\d{1,2})(\^)?` —
  the caret is the marker for "and the example".
- `selectCards` (`:138-282`) gives an addressed section priority 0 and, for a
  caret address only (`:200-221`), collects that section's examples into a
  separate `examples` array carrying `rule`, `ruleText`, `floor`, `source`,
  `tag` and `code`. The comment at `:197-199` says it plainly: *"An example is
  not a card: it spends neither the section budget nor the character budget."*
- `renderCards` (`:295-344`) writes each example as *"Worked example for
  {address}, the rule {rule}:"*, the rule text, the floor, the source, and the
  demonstration code in a fence (`:310-322`).
- `createLedger` (`:369-413`) gives a card once per agent.

So the mechanism the user describes — the demonstration code injected as a
one-shot sample — **already exists**, and it is free of the card budget. What
is missing is the corpus it draws from: twenty-six of the thirty examples are
code without a word of description, so the sample a lane receives teaches it
the shape of undescribed code.

## 3. The instrument

### 3.1 The fifth gate check

`test/craft-examples.test.mjs` now carries a fifth check beside the four it
had — *"every example describes its api"*. It is deliberately a shape check,
because shape is what this host can prove:

```js
const DESCRIBES = {
  python: { opens: /^\s*"""/, comment: null, python: true, above: /^\s*(async\s+)?(def|class)\b/ },
  go: { opens: /^\s*\/\/[^\/]/, comment: /^\s*\/\//, above: /^\s*(func|type|var|const)\b/ },
  rust: { opens: /^\s*\/\/\/\s*\S/, comment: /^\s*\/\/\//, above: /^\s*(pub |fn |struct |enum |trait |impl )/ },
  java: { opens: /^\s*\/\*\*/, comment: /^\s*\*/, above: /^\s*(public |final |abstract |class |interface |enum |record )/ },
  typescript: { opens: /^\s*\/\*\*/, comment: /^\s*\*/, above: /^\s*(export\s+)?(const|let|var|function|class|async|type|interface|enum)\b/ },
}
```

The description must open in the language's house form, and it must be
**attached** to the item it documents — a description that floats at the top of
a block documents nothing. For the doc-comment languages the attachment is the
declaration below the comment block; for Python it is the `def` or `class` the
docstring sits under, or the head of the block when the block is a module.
Two details earn their place in the code:

- Python's docstring **opens and closes with the same delimiter**, so the
  descriptions are the blocks *between* the pairs — a naive "every line that
  opens a docstring is a description" reads the closing `"""` as a second,
  dangling description.
- Rust puts an item's **attributes between its doc comment and its `fn`**
  (`/// …` then `#[test]` then `fn …`), so the attachment walks over the
  attribute lines.

**The check is falsifiable and it fails now**: run against the corpus before
the lanes, it printed `ok` for exactly the four described examples and `FAIL`
for the other twenty-six, 601 checks in all, exit 1.

### 3.2 The caps, and why they moved

| Cap | Before | After | Why |
| --- | --- | --- | --- |
| `perFileChars` | 1 800 | 2 400 | six described examples need about 2 000 characters; the five files had 45–194 characters of headroom left |
| `perExampleLines` | 12 | 14 | the longest TypeScript example (10 lines) plus a four-line TSDoc block, and the three longest Go examples (12 lines) plus a two-line doc comment, both reach 14 |
| `perExampleChars` | 1 200 | 1 200 | the longest example was 368 characters; a description does not reach it |
| `perFile` | 6 | 6 | one example per section, one per rule |

### 3.3 The sample arm's instrument

The arm answers four questions in its report: the docstring it wrote, verbatim;
its line count and whether it carries a doctest; whether it states the
caller's contract rather than the requirement's rule; and how it differs from
the docstrings of the functions already in the file — which are longer and
carry doctest blocks. The comparison is with G8's two arms, which received no
sample. The tension between the model's shape and the neighbourhood's shape is
reported, not resolved: which of the two the project wants is the project's
call, not this round's.

### 3.4 The instrument failed three times, and the lanes said so

The gate is the round's instrument, so its failures belong in the record as
prominently as its passes.

1. **The forbidden-shape rule forbade the house form.** It rejected every code
   line starting with ` * `, which is the continuation line of a Javadoc or
   TSDoc block — the shape a multi-line description takes in two of the five
   languages. The TypeScript lane hit it, wrote single-line blocks as a
   workaround, and reported the deviation instead of absorbing it. The lead
   fixed the rule: a doc comment's continuation lines are exempt.
2. **The TypeScript shape rule demanded an export.** The lane added `export`
   to a local `const` because the rule required an exported declaration, which
   changed the demonstrated API and broke G9-5. Also the instrument's fault.
   The rule now accepts a declaration that is not exported — a test's local
   `const` is a documented item too — and the added keyword has been reverted.
3. **A Rust example had no item to describe.** `rust#11#2` was a bare
   sequence of statements, and a `///` doc comment can only sit above an item.
   The lane wrapped the seven original statements in `fn bump() { … }` — same
   names, same behaviour, byte-identical meta line — documented that function,
   and reported the change as a deviation in §1 of its report rather than
   absorbing it. A description needs something to attach to; sometimes making
   the example an item is the honest price.

And the failure no gate could produce:

4. **A description that was false, and the shape check approved it.** The
   Python lane's first text for `python#6#1` said *"A timed-out fetch is
   logged; the others still finish."* The gate could not see it — a shape check
   cannot read a sentence. The lead's probe ran the behaviour
   (`asyncio.TaskGroup`, one task raising `TimeoutError`, two siblings
   sleeping) and printed `FINISHED: []`: **one timeout cancels its siblings**,
   the opposite of the sentence. The lane corrected the text and re-verified
   every clause by execution:
   *"Fetch every id concurrently. / One timed-out fetch cancels the rest; the
   timeouts are logged together."*

The lesson is the round's, and it is the same one the requirement file records
in Amendment 2: **a description that is never executed is a description nobody
checked.** The instrument proves the shape; only a run proves the claim. Two
of the five languages could be run on this host, and the one that was run
found a false sentence on its first pass.

### 3.5 What the probes can and cannot prove

The Python lane's own caveat is the right one and it is recorded in its
report: the corpus's snippets call helpers the corpus does not define
(`fetch()`, `logger`, `export_rows()`), so the probes supplied stand-ins with
the same shape. **What the probes verified is the behaviour each description
talks about, not that the shipped snippets run in a project that supplies
those helpers.** The constant-time property of `compare_digest` is not proved
by a timing average — the medians (73.7 ns equal, 78.7 ns unequal) overlap —
so the description does not claim it; the section's own bullet carries it.
Go and Rust have no runtime here at all, so their descriptions rest on the
cited guide, the gate and the reader — and the reader found one overclaim
there (§4.3), which is what having a reader is for.

### 3.6 The TypeScript file, verified by running it

The TypeScript lane could not run its own examples — its budget went before
it could — and it said so rather than claiming the check. A separate lane
(board task-50, `.agents/reports/g9-example-typescript-verification.md`) ran
them. Node v26.13.1 executes `.ts` natively (`process.features.typescript` is
`strip`), so each probe is the shipped example copied verbatim and run with
`node <file>.ts`; no `tsc`, no `npm install`, no network.

**Six of the six descriptions hold — no false claim, no unsupported claim** —
and each verdict carries the probe's own output:

| Rule id | What the probe measured | Verdict |
| --- | --- | --- |
| `typescript#6#2` | five JSON-number inputs return numbers (42, −1, 0, 42.5, 1000); eight others throw — `SyntaxError` for non-JSON, `Error: bad` for JSON that is not a number | holds |
| `typescript#7#1` | the buffer is `[]` after `write` returns, and the pushed `'ready'` was observed; a `using` scope holds `["one"]` inside and `[]` after the scope ends | holds (both descriptions) |
| `typescript#11#3` | `refresh` returned before the promise settled, did not throw, logged exactly one `console.error` carrying `Error: boom`, zero unhandled rejections | holds |
| `typescript#12#2` | the string `hidden` appears 0 times with the mock in force and 1 time in the control without it; `console.log` is the original again after the test | holds |
| `typescript#15#1` | both ends inside, an interior value inside, exterior values outside | holds (both descriptions) |
| `typescript#18#3` | equal bytes equal, differing bytes unequal, unequal lengths unequal **without throwing** — while `timingSafeEqual` itself raises `RangeError: Input buffers must have the same byte length`, so the length guard in `equal()` is load-bearing | holds |

Two limits the lane states rather than hides. **Type stripping erases the
annotations**, so `export type Port = { first: number; last: number }` has no
runtime existence at all: its behavioural clause — *"both ends included"* — is
a property of the pair (the type and the function that implements it) and is
exercised through `inRange`; its naming clause is not a behavioural claim and
was not executed. And a **synchronous** throw inside `load` propagates out of
`refresh`, while the description speaks of a *rejection* — the description is
about the rejection path and does not claim otherwise.

Resting on the cited guide alone, because this host cannot falsify them: the
six meta-line version floors, the compiler-level claims (no `tsc` here) and the
lint citation for `typescript#11#3` (no `eslint` here). The web-search surface
returned no API key, so the floors were not re-verified online either.

The lane's first probe measured nothing and said so: its interceptor restored
`console.error` before the rejection settled. The report carries that failure
and its fix verbatim, and the corrected probe's output.

## 4. The arms

### 4.1 The five language lanes

Each lane had one file, one write set, and the same brief: describe the six
examples of that file in that language's house form — at most three lines, the
caller's contract, never the type, never a restatement of the section's own
rule, no doctest — with the demonstrated API, the rule id, the floor, the
source and the meta line byte-identical.

One lane had to be run twice. The Java lane (bed-builder) read for forty
minutes, wrote nothing, created no probe, and did not answer a status
request; the lead interrupted it and reassigned the task, and the second lane
(corpus-writer) wrote the six Javadoc blocks within its first twelve tool
calls — the order the brief was given after the first lane stalled by reading
and never writing. The record of the first attempt is on the board (task-43,
revisions 2–4), and no part of it is a finding about the Java file: the file
was untouched until the second lane wrote it.

| Language | File | Described | Example characters | Longest code | The house form used | Checked by |
| --- | --- | --- | --- | --- | --- | --- |
| python | `languages/python.md` | 1 → 6 of 6 | 1 714 → 2 273 | 10 lines | docstring under the `def`/`class` | **execution** (CPython 3.12.0) |
| go | `languages/go.md` | 2 → 6 of 6 | 1 720 → 2 233 | 14 lines | `//` above the declaration | reading (no Go runtime) |
| rust | `languages/rust.md` | 1 → 6 of 6 | 1 606 → 2 300 | 12 lines | `///` above the item, attributes stepped over | reading (no Rust runtime) |
| typescript | `languages/typescript.md` | 0 → 6 of 6 | 1 755 → 2 362 | 12 lines | `/** … */` TSDoc | **execution** (Node 26, type stripping) |
| java | `languages/java.md` | 0 → 6 of 6 | 1 719 → 2 358 | 8 lines | `/** … */` Javadoc above the declaration, annotations stepped over | **execution** (JDK 17; one example on a stand-in) |

The rust figure is 2 300, not 2 286: the reader's finding cost that sentence
four characters (§4.3) and the lead's correction to `rust#15#3` added more
(§4.4). The python and go figures moved the other way — the six corrections of
§4.4 shortened their descriptions, and the figures are the ones measured after
them. The java figure is the lead's own measurement, block
characters included; the lane's own figure — the code inside the fences, with
blank lines and Javadoc lines excluded — is 971 → 1 213, because that is the
number that speaks about the code rather than about the prose around it.

Four things the lanes did that the brief did not ask for, and reported rather
than absorbed:

- **Two examples were already in house form and were left byte-identical** —
  `python#15#3` (the corpus's own reference model, which the requirement file
  exempts) and, in Go, `go#15#3` and `go#18#1`. A lane that rewrites an
  example that already describes is doing harm, and two lanes proved they
  understood the difference.
- **A Rust example had no item to describe** (`rust#11#2` was a bare sequence
  of statements). The lane wrapped the seven unchanged statements in
  `fn bump() { … }` and documented that function — the smallest item that
  preserves the demonstrated behaviour, which is now the round's rule
  (Amendment 3).
- **A TypeScript example had no item to describe either** (`typescript#12#2`
  was a bare `test(…)` call). The lane bound it to a local `const
  logReplaced =` — same rule, same disclosure. The lane also proved, on a
  copy of the gate outside the repository, that restoring the bare call makes
  the gate fail: a description with nothing to attach to is not a description.
- **Four Java examples had no item to describe either.** A Javadoc attaches to
  a **declaration**, and `java#7#1` was a bare try-with-resources block,
  `java#11#6` a bare executor block, `java#12#1` a bare `@Test` method and
  `java#18#3` a bare sequence of statements. The lane gave each the smallest
  enclosing item that preserves the demonstrated behaviour — `firstLine(Path)`,
  `loadOrderAsync(String)`, `class OrderTest`, `verify()` — under the same
  Amendment 3, and listed all four. **One of the four was then changed by the
  lead**: `java#12#1`'s Javadoc described the assertion but sat above
  `public class OrderTest`, so it documented the scaffolding rather than the
  test; it now sits inside the class, above `@Test void totalsTheOrder()`,
  which is where the Javadoc tool reads a documented member from. Two bytes
  of indentation, and the description now attaches to the thing the example
  demonstrates.

### 4.2 The sample arm

One lane, one fixture (`D:\project\g9\lab-3`), one requirement (R-15, the
docstring contract), and the corpus's house model quoted in full in its brief.
It wrote:

```python
    """Return the number of paragraphs in ``text``.

    A paragraph is a run of non-blank lines; a blank line separates two.
    """
```

Four physical lines, two of them text, no doctest. What it measured, against
the file it was working in: every neighbouring docstring in `core.py` is five
to nine physical lines longer than the one it wrote, and every one of them
carries a doctest block that the project's test command does not collect
(`--doctest-modules` is not in use). The arm's own note is the round's
answer to its third question: **the rule was already in its prompt** (the
craft card `python#15` says *"A function docstring says what the caller must
know — the contract, not the type"*) — what the sample added was the **shape**.
And the shape is exactly what G8's two arms lacked: they were handed the same
rule and produced thirteen-line docstrings that restated the rule and the
type, because nothing in front of them showed them what one looks like.

The fixture's own gates stayed green: `pytest -q` → 204 passed (baseline 194),
exit 0; statement coverage 100 % (130 statements, 0 missed); branch coverage
99 % with one pre-existing partial in `__main__.py`; `compileall -q src` exit
0; `core.__all__` = 9 and `textmetrics.__all__` = 11 against R-15's export
sets; the eight pinned values `[0, 0, 1, 1, 2, 2, 1, 2]`; the CLI's plain and
`--json` lines byte-identical to the baseline; R-01…R-14's pinned values,
`cli.py`, `report.py` and `pyproject.toml` untouched. `D:\project\g8\lab-1`
and `lab-2` were never read, and nothing in `D:\project\swarm-lab` was
modified — the original laboratory stays read-only, as in G8.

The measurement is n = 1 in one arm, against G8's two arms with no sample.
It is a signal, not a statistic; §5 says what it does and does not carry.

### 4.3 The independent checks

A description can read true and be false, and only running it or re-deriving it
says which. So every description that could be executed was executed, by the
lane that wrote it and by a lane that did not; the two that could not be
executed were read by a reader who did not write them.

**Python, by execution (the Python lane, after the lead's probe falsified one of
its descriptions).** The lead's probe of `asyncio.TaskGroup` printed
`FINISHED: []`, and the description the lane had written for `python#6#1` —
*"A timed-out fetch is logged; the others still finish."* — was the opposite of
the behaviour: one task raising cancels its siblings. The lane re-measured every
claim in its file and rewrote that one description to *"One timed-out fetch
cancels the rest; the timeouts are logged together."* The other four hold as
written: `python#7#3`'s directory is gone after the block, after a raising body
too; `python#11#5` returns the texts in the order of `paths` and raises
`FileNotFoundError` out of the call rather than returning a partial result;
`python#12#2`'s assertion discriminates exactly its sentence (a header-first
export makes it hold, a rows-first export makes it fail). `python#18#2` was
rewritten as well — not because it was false but because it restated the
section's own bound rule and claimed more than the evidence carried. The
constant-time property itself is **not** proved by that measurement, and the
lane says so.

**TypeScript, by execution (task-50, `.agents/reports/g9-example-typescript-verification.md`).**
Six of six hold, each with the probe's output — the full table is in §3.6. The
lane was explicit about the two things it could not check (the version floors,
the compiler- and lint-level claims) and about the web-search surface being
dead on this host, so the floors rest on the cited guide alone.

**Java, by execution (the Java lane, `.agents/reports/g9-example-java.md`).**
Six of six hold, each with the probe's output, compiled and run with the JDK 17
on this host: the parse failure arrives as an `IOException` whose message names
the id; the first line is `hello` and an empty file yields `null`; the call
waits for the task (141 ms for a 120 ms task) and a task failure arrives as an
`ExecutionException`; the shipped assertion passes; 100 lines still pass and
101 do not; equal signatures do not throw and unequal ones raise
`SecurityException: signature mismatch`. **One of the six could not be executed
as written**: `java#11#6` uses `Executors.newVirtualThreadPerTaskExecutor()` and
a try-with-resources `ExecutorService`, which need Java 21, and this host has
17 — `javac` reports `symbol: method newVirtualThreadPerTaskExecutor()` and
that `ExecutorService` is not `AutoCloseable` before 19. That is not a corpus
defect (the example's meta line says `floor:21`), but it means that
description's verification rests on a stand-in the lane names, and the lane
says so rather than calling itself verified.

**Go and Rust, by reading (task-51, `.agents/reports/g9-example-go-rust-claims.md`).**
Twelve descriptions, not the eleven the brief said — the two files carry
twelve, nine written this round and three pre-existing. **Eleven hold, one
overclaims: none unsupported.** The three Go wordings the lead had already
ruled on ("in bytes", "the file is closed on the way out", "wrapping the
conversion failure") stand under this reader's reading too.

The overclaim is `rust#6#2`: *"It wraps the underlying read failure, so the
caller can inspect the cause."* `pub struct CfgError(io::Error);` keeps the
`io::Error` in a **private** field, and the snippet carries only
`impl From<io::Error> for CfgError` — no `impl std::error::Error`, no
`Display`, no `source()`, no accessor. So the cause cannot be obtained, matched
or downcast; `{:?}` prints the inner error's `Debug` rendering, which is a
debug print and not cause inspection. The section's own bullet says a custom
error implements `std::error::Error` and names its cause, so the sentence
promised the affordance the section requires and the snippet does not
deliver. **The lead's ruling: the promise goes, the snippet stays** — adding
the `Error` impl would change the demonstrated API, which G9-5 forbids. The
Rust lane owns the wording.

That reader also separated what rests on the snippet from what rests on a
guide, which is the distinction the round keeps making: `go#11#7`'s panic
sentence rests on Go's panic semantics rather than on the WaitGroup page the
example cites; `go#12#4`'s directory sentence rests on the library's contract
(the cited page truncated before the `T.TempDir` entry, so it could not be
quoted); `rust#11#2`'s poison recovery is the `std` Mutex's own wording. It
spent 27 tool calls against the brief's 22 and recorded all five overages
rather than hiding them.

### 4.4 The measurer's finding, and the six corrections

The independent measurer (board task-49, `.agents/reports/g9-example-measurer.md`)
did the measurement this round was about: it took the corpus from the files on
disk and from `HEAD`, using the repository's own `craft/parse-craft.mjs`, and
compared them with the requirement file rather than with the lanes' reports.
Its counts confirmed the lead's: 30 of 30 examples describe their API, all 30
meta lines are byte-identical to `HEAD`, the demonstrated API moved in exactly
the six disclosed deviations and nowhere else, and the round is, as it measured
it, **218 bytes over the G7 cap** — 72 621 against 72 403; the six corrections
below brought that to 191 — with every file's byte growth
sitting inside its example blocks and nothing else in the files moving.

Its judgement was the sharper half, and it disagreed with the round's verdict
in four places. Of the 26 new descriptions, twenty state the caller's contract
and four — `python#7#3`, `go#6#2`, `go#7#1`, `go#12#4` — state **both** the
contract and their own section's rule. That is the failure this round exists to
remove: a description that repeats the rule the section already carries teaches
the reader nothing they did not have. Two more (`go#15#3`, `rust#15#3`) name
the item and nothing else, and one (`go#18#1`) promises "at least 128 bits"
that `rand.Text()` does not show and that no runtime here could check.

The lead took the finding and corrected six descriptions. Comment text only: no
code, no meta line and no attachment moved.

| Rule id | Was | Now |
| --- | --- | --- |
| `python#7#3` | "The directory is removed when the block ends, so keep what you need inside it." | "The file it writes is deleted with the directory when the block ends." |
| `go#6#2` | "A text that is not a number yields an error wrapping the conversion failure." | "A text that is not a number yields an error whose cause is the conversion failure." |
| `go#7#1` | "The file is closed on the way out; a missing or unreadable file returns an error." | "A missing or unreadable file returns an error." |
| `go#12#4` | "The directory is removed when the test ends; a failed write fails the test." | "A failed write fails the test." |
| `go#15#3` | "Config holds the settings read from the configuration file." | "Config holds the settings read from the configuration file." + "`Name` is the only setting it carries." |
| `rust#15#3` | "Bytes in `data`." | "The number of bytes in `data`." |

Two of the corrections are worth naming, because they are the round's own
question asked in the other direction. `go#7#1`'s "the file is closed on the
way out" is true and invisible — a caller cannot observe it, so it belongs to
the section's rule, not to the description. `go#6#2`'s "wrapping the
conversion failure" named the mechanism the section owns; the contract is that
the error carries the cause, and that is what the description says now.

The rewritten python#7#3 sentence was re-verified by running it — the file
exists inside the block and is gone after it
(`D:\project\g9\probe-python-7-3.py`, `the file is deleted with the directory:
True`), because a rewritten claim is a claim nobody checked. The gate and the
suite were re-run after the six edits: 601 checks, no FAIL, exit 0; `node
test/run.mjs` green with 15 suites and 1 518 checks. The corrections also cost
27 bytes: the corpus stands at **72 594 bytes against the cap of 72 403 — 191
bytes over**, and the round's spend is 3 012 bytes (python +559, java +639,
go +513, typescript +607, rust +694).

## 5. The verdict

**The thirty examples now say what the caller must know.** Before this round
four of the thirty described their API at all (`python#15#3`, `go#15#3`,
`go#18#1`, `rust#15#3`); all thirty do now, each in its own language's house
form, and each attached to the declaration it documents. That is the round's
claim, and the gate proves its shape: 601 checks, every rule id `ok the example
describes its api:`, no FAIL line, `node test/run.mjs` green with 15 suites and
1 518 checks.

Shape is not truth, so the descriptions were checked for truth as well, and
the round's sharpest result is that **a description is a claim, and a claim
that nobody executes is a claim nobody checked**:

| Language | Descriptions | Checked by | Result |
| --- | --- | --- | --- |
| python | 6 | **execution** (CPython 3.12.0) | one description was **false** and was rewritten; five hold |
| typescript | 6 | **execution** (Node 26, native type stripping) | six hold |
| java | 6 | **execution** (JDK 17) | six hold, one of them on a named stand-in (its text needs Java 21) |
| go | 6 | reading (no Go runtime on this host) | six hold |
| rust | 6 | reading (no Rust runtime on this host) | five hold, one **overclaimed** and was rewritten |

The Python false description was the important one. It said *"A timed-out fetch
is logged; the others still finish."*; the truth is the opposite — a
`TaskGroup` cancels its siblings when one task raises, so the others do **not**
finish. A reader would never have caught it; the gate cannot catch it (it
proves shape); the lane would not have caught it, because its brief said no
runtime existed on this host. It was caught because the lead measured the
environment instead of believing the brief, and because the requirement file
was amended to require the execution check. Three amendments later the same
lesson appeared in the third language in a row — TypeScript was declared
unrunnable while Node 26 was sitting on the PATH running `.ts` files natively.

### 5.1 What the round changed beyond the descriptions

- **The instrument grew teeth, and it grew them when it was wrong.** The gate
  refused the TypeScript lane's `export` keyword; the rule was the defect, so
  `export` became optional and the keyword went. The forbidden-shape rule
  forbade the ` * ` continuation lines of a doc block, which made the house
  form unwritable; it now exempts them. The Java placement rule accepted only
  types, so a description above a *method* failed; it now accepts a
  declaration. Each of those three changes moved a rule to match the language,
  not the lane to match the rule, and the report says which was which.
- **The gate can still fail, and that was proved.** On a scratch copy of the
  gate and the corpus outside the repository, moving one Java description from
  the declaration it documents onto a statement inside the method makes the
  gate print `FAIL the example describes its api: java#12#1` and exit 1. The
  TypeScript lane proved the same for its own rule: restoring the bare
  `test('log replaced', (t) => {` — the form at HEAD — makes the gate print
  `FAIL the example describes its api: typescript#12#2` and exit 1 (that run
  showed 7 failures: this one plus the six Java ids still outstanding at the
  time). A check that cannot fail is theatre; these two can.
- **Six deviations, all disclosed.** Four Java examples, one Rust example and
  one TypeScript example had no item for a description to attach to. Each got
  the smallest item that preserves the demonstrated behaviour, and each is
  written down in its lane's report and on the board. The demonstrated
  behaviour is unchanged in all six.

### 5.2 What the round found, and what it did not fix

1. **The corpus crossed the G7 cap: 72 594 bytes against 72 403 — 191 bytes
   over** (HEAD measured at 69 582; the round spent 3 012). The per-file caps,
   the operative instrument, all hold: python 2 273, java 2 358, go 2 233,
   typescript 2 362, rust 2 300 against 2 400 each. **The corpus was not
   trimmed to fit**: the cap was set for a corpus that carried no descriptions,
   and shortening fifteen descriptions to save a budget set before they existed
   trades the goal for a proxy. What follows from the breach is the user's
   call, and the SOLID example G2 wants needs about 1 500 bytes more, so the
   cap has to move by about 1 691 bytes before G2 lands.
2. **`rust#6#2` promised an affordance the snippet does not have.** *"so the
   caller can inspect the cause"* — with a private field, no `Error` impl, no
   `source()`, the cause cannot be obtained, matched or downcast. The promise
   went; the snippet stayed, because adding the `Error` impl would change the
   demonstrated API, which the round forbids.
3. **The instrument's own limits are documented, not hidden.** The gate proves
   shape; it cannot tell a contract from a restatement of the rule. The
   TypeScript file's single-line TSDoc was kept as a deferral — the multi-line
   form needs about 280 more characters and the file stands 38 short of its
   cap.
4. **The sample arm works, and it is n = 1.** In a lab copy the lane wrote the
   house form the corpus is imitating — four physical lines, two of them text,
   no doctest — and its neighbours' docstrings are five to nine lines longer
   and carry doctests the project's test command does not collect. It is a
   signal, not a statistic.

### 5.3 What is not verified

- **Go and Rust have no runtime on this host.** Their twelve descriptions rest
  on the cited guides, the gate and an independent reader — not on execution.
  The reader separated what rests on the snippet from what rests on a guide,
  and said so: five claims rest on a guide (Go's panic semantics, `T.TempDir`'s
  removal clause, `crypto/rand`'s bit count, the `std` Mutex's poison
  recovery, `os.FileInfo.Size`'s unit).
- **The version floors were not re-verified online**: the web-search surface on
  this host is dead ("DeepSeek search has no API key for DEEPSEEK_API_KEY").
- **`java#11#6` cannot be executed as written here** — it needs Java 21 and
  the host has 17. Its verification rests on a stand-in.
- **`python#18#2`'s constant-time property is not proved by measurement.** The
  timing medians were too close to separate; what was verified is that equal
  and unequal inputs are both decided, and that a non-ASCII token raises.
- **The sample arm does not measure the injection path.** The plugin is not
  reloaded in this session, so `craft/inject.mjs` is read, not run.

### 5.4 The decisions this round hands to the user

- **The 20 % corpus cap.** 191 bytes over now, and about 1 691 before G2's
  SOLID example lands. Either the cap is restated against the corpus as it
  stands, or the SOLID example is written against a corpus that has grown past
  it. The lead did not move the cap on its own.
- **The TypeScript multi-line form**, deferred here for want of room and
  worth doing when the cap question is settled.

## 6. The records

* The requirement set of record: `.agents/requirements/g9-example-descriptions.md`
  (G9-1 … G9-10 and Amendments 1–6).
* The round report: this file.
* The lane reports: `.agents/reports/g9-example-{python,java,go,typescript,rust}.md`,
  `.agents/reports/g9-sample-arm.md`, and the three independent checks
  `.agents/reports/g9-example-typescript-verification.md`,
  `.agents/reports/g9-example-go-rust-claims.md`,
  `.agents/reports/g9-example-measurer.md`.
* The board: tasks 42–46 (the five lanes), 49 (the independent measurer),
  50 (the TypeScript execution check), 51 (the Go/Rust reading), 43 (the Java
  lane, reassigned and corrected). The ledger: one row, `global-design r13 (G9)`,
  and the row for the round that followed it, `global-design r14 (no url)`.
* The corpus: five language files, +3 012 bytes, six disclosed deviations, no
  example added, removed, moved or reordered, no meta line changed.
* The gate: `test/craft-examples.test.mjs`, five checks, the fifth one this
  round's; 601 checks, green.
* The original laboratory `D:\project\swarm-lab` stays read-only, as in G8.
* The probes live outside the repository — `D:\project\g9\java-probes\`,
  `D:\project\g9\ts-probes\`, `D:\project\g9\probe-*.py` — so no probe file
  is added to the tree.
* The round was built uncommitted and is committed and pushed on the user's
  later instruction (m10391); the records were edited to say so before the
  commit.
