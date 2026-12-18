# G9 — the six Rust worked examples describe their API

Requirement of record: `.agents/requirements/g9-example-descriptions.md` (blocks G9-1 … G9-9).
Board task: `task-46`. Lane: Rust.

Repository `D:\project\dsh-plugins\dsh-swarm-workflow`, branch `004-graph-task-capability`.
Node `C:\Program Files\Volta\node.exe`. One file changed: `skills/swarm-engineering/languages/rust.md`
(`git diff --stat`: `1 file changed, 23 insertions(+), 7 deletions(-)`). This report is the second
file in my write set. No git write command was run.

## 1. What you changed and why

Five descriptions were added, each in Rust's house form — a one-sentence summary and the line that
says what the caller must know. The sixth example (`rust#15#3`) already carried the brief's
reference description and was left byte-identical.

Four of the five use three lines (summary, a blank `///`, one contract line), the shape the brief's
reference model shows. `rust#11#2` uses two, because its block is the longest in the file and the
per-example code-line cap has to hold under both numbers that are in circulation (see §3).

| rule id | description written | what the caller now knows |
| --- | --- | --- |
| `rust#6#2` (`rust.md:86-88`, above `pub struct CfgError(io::Error)` at `:90`, before its `#[derive(Debug)]` at `:89`) | `/// The error a configuration file load returns.`<br>`///`<br>`/// It wraps the underlying read failure, so the caller can inspect the cause.` | which error a configuration file load returns, and that the underlying read failure is still inside it — the cause can be inspected rather than guessed. |
| `rust#7#1` (`:110-112`, above `struct Worker {` at `:113`) | `/// A worker that joins its thread when it is dropped.`<br>`///`<br>`/// The join result is discarded, so a panicking thread does not propagate.` | that dropping the worker joins its thread, and that the join result is discarded — a panicking thread does not propagate to the drop site. |
| `rust#11#2` (`:180-181`, above `fn bump()` at `:182`) | `/// Increments a counter on another thread and waits for it to finish.`<br>`/// A poisoned lock is recovered, so an earlier panic does not stop the count.` | that the increment runs on another thread and the call waits for it, and that a poisoned lock is recovered so an earlier panic does not stop the count. |
| `rust#12#2` (`:209-211`, above `#[test] fn adds_two()` at `:212-213`) | `/// Checks that `add` returns the sum of its arguments.`<br>`///`<br>`/// Fails the test when the sum is not returned.` | what the test asserts, and that it fails when the sum is not returned. |
| `rust#15#3` (`:259`, above `pub fn byte_len(…)` at `:260`) | unchanged — `/// Bytes in `data`.` | already stated; this is the brief's reference model and it already passed the gate. |
| `rust#18#3` (`:303-305`, above `fn deposit(…)` at `:306`) | `/// The balance after the deposit.`<br>`///`<br>`/// Fails with the message `overflow` when the sum does not fit.` | that the result is the balance after the deposit, and that the call fails with the message `overflow` when the sum does not fit. |

**One structural change, reported as a deviation.** `rust#11#2`'s seven original statements
(`let counter = …` … `.join();`) are now wrapped in `fn bump() { … }`. Reason: the block contained no
item line at all — the gate's `above` pattern (`pub |fn |struct |enum |trait |impl `) matched nothing
in it, so no `///` could sit above an item and the check could not be satisfied by a description
alone (the baseline probe measured `documented=-1`). The statements were also bare `let`s at file
scope, which is not valid Rust. The wrapper changes no name, no behaviour, no rule id, floor or
source; the meta line is byte-identical and the block's seven statements are the same statements,
re-indented.

## 2. The baseline

Measured before the first edit, in the repository root:

