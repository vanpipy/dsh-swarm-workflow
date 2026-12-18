# The Java craft gap — what a competent Java engineer would expect and the file does not carry

Lane: read-only auditor. Scope: `skills/swarm-engineering/languages/java.md` (222 lines) against
`skills/swarm-engineering/shared.md` §3 and §4 only.
Question answered: which best-practice topics for a Java engineer are **absent, weak or wrong** in
`java.md`, and where would each one live inside that file's existing section shape?

---

## Section map

One line per section. "Bullets" counts the `*` bullets in that section (continuation lines count once).
"Floors" names the version floors the section itself states.

| § | Title in the file | Topic it covers | Bullets | Version floors stated in the section |
|---|---|---|---|---|
| 0 | `0. How to use this file` | how a brief points at a piece; who owns the process vs the idioms | 0 (prose) | — |
| 1 | `The surface: layout, packaging, the version floor` | source layout, maven/gradle, the declared Java floor, packaging | 6 | **yes** — `:25` "Java 17 (records, `sealed`) or Java 21 (`switch` patterns, virtual threads)"; `:26` `maven.compiler.release` / Gradle `toolchain` |
| 2 | `Typing` | raw types, `var`, `Optional`, reference vs value equality, boxing | 6 | — |
| 3 | `Data modelling` | records, sealed hierarchies, enums, immutable value objects | 7 | **yes** — `:43` `record` (Java 16); `:46` `sealed interface` (Java 17); `:46-47` Java 21 pattern `switch` |
| 4 | `Collections and the standard library` | list/map factories, view vs copy, map iteration order | 5 | — |
| 5 | `Iteration and laziness` | stream laziness, single use, boxing streams, infinite streams, parallel order | 7 | **yes** — `:66` `stream.toList()` (Java 16) |
| 6 | `Errors` | checked exceptions, cause chains, `finally`, interruption, `assert` | 5 | — |
| 7 | `Resources` | try-with-resources, close order, idempotent `close()` | 5 | — |
| 8 | `Files and paths` | `Path`/`Files`, charset, atomic write, path containment | 6 | **yes** — `:95` `Path.of` (Java 11) |
| 9 | `The shell and the outside world` | `ProcessBuilder`, exit codes, stream draining, `System.exit` | 6 | **yes** — `:108` `Process` is `AutoCloseable` (Java 9+) |
| 10 | `Time and clocks` | `Instant`/`Clock`, zones, `Period` vs `Duration`, monotonic time | 6 | — |
| 11 | `Concurrency` | locks, `volatile`, pools, `CompletableFuture`, virtual threads | 6 | **yes** — `:131` `ExecutorService` AutoCloseable "since Java 19+"; `:134` Java 21 virtual threads, "Java 17 has none" |
| 12 | `Testing` | JUnit 5 assertions, `@TempDir`, parameterised tests, fakes at the edge | 6 | — |
| 13 | `The command line` | CLI parser, `main`, exit codes, stdout vs stderr, typed args | 5 | — |
| 14 | `Performance` | JFR/JMH, string building, boxing, complexity | 6 | — |
| 15 | `Style, naming and documentation comments` | naming, Javadoc, doclint, comments | 5 | — |
| 16 | `Dependencies and environments` | build file as a program, wrappers, resolution, test scope | 6 | — |
| 17 | `Logging and diagnostics` | one facade, logger per class, throwable, parameterised messages | 6 | — |
| 18 | `Security` | secrets, randomness, constant time, deserialisation, XXE, SQL, paths, logging | 8 | — |
| 19 | `The common traps` | the shipped-bug checklist | 10 | — |

Totals: 1 usage section + 19 numbered sections, **117 bullets**. Version floors appear in §1, §3, §5,
§8, §9, §11 only — ten sections state no floor at all, so a lane reading §6, §7, §10, §12–§19 has no
way to know which API it may use.

**Shape constraint (verified once in `test/method.test.mjs`):** the section **titles and count are a
pinned contract** — `test/method.test.mjs:115-142` holds java.md's title array and
`test/method.test.mjs:343-346` checks `found.length === craft.sections.length && found.every((title,
index) => title === craft.sections[index])`. A new `§20` breaks that check unless the suite's array is
edited too; **adding bullets inside an existing section is safe**. Every gap below is therefore
placed inside an existing section. One extra constraint for any future edit:
`test/method.test.mjs:550-556` fails a craft file that names a backticked `*.md` file the bundle does
not ship, and `:549-569` fails host names, absolute drive paths and Jcode surface tokens.

