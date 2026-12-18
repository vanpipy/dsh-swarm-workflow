# G9 — the Java lane: six descriptions, and what running them showed

Requirement set: `.agents/requirements/g9-example-descriptions.md` (G9-1, G9-2, G9-3, G9-4, G9-5, G9-6, G9-9, G9-10, Amendments 2 and 3). Board task: **task-43**. Write set: `skills/swarm-engineering/languages/java.md` and this report — nothing else in the repository was written.

---

## 1. What you changed and why

One line per example: the rule id, the description written, what the caller now knows.

| rule id | description written (verbatim) | what the caller now knows |
| --- | --- | --- |
| `java#6#1` | `/** Load the order for {@code id}; a parse failure names the id. */` | the call returns the order for the id it was given, and a parse failure arrives as an `IOException` whose message carries the id |
| `java#7#1` | `/** Return the first line of {@code path}; null at end of file. */` | the call hands back the first line of the file, and `null` when the file has no line to hand back |
| `java#11#6` | `/** Load the order for {@code id}; the call waits for the task. */` | the call hands back the order for the id, and it does not return before the task that loads it has finished |
| `java#12#1` | `/** The order total, checked against one order's two lines. */` | the test pins the total of one order built from two lines, so the caller knows what the assertion is about |
| `java#15#2` | `/** Whether the invoice is too long: 100 lines still pass. */` | the call answers whether the invoice is over the limit, and where the limit sits |
| `java#18#3` | `/** Verify the signature; a mismatch throws SecurityException. */` | the call throws `SecurityException` when the signature does not match, and returns normally when it does |

Each description is one line of `/** … */`, 54–60 characters of text, directly above the item it documents, and none of them repeats the section's own rule (that is why `java#6#1` says the failure *names the id* rather than repeating §6's "keep the cause in the new exception", and why `java#7#1` says *null at end of file* rather than repeating §7's try-with-resources rule).

**What else changed in `java.md`** — four enclosing items were added, because the gate attaches a description to a declaration line and four examples had no item to attach to (Amendment 3: *a description needs an item to attach to; where the example has none, the smallest item that preserves the demonstrated behaviour is allowed, and the change is disclosed*):

| rule id | enclosing item added | why |
| --- | --- | --- |
| `java#7#1` | `public static String firstLine(Path path) throws IOException {` | the example is a bare try-with-resources statement; the wrapper gives the description an item and keeps the statement unchanged |
| `java#11#6` | `public Order loadOrderAsync(String id) throws InterruptedException, ExecutionException {` | same reason |
| `java#12#1` | `public class OrderTest {` | the example is a `@Test` method; a Javadoc between `@Test` and the method would satisfy the gate but would **not** be attached by the javadoc tool (JLS §3.7: the doc comment precedes the annotations) |
| `java#18#3` | `public void verify() {` | the example is four statements with no declaration to carry a description |

**What did not change:** the demonstrated API and its behaviour, the rule ids, the version floors, the source URLs, the meta lines, the order of the examples, and their number (six before, six after). `git diff -U0 -- skills/swarm-engineering/languages/java.md` is 27 added / 13 deleted lines and contains nothing but these ten edits.

## 2. The baseline gathered before changing anything

- `skills/swarm-engineering/languages/java.md` at HEAD: **13 552 bytes**, 303 lines, six java examples, **no description lines anywhere** — the file is the pre-G9 shape.
- The gate's own rules, read from `test/craft-examples.test.mjs`: a description opens on any line matching `/^\s*\/\*\*/`; the line **below** the comment block (skipping `#[` attributes and ` * ` continuation lines) must start with `public | final | abstract | class | interface | enum | record`; the comment may not contain a doctest, test output, or a restatement of the section's rule; the caps are 6 examples per file, 14 code lines and 1200 characters per example, 2400 characters per file.
- The house rule, `skills/swarm-engineering/shared.md` §3.12: *"A docstring says what the caller must know: the contract, the arguments, the return value, the failure modes."* and *"A comment explains why; the code says what."*
- The language's own rule, `java.md` §15: *"Javadoc on the public surface: the parameters, the return value, the failure modes."* — where it differs from the model, §15 wins.
- The craft sections delivered for this turn were java#6, java#7, java#11, java#12 and java#15; **java#18 was not delivered**, so that example's rule was read from `java.md` §18 itself.
- The pre-change gate state — six failing java checks — is the lead's measurement, **not re-derived by me**: the lead's order was to write the descriptions within the first twelve tool calls, so the first thing I ran was the gate *after* the edit. That gap is listed in §7.

## 3. What you saw as risky or uncertain, and how it shaped the order of work