```
node test/craft-examples.test.mjs
```
exit 1 —
```
SUITE CHECKS: 601
FAILURES: 11
```
The eleven `FAIL  the example describes its api: …` lines were `java#6#1`, `java#7#1`,
`java#11#6`, `java#12#1`, `java#15#2`, `java#18#3` (the Java lane's work) and `rust#6#2`,
`rust#7#1`, `rust#11#2`, `rust#12#2`, `rust#18#3`. `rust#15#3` already passed.

```
node test/run.mjs
```
exit 1 — `15 test suites, 1518 checks executed` / `1 of 15 SUITE(S) FAILED (1518 checks executed)`
(the failing suite is `craft-examples.test.mjs`).

Per-example measurement (throwaway probe outside the repository,
`D:\project\.tmp-g9-probe\measure-rust.mjs`, which reads the file through the repository's own
`craft/parse-craft.mjs` and applies the gate's own patterns):

```
rust#6#2 lines=9 blockChars=368 docLines=0 opens=-1 documented=2 gate=FAIL
rust#7#1 lines=8 blockChars=280 docLines=0 opens=-1 documented=0 gate=FAIL
rust#11#2 lines=8 blockChars=330 docLines=0 opens=-1 documented=-1 gate=FAIL
rust#12#2 lines=7 blockChars=213 docLines=0 opens=-1 documented=3 gate=FAIL
rust#15#3 lines=4 blockChars=173 docLines=1 opens=0 documented=1 gate=PASS
rust#18#3 lines=3 blockChars=242 docLines=0 opens=-1 documented=0 gate=FAIL
examples=6 described=1 totalExampleChars=1606 fileBytes=14124
```

`opens=-1` means the block has no `///` line; `documented=-1` means it has no item line for one to
sit above.

## 3. What you saw as risky or uncertain, and how that shaped the order of your work

- **Where the `///` may sit.** The check requires the description to sit *directly above* the item,
  and the gate's `above` pattern only matches `pub |fn |struct |enum |trait |impl ` lines. A `///`
  placed between `#[derive(Debug)]` and `pub struct CfgError` would carry the same index as the item
  and fail `opens < documented`. → I read the first `above` match of every block before writing and
  put the description before the attribute, not between it and the item.
- **`rust#11#2` had no item to document.** A description alone could not satisfy the check there.
  → I measured this in the baseline (before editing), decided the wrap early, and report it as a
  deviation instead of quietly reshaping the sample.
- **The file cap is the sum of the examples.** The cap is 2400 characters for the file and the
  baseline already carried 1606, leaving about 790 characters for five descriptions. → Each
  description was kept to three short lines and the sum was re-measured after every edit; the final
  sum is 2290, inside the cap with 110 characters to spare.
- **A description can drift into restating the section's rule** (§6 `?` propagates and converts;
  §11 `Mutex::lock` returns a `Result` because of poisoning; §18 use `checked_*`). → I read the rule
  text of §§6, 7, 11, 12 and 18 and phrased each description as the item's contract, not the rule.
- **The per-example code-line cap is written down twice, with two numbers.** The board task's
  description says "twelve code lines per example"; the requirement set of record says 14 — G9-6
  reads "per-example **line** cap 12 → 14 (`test/craft-examples.test.mjs:65-70`)", and its
  Amendment 1 records that the earlier "12 lines" sentence was stale, that the gate had already
  moved, and that the Go lane found and reported the divergence. The file wins over the task, and
  the gate enforces 14; the task's "twelve" is a copy the requirement file has already corrected. →
  I fitted the file under both numbers: `rust#11#2`, the longest block, carries a two-line
  description and lands on 12 code lines, so no reading of any document finds the file over a cap.
  The divergence itself goes to the lead, not into this file.
- **The gate was being edited while I ran it.** The coordinator owns `test/craft-examples.test.mjs`
  and the file changed under me mid-run (mtime 22:31:22). One run at 22:31:16 reported
  `FAIL the example describes its api: rust#6#2` and `rust#12#2` against a version of the check
  that did not step over an item's attributes; the next run, against the version that does
  (`attachedBelow`, `test/craft-examples.test.mjs:353-360`), reported all six `ok`. → I did not
  touch the gate; I re-ran everything after it settled, and the numbers in §5 are from that run.
- **The corpus is shared.** Four other lanes were editing other language files in the same tree, so
  the suite can fail for reasons that are not mine. → I ran my file's own gate, reported the suite as
  it stands, and touched neither `test/craft-examples.test.mjs` nor `craft/craft-map.json`.

## 4. How you organised the work

1. Read the six targets in the brief's frozen list and worked out what the fifth check actually
   measures (the `///` line, and the first item line it must precede).
2. Took the baseline — gate, full suite and a per-example probe — before touching the file, so every
   later number has a before-value.
3. Wrote the five missing descriptions in the brief's Rust house form and left `rust#15#3` alone.
4. Wrapped `rust#11#2`'s statements in `fn bump()` and re-measured.
5. Re-ran the gate, the suite and the probe; then re-read the sections' rule text once and tightened
   two wordings that were still rule-shaped or inaccurate: `rust#6#2` "so the cause stays
   available" → "so the caller can inspect the cause" (the caller-facing claim), and `rust#11#2`
   "Adds one to a counter that other threads share" → "Increments a counter on another thread and
   waits for it to finish" (the counter is local to the call, so the earlier sentence overstated
   what is shared).
6. Re-ran everything, confirmed the change with `git diff` (23 insertions, 7 deletions, nothing
   else in the file touched), ran the map generator as a dry run, and wrote this report.

## 5. How you verified