---

## Gap table

Absence evidence = the search term and the hit count over `java.md`
(`Select-String`, case-insensitive; "0 lines" means the string never occurs in the file).
**Recommended first batch = G-01, G-02, G-03, G-04, G-05.**

| # | Topic | Bug class it prevents | Absence evidence (term → hits) | Priority and why | Kind | Target § | Bullets |
|---|---|---|---|---|---|---|---|
| **G-01** | **Money / exact arithmetic: `BigDecimal` (or integer minor units), never `double`** | a total that is off by a cent because binary floating point cannot hold 0.10; comparisons and sums that disagree with the invoice | `BigDecimal` 0, `BigInteger` 0, `double` 0, `float` 0, `money` 0, `currency` 0, `rounding` 0, `precision` 0 — the file never names a numeric primitive beyond the boxing remark at `:39` | **high** — silent wrong money, found in reconciliation long after the code shipped; the mistake is cheap to make and expensive to find | idiom + trap that has shipped | §3 (+1 trap line in §19) | 2–3 |
| **G-02** | **Locale-sensitive formatting and parsing: `Locale.ROOT`** | `String.format`/parsing under a non-English default locale emits "1.000,00" or a broken date; `toUpperCase` under a Turkish locale loses the dot | `Locale` 0, `Locale.ROOT` 0, `String.format` 0, `format` 1 line (`:220`, `SimpleDateFormat` only) | **high** — fires on any machine whose locale is not the developer's; CI usually hides it until a user reports it | idiom | §4 | 2 |
| **G-03** | **Fail-fast iteration: `ConcurrentModificationException`, `Iterator.remove`** | mutating a collection while iterating skips elements, corrupts the traversal, or throws at runtime | `ConcurrentModificationException` 0, `Iterator` 0, `remove(` 0 (`remove` 1 hit, `:186`, prose only) | **high** — one of the most common Java runtime exceptions; the fix (copy first) is not obvious to a lane | trap that has shipped | §5 (+1 line in §19) | 2 |
| **G-04** | **Executor lifecycle: shutdown/close, and a bounded queue** | a pool that is never shut down keeps non-daemon threads alive so the JVM never exits; `Executors.newFixedThreadPool`'s unbounded queue turns a slow consumer into an OOM | `ExecutorService` 1 (`:131`), `shutdown` 0, `BlockingQueue` 0, `Executor` 1 (`:131`) | **high** — leaks are invisible in tests and fatal in production; the file already recommends `ExecutorService` without saying how to end it | trap that has shipped | §11 | 3 |
| **G-05** | **`CompletableFuture` failure semantics: `CompletionException` vs `ExecutionException`** | catching `ExecutionException` around `join()` never matches, so the real cause is lost and a failure is reported as a generic error | `CompletableFuture` 2 (`:132`,`:133`), `CompletionException` 0, `ExecutionException` 0 | **high** — silently swallows the cause; the file's "nobody joins fails silently" bullet is half the rule | trap that has shipped | §11 (+1 in §6) | 2 |
| G-07 | `List.remove(int)` vs `remove(Object)` overload | `list.remove(1)` on a `List<Integer>` removes the element `1`, not the element at index 1 — a silent data bug | `remove(` 0; `remove` 1 hit (`:186`, "you cannot remove") | high — classic, and the compiler does not warn | trap that has shipped | §19 (+1 in §4) | 1 |
| G-08 | Array equality: `Arrays.equals`, `Arrays.hashCode` | `int[] == int[]` compares references; `array.equals(...)` is identity, so "equal" arrays behave unequal | `Arrays.equals` 0; `equals` 4 hits (`:38`, `:138`, `:213`, `:214`) — none about arrays | high — silent, and it survives review because the code reads correctly | trap that has shipped | §2 (+1 in §19) | 1 |
| G-09 | A record's generated `equals`/`hashCode` compare components with `Objects.equals` | a record with a `List` component compares by reference: two equal-valued records are unequal, and mutating the list moves the record's hash bucket | `record` 5 hits (`:24`,`:43`,`:44`,`:45`,`:155`) — accessor, shallow immutability, no equals/hashCode; `hashCode` 1 hit (`:214`) | high — breaks `HashMap`/`HashSet` and equality tests, and the file promotes records as *the* value object | trap that has shipped | §3 | 2 |
| G-10 | `int` overflow; `Math.addExact` / `multiplyExact` | silent wraparound in counts, sizes or money arithmetic | `overflow` 0, `addExact` 0; `int`/`long` appear only in the boxing bullet `:39` | medium-high — silent, and it only shows up near the limits | trap that has shipped | §19 (+1 in §14) | 1–2 |
| G-11 | `ThreadLocal` on a pooled thread keeps the value (and the classloader) alive | a `ThreadLocal` set on a pool thread leaks into the next task on that thread, and pins a classloader across a redeploy | `ThreadLocal` 0 | medium-high — a data leak between unrelated requests | trap that has shipped | §11 | 2 |
| G-12 | `Condition`, `CountDownLatch`, `Semaphore`, `AtomicInteger`, `LongAdder` | hand-rolled `sleep` loops instead of a latch; `synchronized`+`volatile` where an atomic counter is the tool; a contended counter under a lock | `CountDownLatch` 0, `Semaphore` 0, `AtomicInteger` 0, `LongAdder` 0, `Condition` 0; `Atomic` 3 hits (`:98`,`:99` ATOMIC_MOVE, `:130` "not atomicity") | medium — the idioms every Java reviewer expects; without them lanes write spin loops | idiom | §11 | 3–4 |
| G-13 | `BlockingQueue` and backpressure | an unbounded queue converts a slow consumer into heap exhaustion instead of a bounded wait | `BlockingQueue` 0 | medium — the classic "it worked until traffic" failure | idiom | §11 | 1–2 |
| G-14 | Parallel-stream hazards: `ForkJoinPool.commonPool` starvation and lost `ThreadLocal` context | `parallelStream` over blocking I/O starves the common pool; an MDC/security `ThreadLocal` is absent on the worker threads | `parallelStream` 0, `ForkJoin` 0, `commonPool` 0, `carrier` 0; `parallel` 2 hits (`:69`,`:70`) — order only | medium-high — the file mentions parallel streams twice and never says when not to use them | trap that has shipped | §5 (+1 in §11) | 2–3 |
| G-15 | `Collectors.toMap` duplicate key; `groupingBy` null classifier | a duplicate key throws `IllegalStateException` mid-stream; a null classifier throws NPE | `Collectors` 0, `toMap` 0, `groupingBy` 0; `collect` 3 hits (`:51`,`:54`,`:216` — the word "collection") | medium — both throw at runtime, far from the collecting code | trap that has shipped | §5 | 2 |
| G-16 | `instanceof` pattern matching (Java 16); `case null` in a Java 21 `switch` | a cast that is forgotten after an `instanceof` check; a `switch` over a sealed hierarchy that throws on a null | `instanceof` 0; `switch` 2 hits (`:25` "switch patterns", `:47` "pattern switch") — the floor is named, the idiom is not | medium — the file already tells the reader the floor exists, then never shows the code | version floor + idiom | §2 + §3 | 2 |
| G-17 | Generic wildcards (PECS) and invariance: `List<String>` is not a `List<Object>` | a signature that forces callers to copy defensively; an unchecked cast that throws `ClassCastException` far from the cause | `wildcard` 0, `PECS` 0, `unchecked` 0, `ClassCastException` 0 | medium — generic API design is exactly what a lane writes when it adds a public surface | idiom | §2 | 2–3 |
| G-18 | `Objects.requireNonNull`; `Optional.orElse` evaluates eagerly; `Optional.isEmpty()` | `orElse(expensive())` pays the cost even when the Optional is present; a null argument surfaces as a bare NPE at the wrong line | `requireNonNull` 0, `Objects` 0, `isEmpty` 0; `orElse` 1 line / 3 occurrences (`:36`, one bullet) | medium — `orElse` eagerness is the classic Optional bug, and the file lists all three accessors without saying which is lazy | idiom | §2 | 2 |
| G-19 | `Files.lines` / `Files.list` / `Files.walk` must be closed | an unclosed directory stream leaks a file handle until the GC runs | `Files.lines` 0; §8 covers writes (`:96-99`) and reads (`:96-97`) but never a stream handle | medium — exhausts handles under load, never in a test | trap that has shipped | §8 | 1–2 |
| G-20 | Regex: `String.split` is a regex and drops trailing empty fields; `String.matches` recompiles; `Matcher` is not thread-safe | a trailing empty column silently disappears; a shared `Matcher` corrupts results under concurrency | `split` 0, `matches` 1 line (`:16`, the word "matches" in §0), `Matcher` 0, `regex` 0; `Pattern` 2 hits (`:25`,`:46` — both "switch patterns", not the regex API) | medium — data-shaped bugs (a missing trailing column) that survive review | trap that has shipped | §4 | 2–3 |
| G-21 | `Comparator` vs `Comparable`, and consistency with `equals` (`TreeMap`/`TreeSet`) | a sorted set that uses `compareTo` while the rest of the code uses `equals` behaves differently from the `HashSet` of the same elements | `Comparator` 0, `Comparable` 0, `compareTo` 0, `TreeMap` 0, `TreeSet` 0 | medium — the classic "it is in one set and not the other" bug | idiom | §4 | 2 |
| G-22 | `EnumMap` / `EnumSet` / `ArrayDeque` over `HashMap` / `Stack` / `LinkedList` | `Stack` is legacy and synchronised; `LinkedList` used as a queue costs a node per element | `EnumMap` 0, `EnumSet` 0, `ArrayDeque` 0, `Deque` 0; `Queue` 1 hit (`:128` "fair queue"), `Stack` 1 hit (`:196` "printStackTrace") | medium — the file makes the `LinkedList` point (`:58`) but stops before the actual replacement | idiom | §4 | 2–3 |
| G-23 | `serialVersionUID` / `Serializable` compatibility | a serialized object fails to deserialize after an incompatible field change | `serialVersionUID` 0, `serial` 0, `Serializable` 0 | medium — rare, expensive, and invisible until a stored blob is read | trap that has shipped | §3 | 1–2 |
| G-24 | JPMS: `module-info.java`, `--add-opens`, illegal reflective access | a library that works on the classpath throws `InaccessibleObjectException` on the module path | `module-info` 0, `module` 0 | medium — a lane adding a dependency or a reflective library hits it with no guidance | idiom + version floor | §1 + §16 | 2 |
| G-26 | Static analysis and a formatter of record: Error Prone / NullAway / SpotBugs, Spotless | nullness, `equals`/`hashCode` and API misuse that a reviewer does not catch | `ErrorProne` 0, `Spotless` 0 | medium — the file's own §16 says "the build file is a program", yet nothing in the build is allowed to fail | idiom | §16 | 2–3 |
| G-27 | Gradle dependency locking / reproducible resolution; the Maven wrapper (`mvnw`) | the same commit resolves different transitive versions tomorrow, or on a machine without Maven | `dependency lock` 0, `mvnw` 0; `gradlew` 5 hits, `mvn ` 1 hit (`:144`) | medium — the file requires the Gradle wrapper and says nothing about the Maven one | version floor / idiom | §16 (+1 in §1) | 2 |
| G-28 | JUnit 5: `assertAll`, `assertTimeout`, `@Nested`, mocking, Testcontainers | a test that hangs forever instead of failing; a suite that needs a live database and is therefore skipped | `assertAll` 0, `assertTimeout` 0, `Mockito` 0, `Testcontainers` 0 | medium — the file names JUnit 5 but not the two features that catch hangs and grouped failures | idiom | §12 | 3 |
| G-29 | Logging: `MDC` correlation id; `logger.isDebugEnabled()` guard; the logger as a `static final` field | a log line that cannot be correlated across a request; a debug string built on every call even when debug is off | `MDC` 0, `isDebugEnabled` 0; `logger` 4 hits (`:191`,`:193`,`:194`,`:195`) | medium — the file already teaches parameterised messages, so the guard is the missing half | idiom | §17 | 2–3 |
| G-30 | Security: TLS/hostname verification, `ObjectInputFilter`, Zip Slip, `char[]` for secrets | a deserialisation gadget path; a zip entry that escapes the target directory; a MITM against a URL that does not verify the host | `ObjectInputFilter` 0, `TLS` 0, `hostname` 0, `ZIP`/`zip` 0; `readObject` 1 (`:203`), `XXE` 1 (`:204`) | medium-high — the file covers XXE and `readObject` but not the newer defences or the zip path | trap that has shipped | §18 | 3–4 |
| G-31 | `DateTimeFormatter` (immutable, thread-safe) and `ResourceBundle` for i18n | a shared formatter produces wrong timestamps; a user-facing string hard-coded in one locale | `DateTimeFormatter` 0, `ResourceBundle` 0; `SimpleDateFormat` 1 (`:220`, a trap line) | medium — the trap is listed without the safe replacement | idiom | §10 (+1 in §4) | 2 |

