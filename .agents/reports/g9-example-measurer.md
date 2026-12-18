# G9 — the independent measurer: what is on disk after the five language lanes

Date: 2026-12-08. Round: G9. Lane: the measurer. Board task: `task-49`.
Brief: `D:\project\g9\brief-measurer.md`. Requirement of record:
`.agents/requirements/g9-example-descriptions.md`.

**My write scope was one file: this report.** I changed no language file, no
gate, no map, no requirement file and no round report, and I ran no git write
command (`add`, `commit`, `checkout`, `stash`, `restore`). Every defect below
is named, not repaired.

---

## The four findings the lead should have first

**1 — The strongest: the corpus now teaches contracts, and the API barely
moved.** All 30 examples describe their API in their language's house form;
26 of them are new. In 24 of those 26 the description states what the caller
must know — the return, the failure mode, the ordering, the lifetime — and
does not repeat the rule the example sits under. The demonstrated API changed
in exactly six examples, and each of the six is a disclosed deviation with the
disclosed shape; I found no deviation that is not on Amendment 3's list, and
all 30 meta lines (rule id, floor, source) are byte-identical to `HEAD`.

**2 — The weakest: four descriptions repeat the rule instead of the contract,
and two more name the item and nothing else.** `python#7#3` ("The directory is
removed when the block ends"), `go#6#2` ("an error wrapping the conversion
failure"), `go#7#1` ("The file is closed on the way out") and `go#12#4` ("The
directory is removed when the test ends") each put their section's own rule
back in prose — the exact failure mode the round was chartered to remove. At
the other end, `go#15#3` ("Config holds the settings read from the
configuration file.") and `rust#15#3` ("Bytes in `data`.") describe the item
and tell the caller nothing it could not read off the signature. And
`go#18#1` promises "at least 128 bits of randomness" while the snippet is
`return rand.Text()` — a promise the example does not demonstrate and I cannot
check on this host.

**3 — The most surprising: every byte of the round's growth sits inside the
example blocks, and it is still over the cap.** For every one of the five
files the byte delta equals the example-character delta exactly (python
+568/+568, java +639/+639, go +545/+545, typescript +607/+607, rust
+680/+680): no prose outside the examples moved, no rule bullet was touched,
the whole round is 3 039 bytes of description. And 3 039 bytes is enough to
put the five files 218 bytes over the G7 cap of 72 403. Three Go examples also
sit exactly on the 14-line cap, so those files have no line headroom left at
all.

**4 — The one that would change the round's verdict: the round is over cap by
218 bytes, and the cap, not the lanes, is what needs a decision.** Measured:
69 582 bytes at `HEAD` → **72 621 bytes now**, against the G7 cap of **72 403**
— **218 bytes over**. The round's own requirement file already says "the cap
has to move by about 1 716 bytes before G2 lands", so the direction of the
decision is known; what is missing is the decision itself. Until the cap moves,
G9 cannot be accepted as "inside the cap", and every future description is
bought with a cap that is already spent. I do not judge whether the change is
a good idea — that is the lead's call — but this is the number that call turns
on.

---

## 1. What you measured and how

I measured the corpus as it stands on disk in
`D:\project\dsh-plugins\dsh-swarm-workflow`, with the repository's own parser
as the instrument, and compared it with the same files at `HEAD`
(`5cb5973e8f5c769fe98af48ec1431e8436e6e8bd`).

The parser: `craft/parse-craft.mjs`, imported by absolute `file:///` URL from
the throwaway script `D:\project\g9\measure-measurer.mjs` (outside the
repository):

```js
import { parseExamples, parseSections } from
  'file:///D:/project/dsh-plugins/dsh-swarm-workflow/craft/parse-craft.mjs'
```

The script does, per example: parse the working-tree file and the `HEAD` file,
match the two by rule id and section, compare the meta line byte for byte,
strip the description lines (a Python docstring, a Go `//` run, a Rust `///`
run, a Java/TypeScript block comment) from both, and compare what is left —
that is the demonstrated API. It counts the example's characters the way the
gate does (`meta + fence + code + fence`, joined with `\n`), counts its lines,
and prints the rule bullet the example is bound to, so the contract/rule
judgement is made against the rule's own text.

Commands, all run from the repository root:

```
node .agents/tools/regenerate-examples.mjs        # the map, dry run
node test/craft-examples.test.mjs                 # the fifth check
node test/run.mjs                                 # the whole suite
git show HEAD:skills/swarm-engineering/languages/<file>
git cat-file -s HEAD:skills/swarm-engineering/languages/<file>
git status --porcelain
```

## 2. The baseline, and how I confirmed it

The brief's baseline is **8 514 example characters** and **69 582 bytes** for
the five files, with **4 of the 30** examples already describing their API.
I did not take those numbers on trust; I re-derived all three from `HEAD`:

| Baseline claim | How I confirmed it | Result |
| --- | --- | --- |
| 8 514 example characters before the round | my own `parseExamples` pass over `git show HEAD:skills/...` , counting exactly as the gate's `blockOf` does | **8 514** — exact match |
| 69 582 bytes for the five files at `HEAD` | `git cat-file -s HEAD:<file>` for each of the five, summed | **69 582** — exact match |
| 4 of 30 described before the round | read the `HEAD` block of each candidate | exactly **4**: `python#15#3`, `go#15#3`, `go#18#1`, `rust#15#3` |

The four pre-described examples are **byte-identical to `HEAD` today** — I
diffed each block, and the lanes did not touch them (their character counts
are 355, 211, 212 and 173 before and after). So the round added descriptions
to 26 examples and changed none of the four that already had one.

Per-file baseline, measured: python 1 714, java 1 719, go 1 720,
typescript 1 755, rust 1 606 — 8 514 in total.

## 3. What I saw as risky or uncertain, and how it shaped the order of my work

**The gate cannot answer this round's question.** `test/craft-examples.test.mjs`
proves shape — that a description opens in the right form and sits attached to
the declaration it documents. It cannot tell a contract from a restatement of
the rule. So I never let a green gate stand in for the judgement; the gate
result is evidence about shape, and the table in §6 is evidence about meaning.

**"The file changed" is not "the corpus was quietly changed."** Six examples
legitimately changed what they demonstrate, because a description has to hang
on an item and those examples had none. If I had measured "does the file
differ from `HEAD`", the answer would have been "yes, in every file" and the
measurement would have been worthless. So my diff had to separate *description
lines* from *code lines* before it could say anything, and it had to be keyed
by rule id rather than by line number, because the six deviations move lines.
**I built the diff and the per-example table before I ran a single gate**, so
the gates could not shape my reading of the corpus.

**The cap breach was expected, and that is exactly why it had to be measured
first.** The round's own record says the cap is nearly spent. A measurement
made last, after a favourable gate run, is the measurement most likely to be
rounded away. I measured the bytes before I measured the descriptions, and
reported 218 bytes over the cap without softening it.

**My own instruments could lie, so I checked them against the baseline.** My
first two passes at detecting descriptions were wrong in ways that would have
flattered the round: the Python detector dropped the body lines of a
multi-line docstring, and the Java/TypeScript detector treated a one-line
`/** … */` as an unterminated block and swallowed the code beneath it. Both
errors made examples look *more* changed than they are. I fixed the detectors
and then re-derived the baseline: my instrument reproduced 8 514 and 69 582
exactly, which is the check that says the instrument is honest. I also
cross-checked the four pre-described examples against `HEAD` byte for byte.

**What I could not check by running.** There is no Go runtime and no Rust
runtime on this host (`go`, `cargo`, `rustup` resolve to nothing). Python
3.12 and a JDK 17 are present, and Node runs TypeScript natively — so the
limit is Go and Rust, not "no language toolchain". Java's examples are
fragments that name things the snippet does not define (`mapper`, `body`,
`digest`, `request`), and `java#11#6` carries `floor:21` while this host has
JDK 17, so neither can be compiled as written.

## 4. How I organised the work

One throwaway instrument outside the repository, one question at a time:

1. **Establish the baseline** (element 2) and prove the instrument against it.
2. **Per example**: description present, form, verbatim text, the rule bullet
   it must not restate, the character count before and after, the line count,
   and the diff's shape against `HEAD`.
3. **Check every difference against Amendment 3's list** — six disclosed
   deviations, each to be confirmed as the disclosed shape, and any other
   difference to be reported.
4. **Measure the growth** in the two units the brief names: example
   characters, and the five files' byte total against the cap.
5. **Run the gates and the map dry run**, and quote them.
6. **Execute what can be executed** — the Python examples whose promises can
   be checked — because a description that promises a failure mode is a
   promise, and the measurer's job includes checking promises.

Ownership was never in doubt: I wrote one file and it is this one.

## 5. How I verified

### 5.1 The gates (A5)

```
node test/craft-examples.test.mjs
GATE exit=0  fifth-check lines=30  FAIL lines=0
SUITE CHECKS: 601
```

The fifth check printed `ok  the example describes its api: <rule>` for all
**30** rule ids — `python#6#1, python#7#3, python#11#5, python#12#2,
python#15#3, python#18#2, java#6#1, java#7#1, java#11#6, java#12#1,
java#15#2, java#18#3, go#6#2, go#7#1, go#11#7, go#12#4, go#15#3, go#18#1,
typescript#6#2, typescript#7#1, typescript#11#3, typescript#12#2,
typescript#15#1, typescript#18#3, rust#6#2, rust#7#1, rust#11#2, rust#12#2,
rust#15#3, rust#18#3` — and no `FAIL` line anywhere in the suite.

```
node test/run.mjs
  15 test suites, 1518 checks executed
ALL SUITES PASSED (15 suites, 1518 checks)
```

(The suite count is 15, not the 10 the earlier bundle had: the corpus's own
test suites have been added since. The suite is green.)

### 5.2 The map (A3)

```
node .agents/tools/regenerate-examples.mjs        # no --write
languages with declarations: 5 -> 5
  python: 6 example(s), rule ids python#6#1, python#7#3, python#11#5, python#12#2, python#15#3, python#18#2 (64 chars of rule ids)
  java: 6 example(s), rule ids java#6#1, java#7#1, java#11#6, java#12#1, java#15#2, java#18#3 (52 chars of rule ids)
  go: 6 example(s), rule ids go#6#2, go#7#1, go#11#7, go#12#4, go#15#3, go#18#1 (40 chars of rule ids)
  typescript: 6 example(s), rule ids typescript#6#2, typescript#7#1, typescript#11#3, typescript#12#2, typescript#15#1, typescript#18#3 (88 chars of rule ids)
  rust: 6 example(s), rule ids rust#6#2, rust#7#1, rust#11#2, rust#12#2, rust#15#3, rust#18#3 (52 chars of rule ids)
DRY RUN: nothing written. Pass --write to apply.
```

`git status --porcelain -- craft/craft-map.json` is **empty** after the dry
run: the map is untouched. The `examples` key regenerates identically because
the meta lines did not move — which is exactly what A3 predicted, and the
reason it is worth a check.

### 5.3 The corpus was not quietly changed elsewhere (A2)

**Meta lines.** All 30 meta lines are byte-identical to `HEAD`
(`meta identical to HEAD: yes` for every example). Floors measured today:
python 3.11 / 3.5 / 3.9 / 3.5 / 3.6 / 3.6; java 8 / 7 / **21** / 9 / 8 / 8;
go 1.13 / 1.0 / 1.0 / 1.15 / 1.0 / **1.24**; typescript 4.0 / 5.2 / 3.0 /
18.13 / 1.8 / 14.18; rust 1.26 / 1.0 / 1.6 / 1.0 / 1.0 / 1.34. The rule id
and the source URL are unchanged with them (the meta line is compared whole).

**The diff's shape.** In 24 of the 30 examples the change is *purely
additive*: the example gained description lines and the code minus the
description is character-identical to `HEAD`. `git diff --numstat` shows the
same shape — python `13/0`, go `8/0`, typescript `9/1`, java `27/13`, rust
`23/7` — and the insertions are the descriptions.

**The six disclosed deviations**, each measured, each the disclosed shape:

| Example | The disclosed shape | What is on disk | Matches? |
| --- | --- | --- | --- |
| `java#7#1` | `firstLine(Path)` | `public static String firstLine(Path path) throws IOException {` wrapping the `try (BufferedReader …)` block that used to stand alone | yes |
| `java#11#6` | `loadOrderAsync(String)` | `public Order loadOrderAsync(String id) throws InterruptedException, ExecutionException {` wrapping the executor block | yes |
| `java#12#1` | `class OrderTest` | `public class OrderTest {` — and the Javadoc sits **inside** the class, above `@Test void totalsTheOrder()`, as the lead moved it | yes |
| `java#18#3` | `verify()` | `public void verify() {` wrapping the digest comparison that used to stand alone | yes |
| `rust#11#2` | `fn bump()` | `fn bump() {` wrapping the `Arc`/`Mutex` body that used to stand alone | yes |
| `typescript#12#2` | `const logReplaced =` | `const logReplaced = test('log replaced', (t) => {` — the `test(...)` call that used to stand alone now carries a name | yes |

**No deviation outside that list.** I compared every example's code minus its
description against `HEAD`. Twenty-four are identical; the six above are the
only differences, and each one is the smallest enclosing item, of the kind
Amendment 3 allows. I found no other change to what an example demonstrates.

### 5.4 The growth (A4)

**Example characters** (the gate's own counting unit: meta + fence + code):

| File | before | after | delta |
| --- | --- | --- | --- |
| python | 1 714 | 2 282 | +568 |
| java | 1 719 | 2 358 | +639 |
| go | 1 720 | 2 265 | +545 |
| typescript | 1 755 | 2 362 | +607 |
| rust | 1 606 | 2 286 | +680 |
| **total** | **8 514** | **11 553** | **+3 039** |

**The five files' byte total** (`git cat-file -s` at `HEAD`; the working tree
is LF, so the worktree size and the blob size agree):

| File | bytes at `HEAD` | bytes now | delta |
| --- | --- | --- | --- |
| python | 12 799 | 13 367 | +568 |
| java | 13 552 | 14 191 | +639 |
| go | 15 200 | 15 745 | +545 |
| typescript | 13 907 | 14 514 | +607 |
| rust | 14 124 | 14 804 | +680 |
| **total** | **69 582** | **72 621** | **+3 039** |

> **The round does not fit inside the cap. It is 218 bytes over.**
> Measured 72 621 bytes against the G7 cap of 72 403 bytes
> (72 621 − 72 403 = **218**). Every byte of the growth is inside the example
> blocks — for each file the byte delta equals its example-character delta —
> so the breach is the price of the 26 new descriptions and nothing else.

The per-file and per-example caps the gate enforces are all still met: the
per-file character counts are 2 282 / 2 358 / 2 265 / 2 362 / 2 286 against
the 2 400 cap; the longest example is 504 characters against the 1 200 cap;
and the longest examples — `go#7#1`, `go#11#7`, `go#12#4` at 14 lines — sit
exactly **on** the 14-line cap.

### 5.5 The promises that could be executed

A description that promises a failure mode is a promise. Four of the Python
examples can be run as written on this host (Python 3.12,
`D:\project\swarm-lab\.venv\Scripts\python.exe`); I extracted each snippet
from the file on disk and ran it:

| Example | What the description promises | What happened |
| --- | --- | --- |
| `python#15#3` | "Raises ValueError if `text` is not a port number." | `parse_port('8080')` → `8080`; `parse_port('abc')` → `ValueError: invalid literal for int() with base 10: 'abc'`; `parse_port('70000')` → `ValueError: port out of range: 70000` — **true** |
| `python#18#2` | "Tokens with non-ASCII characters raise TypeError." | `token_matches('a','a')` → `True`; `token_matches('é','é')` → `TypeError: comparing strings with non-ASCII characters is not supported` — **true** |
| `python#7#3` | "The directory is removed when the block ends" | after the `with` block, the directory no longer exists — **true** |
| `python#11#5` | "Results keep the order of `paths`; one unreadable file fails the call." | `read_all` returned `['a.txt', 'b.txt', 'c.txt']`; adding a missing file raised `FileNotFoundError` — **true** |

## 6. The table (A1)

Thirty examples. `chars` is the example's character count (meta + fence +
code) at `HEAD` → now; `lines` is the whole example's line count now, of
which the description is the listed number of lines. The verdict is my
judgement against the rule bullet the example is bound to: **contract** (the
description tells the caller what the caller must know), **rule** (it repeats
what the requirement says), **both** (and which part is the contract).

| rule | form | description, verbatim | chars HEAD→now | lines now (desc) | verdict |
| --- | --- | --- | --- | --- | --- |
| `python#6#1` | docstring | "Fetch every id concurrently.<br>One timed-out fetch cancels the rest; the timeouts are logged together." | 336→456 | 10 (3) | contract |
| `python#7#3` | docstring | "Write the export header into a temporary directory.<br>The directory is removed when the block ends, so keep what you need inside it." | 262→400 | 6 (3) | **both** — clause 2 repeats the rule's cleanup promise; "keep what you need inside it" is the contract |
| `python#11#5` | docstring | "Return the text of every file in `paths`.<br>Results keep the order of `paths`; one unreadable file fails the call." | 271→403 | 7 (3) | contract |
| `python#12#2` | docstring | "The export writes its header row before any data row." | 255→319 | 5 (1) | contract |
| `python#15#3` | docstring | "Return the port number in `text`.<br><br>Raises ValueError if `text` is not a port number." | 355→355 | 9 (4) | contract (unchanged; the house model) |
| `python#18#2` | docstring | "Return True when `given` matches `expected`.<br>Tokens with non-ASCII characters raise TypeError." | 235→349 | 5 (3) | contract |
| `java#6#1` | Javadoc | "Load the order for {@code id}; a parse failure names the id." | 352→420 | 8 (1) | contract |
| `java#7#1` | Javadoc | "Return the first line of {@code path}; null at end of file." | 240→378 | 6 (1) | contract *(deviation: `firstLine(Path)`)* |
| `java#11#6` | Javadoc | "Load the order for {@code id}; the call waits for the task." | 264→430 | 7 (1) | contract *(deviation: `loadOrderAsync(String)`)* |
| `java#12#1` | Javadoc | "The order total, checked against one order's two lines." | 245→347 | 8 (1) | contract *(deviation: `class OrderTest`; the Javadoc is inside the class)* |
| `java#15#2` | Javadoc | "Whether the invoice is too long: 100 lines still pass." | 295→359 | 7 (1) | contract |
| `java#18#3` | Javadoc | "Verify the signature; a mismatch throws SecurityException." | 323→424 | 8 (1) | contract *(deviation: `verify()`)* |
| `go#6#2` | `//` | "parsePort returns the port number in text.<br>A text that is not a number yields an error wrapping the conversion failure." | 293→419 | 9 (2) | **both** — line 1 is the contract; line 2 repeats the `%w` chain rule |
| `go#7#1` | `//` | "fileSize returns the size in bytes of the named file.<br>The file is closed on the way out; a missing or unreadable file returns an error." | 329→471 | 14 (2) | **both** — the first clause repeats the defer rule; the error clause is the contract |
| `go#11#7` | `//` | "runAll runs each task in its own goroutine and returns when they all finish.<br>A panic in any task takes the whole process down." | 315→448 | 14 (2) | contract |
| `go#12#4` | `//` | "TestWrite writes a byte into a file in a temporary directory.<br>The directory is removed when the test ends; a failed write fails the test." | 360→504 | 14 (2) | **both** — the cleanup clause repeats the `t.TempDir()` rule; the rest is the contract |
| `go#15#3` | `//` | "Config holds the settings read from the configuration file." | 211→211 | 4 (1) | contract, but thin — unchanged from `HEAD`; it names the item |
| `go#18#1` | `//` | "NewToken returns a random token with at least 128 bits of randomness." | 212→212 | 4 (1) | contract, but the "128 bits" claim is not shown by `rand.Text()`; unchanged from `HEAD` |
| `typescript#6#2` | TSDoc | "Return the number in `raw`, which must be JSON text of a number; anything else throws." | 361→455 | 10 (1) | contract |
| `typescript#7#1` | TSDoc ×2 | "A log buffer cleared when the scope that owns it ends.<br>Push a readiness line to `file`; the log is empty when the call returns." | 357→499 | 12 (2) | contract |
| `typescript#11#3` | TSDoc | "Run `load` and return before it settles; a rejection is logged, not thrown." | 240→323 | 4 (1) | contract |
| `typescript#12#2` | TSDoc | "The registered test: it replaces `console.log` while it runs." | 246→335 | 6 (1) | contract *(deviation: `const logReplaced =`)* |
| `typescript#15#1` | TSDoc ×2 | "The bounds of a port range, both ends included.<br>Whether `port` lies within `range`, both ends included." | 285→403 | 6 (2) | contract |
| `typescript#18#3` | TSDoc | "Whether `a` and `b` hold the same bytes; unequal lengths are never equal." | 266→347 | 5 (1) | contract |
| `rust#6#2` | `///` | "The error a configuration file load returns.<br>///<br>It keeps the read failure inside; the caller cannot inspect the cause." | 368→496 | 12 (3) | contract — it states a real limitation of the snippet rather than promising the `Error` trait the snippet does not implement |
| `rust#7#1` | `///` | "A worker that joins its thread when it is dropped.<br>///<br>The join result is discarded, so a panicking thread does not propagate." | 280→415 | 11 (3) | contract |
| `rust#11#2` | `///` | "Increments a counter on another thread and waits for it to finish.<br>A poisoned lock is recovered, so an earlier panic does not stop the count." | 330→522 | 12 (2) | contract *(deviation: `fn bump()`)* |
| `rust#12#2` | `///` | "Checks that `add` returns the sum of its arguments.<br>///<br>Fails the test when the sum is not returned." | 213→334 | 10 (3) | contract |
| `rust#15#3` | `///` | "Bytes in `data`." | 173→173 | 4 (1) | contract, but thin — unchanged from `HEAD`; it names the item |
| `rust#18#3` | `///` | "The balance after the deposit.<br>///<br>Fails with the message `overflow` when the sum does not fit." | 242→346 | 6 (3) | contract |

**Counts.** 30 of 30 describe their API. 26 are new; 4 (`python#15#3`,
`go#15#3`, `go#18#1`, `rust#15#3`) were already described at `HEAD` and are
untouched. Of the 26 new ones, **20 are contract-only and 6 are both**
(`python#7#3`, `go#6#2`, `go#7#1`, `go#12#4` — and, in the weaker sense,
`go#18#1`/`rust#15#3` in the four pre-described set). **None is rule-only**:
no description in the corpus is nothing but a restatement of its rule.

## 7. What I deliberately did not do, and what I could not verify

- **I did not execute the Go or Rust examples.** There is no Go runtime and no
  Rust runtime on this host — `go`, `cargo` and `rustup` resolve to nothing.
  Those two files' descriptions rest on the rule bullets in the files, on the
  gate, and on a reader. I did not write that "no language toolchain exists on
  this host": Python 3.12 and a JDK 17 **are** present, and Node runs
  TypeScript natively.
- **I could not compile the Java examples.** They are fragments that name
  things the snippet does not define (`mapper`, `body`, `digest`, `request`),
  so they do not compile as written; and `java#11#6` carries `floor:21` while
  this host has a JDK 17, so that one could not be compiled here even with the
  missing names supplied. I did not construct a compiling scaffold — that
  would have been a different measurement from the one I was asked for.
- **I did not execute the TypeScript examples.** Node 26 runs `.ts` natively,
  but the snippets are fragments (a `test(...)` registration, an exported
  function that needs a module context), not programs.
- **Two Python examples were not executed**: `python#6#1` (needs `fetch` and
  `logger`) and `python#12#2` (needs `export_rows` and a pytest fixture). The
  other four were executed; §5.5 records their output.
- **I did not audit the five lane reports line by line.** I read the round
  report (`.agents/reports/g9-example-descriptions.md`) and the requirement
  file, and I measured the corpus itself rather than the lanes' accounts of
  it; I did not cross-check every numeric claim the five lane reports make
  against the disk.
- **I did not read the requirement file in full.** I used it by grep for the
  passages on restatement and on the cap ("the cap has to move by about 1 716
  bytes before G2 lands"), and the board task's requirement block as the
  operative statement. A full reading might have revealed further
  requirements I did not measure against.
- **I did not judge whether the change is a good idea.** That is the lead's
  call, on the evidence above.
- **I changed nothing but this report.** No git write command was run; the
  map is untouched; the language files, the gate, the requirement file and the
  round report are as the lanes left them. One thing to declare: executing the
  Python examples made this host create a temporary directory inside the
  repository root (`tmp4pmizndm/`, three 5-byte files from the `python#11#5`
  run, because the host's TEMP pointed there). I verified that it held only
  those three files, removed it, and confirmed with `git status --porcelain`
  that the tree now shows the lanes' changes and this report alone.
- **I did not verify the corpus against a canonical checkout.** Every
  measurement is against the working tree of this repository at `HEAD`
  `5cb5973`.
- **Two of my own counting passes were wrong before they were right** (the
  Python docstring body and the single-line Javadoc, §3). The baseline
  reproduction (8 514 and 69 582, both exact) is the evidence that the final
  instrument is honest; the earlier passes' numbers were discarded, not used.

## 8. The statement about my own prompt

**Yes — my prompt carried a section headed "Code Health and Change Risk
Policy."** It is §7.0 of the global execution policy, and it opened:

> "**Code Health and Change Risk Policy.** Code health informs implementation
> strategy, delegation, verification, and acceptance. It does not replace the
> task's functional requirements or justify unrelated refactoring."

followed by §7.1 **"Two Distinct Assessments"**:

> "**Code Health:** How maintainable, understandable, and structurally sound is
> the relevant existing code? **Change Risk:** How risky is the specific change
> being proposed? They are related but not interchangeable…"

So my prompt had the Code Health / Change Risk framing, but it also had
something the earlier arms of this round did not: the craft card
**python#15** was delivered with it —

> "A function docstring says what the caller must know — the contract, not the
> type, which the signature already carries."

— which is the rule my contract/rule judgement rests on, handed to me
alongside the round's question. The craft cards delivered with this turn were
`java#7`, `java#11`, `java#12`, `java#18`, `rust#11`, `python#6`, `python#8`,
`rust#6`, `rust#8`; `typescript#12` was listed as asked for but its text was
not delivered ("Not delivered, because the budget for one turn is finite"), so
my reading of the TypeScript descriptions rests on the rule bullets I measured
in `typescript.md` itself.

---

## Conclusion

The corpus answers the round's question in the affirmative, on the disk: all
thirty worked examples describe their API in their language's house form, and
in the great majority the description says what the caller must know rather
than what the rule says. The demonstrated API moved six times, every time by
the smallest enclosing item, every one of them disclosed and each matching the
disclosed shape; every meta line is byte-identical to `HEAD`; the map
regenerates identically; the gates are green (`30` fifth-check lines, no
`FAIL`, `ALL SUITES PASSED (15 suites, 1518 checks)`); and the four Python
promises that can be executed are true.

One number does not fit: **72 621 bytes against a 72 403-byte cap — 218
bytes over.** That is a decision for the lead, and the round's own record
already anticipates it. I did not trim anything, and I did not repair
anything.

## What I did not cover

- The Go and Rust examples were never executed (no runtime for either on this
  host), and the Java and TypeScript examples were never executed either
  (fragments; `java#11#6` needs Java 21 and this host has 17).
- The five lane reports' claims were not audited line by line.
- The requirement file was consulted by grep, not read in full.
- The round's own decision — whether 218 bytes over the cap is acceptable, or
  whether the cap moves — is not mine to make, and I did not make it.