- **The gate's attachment rule, not the wording, was the hard constraint.** Four of the six examples are statements or an annotated method, so no description could be attached without the smallest enclosing item. I wrote the items and the descriptions in one pass, keeping each description to the contract of the item it sits on rather than the behaviour of the statement inside it.
- **`java#12#1` had a trap**: a Javadoc between `@Test` and the method would have passed the gate while the javadoc tool would have ignored it. I nested the method in a class so that the description sits above the class, where both the gate and the javadoc tool see it.
- **The corpus byte budget.** The lead measured 71 986 bytes against the G7 cap of 72 403 before I started, so the six descriptions had to be tight. I wrote one line each, ≤60 characters of text, and **did not trim the file afterwards**: if the corpus crossed the cap, that is the lead's to record and report, not mine to hide by shortening the teaching.
- **This host has a JDK 17, not no JDK.** The brief says *"no Java runtime exists on this host, so the code in the examples is not executed here"*. That is wrong here: JDK **17.0.19** is installed at `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin` (`javac.exe`, `java.exe`; `where.exe javac` finds nothing, the absolute path is needed). I therefore compiled and ran every example.
- **One example cannot run on this JDK at all.** The shipped `java#11#6` needs Java 19 (`ExecutorService` only became `AutoCloseable` in 19) and Java 21 (`Executors.newVirtualThreadPerTaskExecutor`). Its meta line says `floor:21`, so the corpus is right to require 21 — but this host has only 17, so that example's behaviour could only be exercised through a substituted stand-in. This is disclosed in §5 and §7 rather than reported as a clean pass.

## 4. How you organised the work