Dropped from the table after measuring: `ServiceLoader` SPI (0 hits, low value for a lane),
`finalize`/`Cleaner` (0 hits, deprecated API, low), `intern` (0 hits, low).

### The five highest-value gaps — recommended first batch

1. **G-01 money/`BigDecimal`** — the file never names a numeric primitive; a lane writing a price gets `double` by default.
2. **G-02 `Locale.ROOT`** — `Locale` 0 hits; every formatted number or parsed date is locale-dependent.
3. **G-03 `ConcurrentModificationException`** — `Iterator` and `ConcurrentModificationException` 0 hits; the most common Java runtime failure.
4. **G-04 executor lifecycle** — `ExecutorService` is recommended at `:131` and `shutdown` appears 0 times.
5. **G-05 `CompletionException` vs `ExecutionException`** — `CompletableFuture` is recommended at `:132-133` with the wrong half of the rule.

---

## Weak or wrong rules

Rules that are inaccurate, incomplete, or that would lead a lane to write bad code. Each cites the
line in `java.md` and gives the corrected form.

1. **`java.md:39`** — "Primitives (`int`, `long`) over boxed `Integer` — the box adds a null." Presents
   boxing as only a null risk. Boxing also allocates, and a blanket "prefer primitives" cannot apply
   where generics force the boxed type (`List<Integer>`, `Map<K,Integer>`, `Optional<Integer>`) — and
   the file's own trap at `:215` only exists because boxed `Integer` exists.
   **Corrected:** "Prefer primitives for locals and arithmetic; use the boxed type only where the API or
   generics demand it (`List<Integer>`, `Optional<Integer>`). Boxing allocates and adds a null;
   unboxing a null `Integer` throws NPE."