```
node test/craft-examples.test.mjs
```
exit 1 — the suite's exit code reflects the Java lane's six examples, not mine:
```
ok    the example describes its api: rust#6#2
ok    the example describes its api: rust#7#1
ok    the example describes its api: rust#11#2
ok    the example describes its api: rust#12#2
ok    the example describes its api: rust#15#3
ok    the example describes its api: rust#18#3
FAIL  the example describes its api: java#6#1
FAIL  the example describes its api: java#7#1
FAIL  the example describes its api: java#11#6
FAIL  the example describes its api: java#12#1
FAIL  the example describes its api: java#15#2
FAIL  the example describes its api: java#18#3
SUITE CHECKS: 601
FAILURES: 6
```
This run is against the gate as it now stands — `test/craft-examples.test.mjs`, 389 lines, mtime
22:31:22 — the version that steps over an item's attributes (see §3). A run against the previous
version of that file reported `rust#6#2` and `rust#12#2` as failures; my file did not change
between the two runs.

No `FAIL` line names `rust.md` (A5 met). The file's other checks also pass: `ok the file carries at
most 6 examples: skills/swarm-engineering/languages/rust.md`, `ok the file's examples stay inside
the character cap: …`, `ok the file's examples sit in different sections: …`, `ok the file's examples
name different rules: …`, `ok the file carries no undeclared block: …`, `ok the file carries no
malformed example meta line: …`, and the byte-identical check `PASS the re-registered skill is the
edited file body, byte for byte`.

```
node test/run.mjs
```
exit 1 —
```
SUITE FAILED: craft-examples.test.mjs (exit 1)
1 of 15 SUITE(S) FAILED (1518 checks executed)
```
The only failing suite is `craft-examples.test.mjs`, whose six remaining failures are the Java
lane's examples. Every other suite passed.

```
node .agents/tools/regenerate-examples.mjs
```
(the dry run — no `--write`, so nothing is written) exit 0:
```
languages with declarations: 5 -> 5
  python: 6 example(s), rule ids python#6#1, python#7#3, python#11#5, python#12#2, python#15#3, python#18#2 (64 chars of rule ids)
  java: 6 example(s), rule ids java#6#1, java#7#1, java#11#6, java#12#1, java#15#2, java#18#3 (52 chars of rule ids)
  go: 6 example(s), rule ids go#6#2, go#7#1, go#11#7, go#12#4, go#15#3, go#18#1 (40 chars of rule ids)
  typescript: 6 example(s), rule ids typescript#6#2, typescript#7#1, typescript#11#3, typescript#12#2, typescript#15#1, typescript#18#3 (88 chars of rule ids)
  rust: 6 example(s), rule ids rust#6#2, rust#7#1, rust#11#2, rust#12#2, rust#15#3, rust#18#3 (52 chars of rule ids)
DRY RUN: nothing written. Pass --write to apply.
```
`git status --porcelain craft/craft-map.json` returns nothing: the mapping table's `examples` key
is unchanged (G9-5).

## 6. Before/after with numbers

| rule id | code lines before → after | characters before → after | described before → after |
| --- | --- | --- | --- |
| `rust#6#2` | 9 → 12 | 368 → 500 | no → yes |
| `rust#7#1` | 8 → 11 | 280 → 415 | no → yes |
| `rust#11#2` | 8 → 12 | 330 → 522 | no → yes |
| `rust#12#2` | 7 → 10 | 213 → 334 | no → yes |
| `rust#15#3` | 4 → 4 | 173 → 173 | yes → yes (unchanged) |
| `rust#18#3` | 3 → 6 | 242 → 346 | no → yes |

File totals: examples 6 → 6 · described **1 → 6** · example characters **1606 → 2290** (cap 2400,
110 to spare) · file bytes **14124 → 14808** (+684) · the diff is +23 / −7 lines.