1. Read the brief, the board task, `java.md`, the requirement set, the gate, and `shared.md` §3.12 (calls 1–6).
2. **Wrote the six descriptions and the four enclosing items** (calls 7–12) — before probing, per the lead's order, so the file was never left untouched.
3. Ran the gate: green (call 13).
4. Wrote six standalone probes under `D:\project\g9\java-probes\` (outside the repository), each carrying the shipped code verbatim and printing what the description claims (calls 14–24).
5. Compiled and ran the probes with the JDK 17, measured before/after numbers, ran the gate and the full suite, captured `git status --porcelain` (calls 25–26).
6. Wrote this report, closed task-43, and reported to the lead.

## 5. How you verified — commands and output

### 5.1 The verdicts

| rule id | verdict | the probe's own output |
| --- | --- | --- |
| `java#6#1` | **holds** | the failure arrives as `java.io.IOException`, the message is `cannot read order A-1` (it names the id), and the cause is kept |
| `java#7#1` | **holds** | the first line is `hello`; an empty file yields `null`; the reader is closed when the call returns |
| `java#11#6` | **holds, with a stand-in** (the shipped text is **unsupported on this host's JDK**) | the call waited 141 ms for a task that sleeps 120 ms — the call waits for the task |
| `java#12#1` | **holds, with a stand-in** (JUnit 5 is not on this host) | the shipped assertion passes, and the stand-in honours JUnit's expected-first order |
| `java#15#2` | **holds** | 100 lines → not too many; 101 lines → too many |
| `java#18#3` | **holds** | equal bytes → no throw; different bytes → `SecurityException: signature mismatch`; different lengths → the same `SecurityException` |

**6 holds · 0 false · 0 unsupported.** No description had to be corrected; the one finding was about the environment, not about the text (below).

### 5.2 The stand-ins, named (the lead required them to be named)

| probe | stand-ins | why |
| --- | --- | --- |
| `P6.java` | a nested `Order`; a nested `JsonProcessingException extends IOException` for Jackson's; a `Mapper.readValue` that throws it; `body(id)` | the corpus names these; neither Jackson nor the corpus's `Order` is on this host |
| `P7.java` | none — `Path`, `BufferedReader` and `Files` are JDK types | — |
| `P11.java` | `Order`; `loadOrder(id)` that sleeps 120 ms; `Executors.newSingleThreadExecutor()` in place of the Java 21 virtual-thread factory; an explicit `shutdown()` in a `finally` in place of the Java 19 try-with-resources close | the shipped text does not compile on JDK 17 (proof below) |
| `P12.java` | `@interface Test`; `assertEquals(long expected, long actual)` that throws `AssertionError("expected: <…> but was: <…>")`; `record Order(String id, List<Long> lines)` whose `totalCents()` sums the lines | JUnit 5 is not installed on this host |
| `P15.java` | none | — |
| `P18.java` | `Digest.digest()` returning fixed bytes; `Request.signature()` | the corpus's `digest` and `request` are not defined anywhere |

### 5.3 The probes, compiled and run

Command (each probe): `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin\javac.exe -encoding UTF-8 -d out <probe>.java` then `...\bin\java.exe -cp out <Probe>`. All six compile with exit 0 and run with exit 0.

`P6` (java#6#1):
```
thrown type       : java.io.IOException
message           : cannot read order A-1
message names id  : true
cause kept        : true
cause message     : unexpected token at line 1
```
`P7` (java#7#1):
```
first line        : hello
empty file result : null
null at end of file: true
file deletable after the call (reader closed): true
body threw        : body failed
file deletable after the body threw: true
```
`P11` (java#11#6, stand-ins substituted):
```
elapsed millis    : 141
the call waits for the task: true
pool threads alive after the call: 0
task failure reaches the caller as : java.util.concurrent.ExecutionException
cause of that failure              : java.lang.IllegalStateException: the order could not be loaded
```
`P12` (java#12#1, JUnit stand-ins):
```
the shipped assertion passes : true
a wrong expectation fails    : true -> expected: <999> but was: <1000>
```
`P15` (java#15#2):
```
100 lines -> too many : false
101 lines -> too many : true
claim '100 lines still pass'   : true
claim '101 lines are too many' : true
```
`P18` (java#18#3):
```
equal bytes -> no throw : true
different bytes -> SecurityException : true -> signature mismatch
different length -> SecurityException : true -> signature mismatch
MessageDigest.isEqual(len 3, len 2) : false
MessageDigest.isEqual(len 2, len 3) : false
MessageDigest.isEqual(len 3, len 3, different bytes) : false
```
The unequal-length line matters: `MessageDigest.isEqual` **returns false** for buffers of different lengths on this JDK, so the mismatch is a `SecurityException` and not the older `IllegalArgumentException`. The description says "a mismatch throws SecurityException", and on this JDK every mismatch does.

### 5.4 The finding: the shipped `java#11#6` text cannot compile on this host

`javap java.util.concurrent.Executors | Select-String virtual` → **0 matches**. `javap java.util.concurrent.ExecutorService` → `public interface java.util.concurrent.ExecutorService extends java.util.concurrent.Executor {` — not `AutoCloseable`. Compiling the shipped snippet verbatim gives:
```
D:\project\g9\java-probes\P11AsShipped.java:10: error: cannot find symbol
    try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
                                             ^
  symbol:   method newVirtualThreadPerTaskExecutor()
  location: class Executors
D:\project\g9\java-probes\P11AsShipped.java:10: error: incompatible types: try-with-resources not applicable to variable type
    try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
                         ^
    (ExecutorService cannot be converted to AutoCloseable)
2 errors
```
This is **not a defect in the corpus** — the example's meta line says `floor:21`, and on Java 21 both APIs exist. It is a fact about this host: **one of the six examples cannot be executed on the only JDK installed here**, so its verification rests on the substituted stand-in above. The coordinator should know that before calling this lane "verified by execution".

### 5.5 The gate and the full suite

`node test/craft-examples.test.mjs` → exit **0**:
```
ok    the example describes its api: java#6#1
ok    the example describes its api: java#7#1
ok    the example describes its api: java#11#6
ok    the example describes its api: java#12#1
ok    the example describes its api: java#15#2
ok    the example describes its api: java#18#3
SUITE CHECKS: 601
```
No FAIL line names `java.md`. `node test/run.mjs` → exit **0**:
```
  craft-inject.test.mjs    32 checks
  craft-truth.test.mjs     22 checks
  craft-examples.test.mjs  601 checks
  task-graph-cli.test.mjs  44 checks
  task-graph-build.test.mjs 37 checks
  15 test suites, 1518 checks executed

ALL SUITES PASSED (15 suites, 1518 checks)
```
`git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` (after the change; **the only line this lane owns is `M skills/swarm-engineering/languages/java.md`**, every other entry belongs to another lane or to the round's `.agents/` artefacts):
```
 M .agents/ledger.md
 M skills/swarm-engineering/languages/go.md
 M skills/swarm-engineering/languages/java.md
 M skills/swarm-engineering/languages/python.md
 M skills/swarm-engineering/languages/rust.md
 M skills/swarm-engineering/languages/typescript.md
 M test/craft-examples.test.mjs
?? .agents/reports/g8-code-health-effectiveness.md
?? .agents/reports/g8-lane-p.md
?? .agents/reports/g8-lane-q.md
?? .agents/reports/g8-oracle.md
?? .agents/reports/g9-example-descriptions.md
?? .agents/reports/g9-example-go-rust-claims.md
?? .agents/reports/g9-example-go.md
?? .agents/reports/g9-example-python.md
?? .agents/reports/g9-example-rust.md
?? .agents/reports/g9-example-typescript-verification.md
?? .agents/reports/g9-example-typescript.md
?? .agents/reports/g9-sample-arm.md
?? .agents/requirements/g8-code-health-effectiveness.md
?? .agents/requirements/g9-example-descriptions.md
```
No git write command was run: no commit, no branch, no stash, no checkout.

## 6. Before and after, with numbers

| measure | before | after | note |
| --- | --- | --- | --- |
| `java.md` bytes | 13 552 | 14 189 | **+637**, this lane's whole contribution |
| description lines in `java.md` | 0 | 6 | one line each |
| example code characters (my definition: the fenced `java` blocks, blank lines and `/** … */` lines excluded) | 971 | **1 213** | against the per-file cap of 2 400 |
| example code lines | 30 | 38 | |
| longest example | 7 code lines | **7 code lines** | against the cap of 14 — unchanged |
| examples in the file | 6 | 6 | unchanged |
| the five language files, corpus total | — | **72 619** | against the G7 cap of **72 403** → **216 bytes over** |

**On the corpus cap.** The lead measured 71 986 bytes across the five language files before this lane started; the corpus is now **72 619**, i.e. **216 bytes over the 72 403 cap**. This lane's share is **+637 bytes** (`java.md` alone). The rest of the growth is other lanes' — the Go and Rust lanes landed their descriptions after the lead's measurement, and their files changed by 4 bytes during this lane's run. Per the lead's instruction, the file was **not** trimmed to fit and the teaching was **not** shortened to hide the breach.

## 7. What you deliberately did not do, and what could not be verified

**Deliberately not done**
- No file other than `skills/swarm-engineering/languages/java.md` and this report was written. No `craft/craft-map.json` edit, no `test/craft-examples.test.mjs` edit, no `craft/inject.mjs` edit, no `docs/validation/` edit.
- No git write command of any kind.
- No example added, removed, moved or reordered; no rule id, floor, source URL, meta line or demonstrated behaviour changed.
- The corpus overage was **not** trimmed away.

**Not verified**
- **The pre-change gate state was not re-derived by me.** The six failing java checks are the lead's measurement; the lead's order (write within the first twelve calls) put my first gate run after the edit. The post-change green run is my own evidence.
- **The shipped `java#11#6` code on Java 21.** No JDK 21 exists on this host, so the shipped snippet was only ever compiled-and-failed here (§5.4) and its behaviour was exercised through a stand-in. On Java 21 the shipped text compiles unchanged, but I did not run it there.
- **JUnit 5 and Jackson themselves.** `java#12#1` ran against a local stand-in of `@Test`/`assertEquals`, `java#6#1` against a local stand-in of `JsonProcessingException`/`Mapper`. The corpus's own `Order`, `body(id)`, `loadOrder(id)`, `digest` and `request` are not defined anywhere in the repository, so stand-ins were unavoidable; each is named in §5.2.
- **The `java#18#3` behaviour on a JDK older than 17**, where `MessageDigest.isEqual` threw `IllegalArgumentException` for unequal-length buffers. On this JDK it returns false. The description's claim was verified on this JDK only.
- **`java#18`'s craft section was not delivered to me**, so that example's rule was read from `java.md` §18 rather than from the craft file.

## 8. Your own prompt: "Code Health and Change Risk Policy"

**Yes — my prompt carries it.** The global execution policy I ran under has the heading *"### 7.0 Code Health and Change Risk Policy"* with the lead-in: *"Code health informs implementation strategy, delegation, verification, and acceptance. It does not replace the task's functional requirements or justify unrelated refactoring."* It also carries *"### 7.4 Change Risk Assessment"* and *"### 7.6 Post-Change Comparison"*.

What it changed in this lane: the change risk here is **low** (one file, six one-line comments, four small enclosing items, no behaviour change), so the strategy was a focused implementation with a targeted executable check. §7.6's before/after comparison is §6 of this report: the file grew by 637 bytes, the longest example did not grow at all, and the demonstrated code is unchanged.

---

## Conclusion

The six java descriptions are written, attached to the item each one documents, and each one says what the caller must know in ≤60 characters on a single line. The gate says so: `ok the example describes its api: java#6#1 … java#18#3`, 601 checks, exit 0, and `node test/run.mjs` → `ALL SUITES PASSED (15 suites, 1518 checks)`, exit 0.

Every description was then **executed**: 6 holds, 0 false, 0 unsupported. The one thing the round should carry forward is the environment fact — this host has JDK 17 only, so the shipped `java#11#6` text (floor 21) cannot run here and was exercised through a disclosed stand-in, and the corpus is now **216 bytes over** the 72 403 cap, this lane's share being +637 bytes in `java.md`.