2. **`java.md:35-36`** — the `Optional` bullet names `orElse`, `orElseGet`, `orElseThrow` but never says
   that `orElse` **evaluates its argument eagerly**, even when the Optional is present.
   **Corrected:** add "`orElse` always evaluates its argument; `orElseGet` evaluates only when absent."
3. **`java.md:37`** — "No nullness in the type system, unlike TypeScript's `strictNullChecks`." Flat and
   now stale: Java has nullness *tooling* (JSpecify `@NullMarked`, NullAway, Error Prone) even though the
   type system has no nullness; `Optional` is not a nullness annotation. It is also a cross-language aside
   in a file whose subject is Java.
   **Corrected:** "The type system carries no nullness; carry it in annotations and checks
   (`@NullMarked` + a nullness checker) or make the null impossible (records, defensive copies,
   `Objects.requireNonNull`)."
4. **`java.md:25` vs `java.md:43`** — the version floors disagree with each other: `:25` puts `records`
   under "Java 17", `:43` says "`record` (Java 16)". A lane reading §1 believes records need 17.
   **Corrected:** state the floors once (records 16, sealed 17, switch patterns 21, virtual threads 21)
   and keep §1 and §3 in agreement.
5. **`java.md:106`** — "A non-zero exit is not an exception — read `process.exitValue()`." Wrong as written:
   `exitValue()` throws `IllegalThreadStateException` when the process has not exited.
   **Corrected:** "…call `waitFor()` (or `waitFor(timeout, unit)`) first, then `exitValue()`;
   `exitValue()` on a running process throws `IllegalThreadStateException`."