Caps re-checked against the gate's own numbers: 6 examples (cap 6) ✓ · longest block 12 code lines
(cap 14, the measured value; also 12, the number the task's description still carries) ✓ · largest
block 522 characters (cap 1200) ✓ · file total 2290 characters (cap 2400) ✓.

Corpus growth: my file adds 684 bytes to a 69 481-byte corpus — about 1.0 %, inside the round's 20 %
cap. The corpus total after the other lanes land is the coordinator's count, not mine.

## 7. What you deliberately did not do, and what I could not verify

- **There is no Rust toolchain on this host, so no example was compiled or run.** Checked:
  `Get-Command rustc,cargo,rustup` → `rustc -> NOT FOUND`, `cargo -> NOT FOUND`,
  `rustup -> NOT FOUND`, and there is no `~/.cargo/bin`. The gate proves the shape and the presence
  of the description; it never proves the code runs. In particular the new `fn bump()` wrapper is
  valid Rust by reading, not by compilation — the original fragment was not compilable Rust at file
  scope, so there was nothing to run before either. (The requirement set's Amendment 2 corrects the
  corpus-wide "no toolchain" claim for Python and Java; for Rust the claim still holds.)
- The Java lane's six failures, and the suite's exit code 1, are not mine to fix (the brief says so
  explicitly). I report both results as they are.
- `craft/craft-map.json` was read and dry-run only, never written; `craft/inject.mjs` (round G2) and
  `test/craft-examples.test.mjs` (the coordinator's) were not touched.
- No git write command was run; the change is left in the working tree for the coordinator.
- The corpus-wide growth check and the injection path were not run by me: the first is the
  coordinator's count, the second belongs to round G2.
- I did not verify the descriptions against a second reader; the wording check I did was against the
  sections' rule text (§§6, 7, 11, 12, 18) and the brief's two reference shapes.

## 8. The statement about your own prompt

Yes — my own prompt carries a section headed "Code Health and Change Risk Policy", as section 7.0
of the global execution policy. Quoted from it:

> "### 7.0 Code Health and Change Risk Policy
> Code health informs implementation strategy, delegation, verification, and acceptance. It does not
> replace the task's functional requirements or justify unrelated refactoring."

> "#### 7.2 Assessment Scope
> Assess only the code relevant to the objective and its material dependencies. Do not perform
> repository-wide analysis by default."

> "#### 7.7 Acceptance Principle
> A change is acceptable when required behavior is verified, relevant architectural and
> maintainability risks are acceptable or explicitly reported, and any material regression is
> resolved or explicitly accepted by the appropriate decision-maker. Do not expand a task into
> general cleanup merely to improve a metric."

That is how the work stayed bounded: the assessment was local (one file, one gate), and the one
change that goes beyond adding prose — the `fn bump()` wrapper — is reported here rather than
absorbed.

## Conclusion

All six Rust examples now describe their API in Rust's house form and the repository's own gate
agrees: six `ok` lines, no `FAIL` line naming `rust.md`, the meta lines byte-identical, the
demonstrated behaviour unchanged, and every cap met — under the measured per-example line cap of 14
and under the stale "twelve" the task's description still carries. The one structural change is the
`fn bump()` wrapper in `rust#11#2`, which the check made unavoidable and which is reported above.

**Not covered:** the Rust code is not executed here (no toolchain on this host); the corpus-wide growth figure and the injection path belong to the coordinator and to round G2. (The Java lane's six failures have since landed: after the correction below the whole suite is green.)


## Correction (rust#6#2) — the second line overclaimed, and was corrected

**Found by:** an independent reader who did not write this file, in
`.agents/reports/g9-example-go-rust-claims.md`; the lead accepted the finding and ruled that the
fix belongs in the description, not in the snippet.

**Old text** (`skills/swarm-engineering/languages/rust.md:89`):

    /// It wraps the underlying read failure, so the caller can inspect the cause.

**New text** (`skills/swarm-engineering/languages/rust.md:88`):

    /// It keeps the read failure inside; the caller cannot inspect the cause.

**Why the old text was false.** `pub struct CfgError(io::Error);` keeps the `io::Error` in a
private field, and the snippet carries only `impl From<io::Error> for CfgError` — no
`impl std::error::Error for CfgError`, no `Display`, no `source()`, no accessor. So `Err::source()`
does not exist for this type: the cause cannot be obtained, matched or downcast, and `{:?}` prints
the inner error's `Debug` rendering, which is a debug print and not cause inspection. The old
sentence promised the affordance the section's own rule asks for (`rust.md:101-102`: a custom
error implements `std::error::Error` and names its cause) and the snippet does not deliver it.

**Why the snippet was not changed.** The other repair — adding
`impl std::error::Error for CfgError` so the cause really is inspectable — would change the
demonstrated API, which G9-5 forbids, and the lead ruled it out of bounds. The promise was
removed instead.

**Effect on the numbers.** The replacement line is 74 characters, four shorter than the 78 it
replaces: the file's example characters go 2290 → **2286** of the 2400 per-file cap, and the file
goes 14808 → 14804 bytes. The diff keeps its shape (+23 / −7); only one line's text changed.

**Verification after the correction:**

    node test/craft-examples.test.mjs

exit **0** —

    ok    the example describes its api: rust#6#2
    ok    the example describes its api: rust#7#1
    ok    the example describes its api: rust#11#2
    ok    the example describes its api: rust#12#2
    ok    the example describes its api: rust#15#3
    ok    the example describes its api: rust#18#3
    SUITE CHECKS: 601

No FAIL line at all: the Java lane's six examples have landed, so the whole example suite is
green.

    node test/run.mjs

exit **0** — `15 test suites, 1518 checks executed`, no failing suite.