6. **`java.md:108`** — "`Process` implements `AutoCloseable` (Java 9+); try-with-resources closes the
   streams." Incomplete in a way that matters: `Process.close()` closes the streams but **does not
   terminate the child**, so try-with-resources leaves the process running.
   **Corrected:** add "`close()` closes the streams, it does not stop the process — call
   `destroy()`/`destroyForcibly()` (and `ProcessHandle.descendants()` for the tree) yourself."
7. **`java.md:109-110` with `:111`** — "Drain the output stream while the process runs, or the pipe buffer
   fills and it blocks." Incomplete: stdout and stderr must be drained **at the same time**; draining them
   one after the other still deadlocks. `:111` offers `redirectErrorStream(true)` but never connects it.
   **Corrected:** "Read stdout and stderr concurrently — one reader each, or `redirectErrorStream(true)` —
   otherwise the pipe buffer fills and the child blocks."
8. **`java.md:163`** — "`+=` on a `String` in a loop allocates on every pass — use `StringBuilder` or
   `String.join`." Outdated: modern javac compiles a *local* `s += x` loop into a `StringBuilder`, so the
   per-pass `String` allocation is not what happens. The real trap is a **field** or non-local
   `s = s + x`, and the real cost is the builder's growth copies plus the final `toString`.
   **Corrected:** "A local `s += x` in a loop compiles to a `StringBuilder`; the cost is the builder's
   growth and the final copy. A field or a non-local `s = s + x` does allocate per pass — use
   `StringBuilder` there."
9. **`java.md:96-97`** — the atomic-write recipe ends at `Files.move(tmp, target, ATOMIC_MOVE,
   REPLACE_EXISTING)`. `ATOMIC_MOVE` is not supported by every provider and `Files.move` then throws
   `AtomicMoveNotSupportedException`; nothing says to catch it and fall back.
   **Corrected:** add "catch `AtomicMoveNotSupportedException` and fall back to a plain replace, or move
   the target onto a filesystem that supports the atomic move."
10. **`java.md:101`** (duplicated at `:206`) — "A path from outside: `toRealPath()`, then check
    `startsWith(root)`." Incomplete: `toRealPath()` throws when the path does not exist, and the **root**
    must be resolved too or `startsWith` compares a resolved child against an unresolved root and fails.
    Nothing says to resolve before opening, so a symlink swap between the check and the open passes it.
    **Corrected:** "Resolve the root once (`root.toRealPath()`), resolve the candidate, then compare — and
    never open the file before the check has passed."
11. **`java.md:133`** — "A `CompletableFuture` nobody joins fails silently — always join it." Inaccurate: the
    future does not fail silently to a joiner — the exception is recorded but **re-thrown wrapped**:
    `join()` throws `CompletionException` (unchecked, cause inside), `get()` throws `ExecutionException`
    (checked). A lane that catches `ExecutionException` around a `join()` never matches the real cause.
    **Corrected:** say which one throws what, and when to use each.
12. **`java.md:141`** — "`assertThrows` for the failure path, asserting the type and the message." Weak: it
    makes every test pin a message it did not intend as contract — the opposite of the shared rule
    ("assert on behaviour, not on wording unless the wording *is* the contract", `shared.md:204-205`).
    **Corrected:** "assert the type; assert the message only where the message is the contract, and say so
    in the test."
13. **`java.md:174`** — "`@param`, `@return`, `@throws` on the public surface; doclint must pass." Not
    checkable as written: doclint runs in the `javadoc` tool, not in `mvn test` or `gradle build`, so
    "must pass" names no command. The file's own §0 contract says a rule that cannot be checked is
    advice.
    **Corrected:** name the command (the `javadoc` task, `-Xdoclint:all`) or restate the bullet as advice.
14. **`java.md:204`** — "XML: disable DTDs and external entities, or you have an XXE hole." Also advice, not
    a rule: it names no API, so a lane cannot act on it.
    **Corrected:** name the knobs — `DocumentBuilderFactory.setFeature(".../disallow-doctype-decl", true)`,
    `XMLConstants.FEATURE_SECURE_PROCESSING`, `XMLConstants.ACCESS_EXTERNAL_DTD` /
    `ACCESS_EXTERNAL_SCHEMA` — or drop the claim.
15. **`java.md:205`** — "SQL: `PreparedStatement` with placeholders, never a concatenated string."
    Incomplete: a placeholder cannot hold an identifier (table, column, `ORDER BY`), which is exactly
    where the concatenation creeps back in.
    **Corrected:** add "a placeholder cannot carry an identifier — allow-list the names instead."
16. **`java.md:53`** — "`Arrays.asList` is fixed-size: `add` throws `UnsupportedOperationException`."
    Incomplete: `set()` **writes through** to the backing array, `remove` also throws, and the list is a
    **view** — a later change to the array shows up inside the list.
    **Corrected:** name the view semantics and `set`; `List.of`/`List.copyOf` are the immutable choice.
17. **`java.md:56-57`** — the contrast drawn is copy-vs-view only; `List.copyOf` **also rejects null**
    (NPE), and `Set.of`/`Map.of` throw `IllegalArgumentException` on a duplicate key.
    **Corrected:** "every `of`/`copyOf` factory rejects null elements; the `of` factories also reject
    duplicate keys."
18. **`java.md:33`** — "A raw `List` erases the type argument; the compiler warns." Understated: rawtypes and
    unchecked warnings are **off by default**, and the raw type disables generic checking for the whole
    call chain, so the failure surfaces as a `ClassCastException` far from the cause.
    **Corrected:** "…warns only with `-Xlint:rawtypes`/`-Xlint:unchecked`; the failure otherwise surfaces as
    a `ClassCastException` far from the cause."
19. **`java.md:129`** — "Lock a private final object, never `this` — it locks the whole instance." Silent on
    the other half: the lock object must be **final** (a reassigned field locks a different object over
    time), and `synchronized` on an interned `String` is shared by the whole JVM.
    **Corrected:** add "the lock must be `private final`; never synchronise on an interned `String`."
20. **`java.md:23` vs `:182-183`** — the file requires the Gradle wrapper ("never a system `gradle`") but
    never mentions the Maven wrapper (`mvnw`/`mvnw.cmd`) while it demands a pinned, reproducible build.
    **Corrected:** require the Maven wrapper in the same breath.
21. **`java.md:80`** — "`assert` is off unless the JVM runs with `-ea`." Incomplete: an `assert` must have
    **no side effect**, because without `-ea` it does not run at all — so `assert list.remove(x)` silently
    changes behaviour between environments.
    **Corrected:** add "and an `assert` must have no side effect: it does not run at all without `-ea`."
22. **`java.md:86`** — "The resource list closes in reverse order; a close failure is suppressed." Incomplete:
    the suppressed exception is attached to the primary one and is only visible through
    `getSuppressed()`; a reader who never looks loses the close failure entirely.
    **Corrected:** "…attached to the primary exception as a suppressed one — read `getSuppressed()`."

---

## Overlap with the shared craft

### 1. java.md bullets that only restate `shared.md` §3, with no Java-specific value

| java.md | shared.md | note |
|---|---|---|
| `:165` "The big win is complexity — an `O(n²)` loop beats constant-factor tuning." | `:191` "Complexity first. An `O(n²)` loop beats any constant-factor tuning." | near-verbatim; nothing Java-specific added |
| `:175` "A comment explains why; the code says what. Delete commented-out code." | `:237` + `:240` | near-verbatim; nothing Java-specific added |
| `:207` "Do not log secrets, tokens or whole payloads." | `:219` "Do not log secrets, tokens or whole payloads." | **verbatim duplicate** |
| `:186` "A dependency you cannot explain is a dependency you cannot remove." | `:145` "Name what a dependency replaces. If you cannot, it is not earning its place." | restated, no Java-specific addition |
| `:152-153` "Exit 0 on success, a documented non-zero on failure…" | `:134-135` "Exit codes are a contract: zero for success, non-zero for failure, and a documented meaning for each code" | the only Java-specific part (`System.exit(code)` only in `main`) is already stated at `:112` |

**Partial overlaps — a Java-specific mechanism is added, so these are allowed, but the shared part is
redundant weight:** `:94-95` (path type → `Path`/`Files`), `:112` (library must not exit the process),
`:121` (store UTC, convert at the edge → `LocalDateTime`), `:159` (measure before you change → JFR/JMH),
`:179-180` (pin what you ship → `pom.xml`/`build.gradle`), `:196` (a library logs, a program prints →
`System.out.println`/`printStackTrace`), `:200` (secrets from the environment → but the shared rule
adds "never as a default value that hides a missing configuration", which the Java bullet drops).

### 2. `shared.md` §4 "the same piece in another stack" — the Java paragraph duplicating java.md's own sections

`shared.md:272-275` ("**Java and Kotlin.**") repeats java.md's own content:

| shared.md §4 | duplicates java.md |
|---|---|
| `:273` "try-with-resources for every resource" | §7, `java.md:84-85` |
| `:273` "No mutable static state" | §19 trap, `java.md:221` |
| `:274` "`equals` and `hashCode` travel together" | §19 trap, `java.md:214` |
| `:274` "Immutable value objects" | §3, `java.md:44` and `java.md:49` |
| `:274-275` "JUnit 5, with assertions readable enough to name a failure" | §12, `java.md:138` |

**A conflict, not a duplication:** `shared.md:272` says "Nullability is the design tool: put it in the
type", while `java.md:37` says "No nullness in the type system" and `java.md:35-36` steers a Java lane to
`Optional` instead. A lane that reads the shared file and the Java file gets opposite instructions about
nullability. This should be reconciled in one direction (the Java file's own claim is the accurate one
about the *type system*; the shared paragraph needs rewording to "nullness is a design tool — put it in
annotations or make it impossible").

---

## Not covered

- **The other four language files** (`python.md`, `go.md`, `typescript.md`, `rust.md`) — out of scope by
  the brief, so this report cannot say whether a gap is Java-specific or a gap of the whole directory.
- **The README craft index** — not read; I cannot say whether the README already names a topic that
  `java.md` lacks.
- **The exact pinned title array** for java.md in `test/method.test.mjs:115-142` — I verified only that the
  check at `:343-346` exists and what it compares; I did not read the nineteen titles themselves.
- `skills/swarm-engineering/swarm-engineering.md` (the skill core) and the role files
  (`developer.md`, `tester.md`, `reviewer.md`) — out of scope.
- `shared.md` §1, §2 and §5 — only §3 and §4 were in scope.
- Everything under `.agents/` — out of scope by the brief.
- **No code was executed.** No JVM, no build, no test run: every claim is read from the file text plus
  general Java knowledge. The "bug class" statements are not backed by a cited bug report, and no
  external source was consulted.
- The **traps list** was not checked against real incident data — the brief's "each line is a bug that has
  shipped" claim is the file's own, not something I could verify.
- Whether a recommended bullet would trip the craft neutrality checks
  (`test/method.test.mjs:549-569`) was reasoned about from the check names, not by running the suite.

---

## Method (tool calls used)

**11 tool calls** in the investigation phase (budget 22): 1 skill load, 1 full read of `java.md`,
2 greps of `shared.md` (section headings + bullet map), 1 read of `shared.md:92-291` (§3 and §4),
4 PowerShell `Select-String` sweeps over `java.md` for the absence anchors (the last sweep re-measured
every term with regex mode so the hit counts are real), 1 read-only grep of `test/method.test.mjs` for the
pinned shape. Plus 1 write of this report and 1 `send_message` to the parent — not part of the
investigation budget.

Measured anchors were taken with `Select-String` (case-insensitive). Two corrections to the raw output
are recorded in the table above: `-SimpleMatch` mode reports zero matches for every term (only its line
list is trustworthy), and the term `Stream` matches inside `Process`, `IntStream`, `redirectErrorStream`,
`ObjectInputStream` and "streams", so its raw count of 15 overstates the stream-API mentions (8 real
lines: 63, 64, 66, 67, 68, 69, 70, 164). Likewise `List.of` has one real occurrence (`:56`); the second
raw hit at `:105` is the prose "list of arguments".

**Which threshold ended the investigation:** the target set was exhausted — the section map covers all
twenty sections, every one of the 22 gap rows carries a measured search anchor, every weak rule cites a
line, and both overlap directions were enumerated from the two files in scope. The budget was not
exhausted (11 of 22 used); no further reading could add a gap row without a new anchor, and no further
anchor could be produced without reading a file the brief puts out of scope.
