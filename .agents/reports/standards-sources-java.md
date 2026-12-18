# Standards sources — Java (research lane)

Read-only research lane. Nothing in this repository was modified except this report.
Scope: verify the four requested Java standards URLs, then map them against the gap rows in
`.agents/reports/craft-gap-java.md` and the file that will be enriched,
`skills/swarm-engineering/languages/java.md`.

Evidence for every claim below is a measured page, a quoted passage, or a counted keyword sweep over a
fetched page. Where a source only *names* a topic in its index, that is stated as such and the passage
is not quoted.

---

## Sources

| # | URL as given | Final URL | HTTP | Title | What it actually is | Description verdict | Version floor stated | Tool named | Canonical? |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `https://google.github.io/styleguide/javaguide.html` | same (no redirect) | 200 | `Google Java Style Guide \| Google Style Guides` | The full guide, single page: 105,296 bytes raw, 42,151 chars of text, ~39,849 chars of body after the table of contents | **partly accurate** | **none at all** | **none** | Yes — the canonical Google style guide |
| 2 | `https://docs.oracle.com/en/java/` | same (no redirect) | 200 | `Java Documentation - Get Started` | A **portal / landing page** that links to the real documentation; not the documentation itself | **partly accurate** | none for SE (link resolves to `javaselatest`) | no | Yes for the portal |
| 3 | `https://dev.java/learn/` | same (no redirect) | 200 | `General Tutorials - Dev.java` | An **index of Oracle's tutorials** (8 top-level sections, each a lesson list) | **accurate** | per-feature only (Java 19/20/21 for virtual threads) | JDK tools (javac, jar, java, JFR, jlink) | Yes — Oracle's current tutorial site |
| 4 | `https://errorprone.info/` | same (no redirect) | 200 | `Error Prone` | The project's home page for a **Java static analyzer** that runs as a javac plugin | **accurate** | **yes — JDK 21+** | Bazel, Maven, Gradle, Ant, IntelliJ, Eclipse, javac | Yes — upstream site of `google/error-prone` |

Two fetches failed with the HTTP client and were re-run through `Invoke-WebRequest`:
`web_fetch https://errorprone.info/` → `Error: web fetch failed: TypeError: fetch failed`, and
`web_fetch https://dev.java/learn/api/date-time-regex/` → the same literal error.
Neither needed the `http://127.0.0.1:7890` proxy; both succeeded directly.

### 1. `https://google.github.io/styleguide/javaguide.html` — the Google Java Style Guide

**Actual content.** A complete style guide, not a landing page. Its own scope statement:

> This document serves as the complete definition of Google's coding standards for source code in the
> Java™ Programming Language.

Top-level sections (the real H2 headings, in order): **1 Introduction · 2 Source file basics ·
3 Source file structure · 4 Formatting · 5 Naming · 6 Programming Practices · 7 Javadoc.**
Third-level headings include `2.1 File name`, `2.2 File encoding: UTF-8`, `2.3 Special characters`
(with `2.3.1 Whitespace characters`, `2.3.2 Special escape sequences`, `2.3.3 Non-ASCII characters`),
`3.2 Package declaration`, `3.3 Imports`, `3.4 Class declaration`, `3.5 Module declaration`,
`4.1 Braces` (+ `4.1.1 Use of optional braces`, `4.1.2 Nonempty blocks: K & R style`, `4.1.3 Empty blocks: may be concise`),
`4.2 Block indentation: +2 spaces`, `4.3 One statement per line`, `4.4 Column limit: 100`,
`4.5 Line-wrapping`, `4.6 Whitespace`, `4.7 Grouping parentheses: recommended`, `4.8 Specific constructs`
(+ `4.8.4.4 Switch expressions`, `4.8.5 Annotations` and `4.8.5.1 Type-use annotations`,
`4.8.6 Comments`, `4.8.7 Modifiers`, `4.8.8 Numeric Literals`, `4.8.9 Text Blocks`),
`5.1 Rules common to all identifiers`, `5.2 Rules by identifier type` (`5.2.1 Package and module names` …
`5.2.9 Unnamed variables`), `5.3 Camel case: defined`, `6.1 @Override: always used`,
`6.2 Caught exceptions: not ignored`, `6.3 Static members: qualified using class`,
`6.4 Finalizers: not used`, `7.1 Formatting`, `7.2 The summary fragment`, `7.3 Where Javadoc is used`.

**Verdict on "naming, formatting, class design, comments, code organization" — partly accurate.**
Naming (§5), formatting (§4), comments (§4.8.6 and the whole §7 Javadoc) and code organization
(§2–§3, including module declaration and import ordering) are all real chapters with the matching
headings. **"Class design" has no chapter**: §6 "Programming Practices" contains exactly four rules
(@Override, caught exceptions, static members, finalizers) and the guide has no section on class
design, API design or object modelling. A craft file that cites this guide for "class design" would
be citing a chapter that does not exist.

**Version floor — there is none.** A keyword sweep over the ~39,849-char body found:
`JDK` → **0 occurrences**; the regex `\b(?:Java|JDK|Java SE)\s*\d+` → **0 matches**; `Java 8`,
`JDK 8`, `since Java`, `preview feature`, `requires Java` → **0 hits each**. The guide also never says
what it requires of a compiler. At the same time it *uses* post-2018 constructs — its own table of
contents carries `4.8.9 Text Blocks`, `4.8.4.4 Switch expressions`, `3.5 Module declaration`,
`3.3.1.1 No module imports` and `5.2.9 Unnamed variables`, and §5.2.9 reads:

> The _ syntax for unnamed variables and parameters is allowed wherever it is applicable.

`_` unnamed variables are a Java 22 preview / Java 25 final feature. **So the guide writes Java 25-era
code while stating no version floor whatsoever.** Any "Java 21" attribution in the craft file must
therefore come from somewhere other than this guide — this guide cannot support it.

**Tool named — none.** Counts over the same body: `checkstyle` 0, `PMD` 0, `Error Prone` 0,
`SpotBugs` 0, `Spotless` 0, `Maven` 0, `Gradle` 0, `Bazel` 0, `NullAway` 0, `JSpecify` 0.

**Domain rules it does not carry (counts over the body):** `BigDecimal` 0, `BigInteger` 0,
`Locale` 0, `Executor` 0, `CompletableFuture` 0, `ThreadLocal` 0, `doclint` 0. It is a *style* guide:
§1.2 says of its own examples:

> Example code in this document is non-normative . That is, while the examples are in Google Style,
> they may not illustrate the only stylish way to represent the code. Optional formatting choices made
> in examples should not be enforced as rules.

Where it does touch correctness, it is narrow and quotable: §6.2 "It is very rarely correct to do
nothing in response to a caught exception."; §6.4 "Do not override Object.finalize . Finalization
support is scheduled for removal ."; §6.1 "A method is marked with the @Override annotation whenever
it is legal."; §4.8.8 "long -valued integer literals use an uppercase L suffix, never lowercase (to
avoid confusion with the digit 1 )."; §4.8.5.1 "An annotation is a type-use annotation if it is
meta-annotated with @Target(ElementType.TYPE_USE) ." with the example
`final @Nullable String name ; public @Nullable Person getPersonByName ( String name ) ;`;
§5.2.3 permits underscores in JUnit test method names; §2.3.3 "either the actual Unicode character
(e.g. ∞ ) or the equivalent Unicode escape (e.g. \u221e ) is used".

**Superseded?** No. It is the live, canonical Google style guide. Its authority is *style*, not
correctness: it cannot source a bug class, only a convention.

### 2. `https://docs.oracle.com/en/java/` — the Oracle Java documentation portal

**Actual content.** A **landing page**, not the documentation. Its blocks are: "Java Platform,
Standard Edition (Java SE)" (links: *Java SE Licensing Information*; *Java SE Technical
Documentation* → `https://www.oracle.com/pls/topic/lookup?ctx=en/java/javase&id=javaselatest`;
*Java SE Components Documentation* → `http://docs.oracle.com/javacomponents`), "Java Embedded"
(→ `http://docs.oracle.com/javame`, and *Oracle Java SE Embedded and JDK for ARM documentation* →
`http://docs.oracle.com/javase/8/javase-embedded.htm`), "Java Platform, Enterprise Edition (Java EE)"
(→ `http://docs.oracle.com/javaee`), and a Java Card link. Footer: "Copyright © 2023, Oracle and/or
its affiliates."

**Verdict on "official Java technical documentation" — partly accurate.** It *is* official and it *is*
the entry point to the Java technical documentation, but the page itself carries no technical content;
the "Java SE Technical Documentation" link resolves through a `javaselatest` lookup, i.e. the page
deliberately does not name a release. The page also still carries the retired product lines: "Java
Embedded" (the Java ME line, whose per-platform documentation was retired) and "Java EE" branding
(Jakarta EE moved to the Eclipse Foundation; `http://docs.oracle.com/javaee` is a legacy pointer).

**Version floor.** None for Java SE (the link is `javaselatest`). The only version number on the page
is Java 8, and it belongs to the legacy Embedded/ARM link (`http://docs.oracle.com/javase/8/javase-embedded.htm`).

**Tool named.** None.

**Canonical?** Yes as a portal; the per-release documentation lives at
`https://docs.oracle.com/en/java/javase/<n>/` (dev.java's footer links `javase/27` = Java SE 27).

### 3. `https://dev.java/learn/` — Oracle's tutorial portal

**Actual content.** An **index of tutorials**; every entry point is a lesson list. Top-level sections:
*Your First Steps in Java* (`/learn/first-steps/`), *Getting to Know the Language* (`/learn/language/`),
*Mastering the API* (`/learn/api/`), *Organizing your Application* (`/learn/organizing/`),
*Getting to know the JVM* (`/learn/jvm/`), *Fundamentals of Security using JDK Libraries*
(`/learn/security/`), *Developing Rich Client Applications with JavaFX* (`/learn/javafx/`),
*Validate Foundational Knowledge* (`/learn/validate/`). Sub-topics that matter for the gap rows:
*Language Basics*, *Object Oriented-Programming*, *Generics, Lambda, and Pattern Matching*,
*Annotations and Exceptions*; *Collections and Streams*, *Managing Out-of-Memory Data*,
*Managing Dates and Regular Expressions*, *Reflection and Method Handles*, *Virtual Threads*;
*Modules*, *JLink*; *The Core JDK Tools*, *JFR / Monitoring / Troubleshooting*, *Security Tools and
Garbage Collection*; *Java Encryption/Decryption*, *Digital Signatures and Certificates*,
*Monitoring Application Security with JDK tools and JFR Events*, *Application Integrity Tools*.
Its "References for the latest release" block links `https://docs.oracle.com/en/java/javase/27/`
(Java SE 27), the API docs, release notes, the specifications index, the
[Secure Coding Guidelines](https://www.oracle.com/java/technologies/javase/seccodeguide.html) and
`https://ops.java/`.

**Verdict on "modern Java features and recommended usage" — accurate.** The index is exactly the
modern-feature surface (virtual threads, JPMS, JFR), and the lesson prose does give recommendations:
the virtual-threads lesson's conclusion reads "Don't pool virtual threads; use other mechanisms for
rate limiting".

**Version floor — per feature, never global.** The virtual-threads lesson:

> JEP 425 introduced _virtual threads_ in Java 19. … Virtual threads became a preview feature in Java 20
> (JEP 436) and are final in Java 21.

and it pins JDK-specific facts: "Note that `Thread.suspend()` and `Thread.resume()` was removed from
the JDK 23, and `Thread.stop()` was removed from the JDK 26"; pinning "is true in JDK 21, 22, and 23"
and "this issue is fixed in JDK 24 and later". This is the one source of the four that can support a
*Java 21* claim — but only for virtual threads, not as a project floor.

**Tools named.** Yes, and specifically: the modules lesson *Building Modules on the Command Line*
("Learn how to use the `javac`, `jar`, and `java` commands"); the virtual-threads lesson names JFR
("record with JDK Flight Recorder, view with your favorite mission control viewer, and look for
`VirtualThreadPinned` and `VirtualThreadSubmitFailed` events") and VM options
(`jdk.virtualThreadScheduler.parallelism`, `jdk.virtualThreadScheduler.maxPoolSize`,
`jdk.traceVirtualThreadLocals`); the index carries *The Core JDK Tools* and *JLink*.

**Canonical?** Yes — Oracle's current tutorial site (it supersedes the old `java.sun.com/tutorials`).

**Sub-pages fetched (logged target-set changes beyond the four given URLs):**

- `https://dev.java/learn/api/virtual-threads/` (200, `Virtual Threads - Dev.java`, contributed by
  Cay Horstmann under the UPL, "Last update: May 10, 2026") — H2s: *Why Virtual Threads? · Creating
  Virtual Threads · Thread API Changes · Capturing Task Results · Rate Limiting · Pinning · Thread
  Locals · Conclusion*.
- `https://dev.java/learn/organizing/modules/` (200, `Modules - Dev.java`) — 12 lessons: *Introduction
  to Modules in Java*, *Reflective Access with Open Modules and Open Packages*, *Optional Dependencies
  with `requires static`*, *Implied Readability with `requires transitive`*, *Qualified `exports` and
  `opens`*, *Decoupling Modules with Services* (ServiceLoader, `uses`/`provides`), *Code on the Class
  Path — the Unnamed Module*, *Incremental Modularization with Automatic Modules*, *Building Modules on
  the Command Line*, *Strong Encapsulation (of JDK Internals)*, *Circumventing Strong Encapsulation
  with `--add-exports` and `--add-opens`*, *Extending the Module Graph with `--add-modules` and
  `--add-reads`*.
- `https://dev.java/learn/api/date-time-regex/` (200) — **a hub, not prose**: 10,789 bytes of HTML,
  974 characters of text, exactly one heading, *Managing Dates and Regular Expressions*. Its
  sub-lessons were not fetched, so no DateTimeFormatter text is quoted below.

### 4. `https://errorprone.info/` — Error Prone

**Actual content.** The home page of a **Java static analyzer** that runs as a javac plugin. The page
says:

> We use Error Prone in Google's Java build system to eliminate classes of serious bugs from entering
> our code, and we've open-sourced it, so you can too!

> Error Prone … hooks into your standard build, so all developers run it without thinking

and shows the failure it exists to prevent:

> `$ bazel build :hello`
> `error: [CollectionIncompatibleType] Argument 'i - 1' should not be passed to this method; its type int
> is not compatible with its collection's type argument`

Its H2s are *How it works* and *Testimonials*; the nav links *Bug Patterns*, *Docs*, *GitHub*.

**Verdict on "Java static error checking" — accurate.** It is exactly that: compile-time static
checking for Java, with machine-applicable suggested fixes ("produces suggested fixes, allowing you to
build tooling on it").

**Version floor — yes, and it is the only source of the four with a stated floor:**

> Please note that Error Prone must be run on JDK 21 or newer. (It can still be used to build Java 8
> code by setting the appropriate -source / -target / -bootclasspath or --release flags.)

and, under *Running Error Prone on earlier JDK versions*:

> Error Prone 2.10.0 is the latest version to support running on JDK 8. Error Prone 2.31.0 is the latest
> version to support running on JDK 11. Error Prone 2.42.0 is the latest version to support running on
> JDK 17.

**Tools named.** Its installation page (`/docs/installation`, 200, title *Installation*) has one
section per build tool: **Bazel · Maven · Gradle · Ant · IntelliJ IDEA · Eclipse · Command Line**, plus
*My build system isn't listed here* and *Using Error Prone together with other annotation processors*.
The Gradle plugin is external: "The gradle plugin is an external contribution. The documentation and
code is at tbroyer/gradle-errorprone-plugin." The page also carries the JDK module flags needed to run
it (`--add-exports jdk.compiler/com.sun.tools.javac.code=ALL-UNNAMED`, `--add-opens
jdk.compiler/com.sun.tools.javac.comp=ALL-UNNAMED`; 34 occurrences of `--add-exports`/`--add-opens`
across the page). **NullAway is named nowhere** (0 occurrences across the installation and bug-pattern
pages).

**The check catalogue is a page of its own:** `https://errorprone.info/bugpatterns` (200, title
*Bug patterns*, 128,146 bytes raw, 74,789 chars of text) — "This list is auto-generated from our
sources. Patterns which are marked Experimental will not be evaluated against your code, unless you
specifically configure Error Prone." Its five tables are headed *On by default : ERROR*, *On by default :
WARNING*, *Experimental : ERROR*, *Experimental : WARNING*, *Experimental : SUGGESTION* — a distinction
a craft file must preserve when it tells a lane to "run Error Prone".

**Superseded?** No — the upstream site of `google/error-prone`.

---

## Gap mapping

`craft-gap-java.md` rows, in the report's own numbering (G-25 does not exist; the report has
G-01…G-24 and G-26…G-31). "Covered" means the source would actually supply the rule, not merely that
the word appears. Target sections are the gap report's own `Target §` column, which matches
`skills/swarm-engineering/languages/java.md` (§0 How to use this file, §1 The surface…, §2 Typing,
§3 Data modelling, §4 Collections and the standard library, §5 Iteration and laziness, §6 Errors,
§7 Resources, §8 Files and paths, §9 The shell and the outside world, §10 Time and clocks,
§11 Concurrency, §12 Testing, §13 The command line, §14 Performance,
§15 Style, naming and documentation comments, §16 Dependencies and environments,
§17 Logging and diagnostics, §18 Security, §19 The common traps).

| GAP ROW (as written in the gap report) | COVERED? | Concrete passage / topic inside the source | Lands in java.md § | New material the gap report did not list |
|---|---|---|---|---|
| **G-01** Money / exact arithmetic: `BigDecimal` (or integer minor units), never `double` | **partial** | error-prone bug patterns: `BigDecimalEquals` — "BigDecimal#equals has surprising behavior: it also compares scale." and `BigDecimalLiteralDouble` — "new BigDecimal(double) loses precision in this case." Also `AttemptedNegativeZero` — "-0 is the same as 0. For the floating-point negative zero, use -0.0." | §3 (+1 trap line in §19) | The `BigDecimal#equals` scale trap and the `new BigDecimal(double)` precision loss are two concrete, machine-checkable failure modes that no source states as "never use double for money" — the craft file still has to write the money rule itself, but can now cite a check that enforces it |
| **G-02** Locale-sensitive formatting and parsing: `Locale.ROOT` | **partial** | error-prone: `StringCaseLocaleUsage` — "Specify a `Locale` when calling `String#to{Lower,Upper}Case`." | §4 | A named check that fires on the Turkish-locale `toUpperCase` bug; no source states `Locale.ROOT` itself, and the Google guide has `Locale` 0 times |
| **G-03** Fail-fast iteration: `ConcurrentModificationException`, `Iterator.remove` | **yes** | error-prone: `ModifyCollectionInEnhancedForLoop` — "Modifying a collection while iterating over it in a loop may cause a ConcurrentModificationException to be thrown or lead to undefined behavior." and `ModifySourceCollectionInStream` — "Modifying the backing source during stream operations may cause unintended results." | §5 (+1 line in §19) | The *undefined behaviour* half of the failure (not only the exception) and the stream-source variant, which the gap report's copy-first fix does not mention |
| **G-04** Executor lifecycle: shutdown/close, and a bounded queue | **partial** | dev.java virtual threads: `Executors.newVirtualThreadPerTaskExecutor()` "yields an `ExecutorService` that runs each task in a separate virtual thread"; the conclusion "Don't pool virtual threads; use other mechanisms for rate limiting"; the *Rate Limiting* section. error-prone: `LockNotBeforeTry` — "Calls to Lock#lock should be immediately followed by a try block which releases the lock."; the check whose description reads "Object.wait() and Condition.await() must always be called in a loop"; `ThreadJoinLoop` — "Thread.join needs to be immediately surrounded by a loop until it succeeds." | §11 | Per-task executors as the lifecycle answer, and "don't pool virtual threads" — but **no source says `shutdown()`/`close()`**: the gap report's headline defect is *not* closed by any of these four |
| **G-05** `CompletableFuture` failure semantics: `CompletionException` vs `ExecutionException` | **no** | `CompletableFuture` appears 0 times in the Google guide body, 0 times in the error-prone bug-pattern page, and dev.java/learn has no CompletableFuture lesson | §11 (+1 in §6) | — |
| **G-07** `List.remove(int)` vs `remove(Object)` overload | **no** | no such rule or check found in the four sources | §19 (+1 in §4) | — |
| **G-08** Array equality: `Arrays.equals`, `Arrays.hashCode` | **no** | the Google guide's only `hashCode` occurrence is inside an `@Override` example; error-prone's equality check is `OptionalEquality` (Optional-specific) | §2 (+1 in §19) | — |
| **G-09** A record's generated `equals`/`hashCode` compare components with `Objects.equals` | **partial** | error-prone `OptionalEquality` — "Comparison using reference equality instead of value equality" (the same bug class in another type); the Google guide mentions records only as terminology ("record class") | §3 | The generalized lesson — value types need value equality — can be evidenced from an Optional check, but no source covers records specifically |
| **G-10** `int` overflow; `Math.addExact` / `multiplyExact` | **partial** | error-prone `ConstantOverflow` — "Compile-time constant expression overflows". Google guide §4.8.8 only fixes the literal suffix: "long -valued integer literals use an uppercase L suffix, never lowercase (to avoid confusion with the digit 1 )." | §19 (+1 in §14) | A compile-time-only check; runtime `int` wraparound and `addExact` are not covered by any source |
| **G-11** `ThreadLocal` on a pooled thread keeps the value (and the classloader) alive | **yes** | error-prone `ThreadLocalUsage` — "ThreadLocals should be stored in static fields". dev.java virtual threads, *Thread Locals*: "Thread locals can be a problem when migrating to virtual threads. … In such a situation, you should rethink your sharing strategy." | §11 | The virtual-thread framing (thread-locals multiply with many virtual threads) and the mitigation "rethink your sharing strategy" |
| **G-12** `Condition`, `CountDownLatch`, `Semaphore`, `AtomicInteger`, `LongAdder` | **partial** | dev.java virtual threads *Rate Limiting*: "The following sample program shows rate limiting with a simple semaphore that allows a small number of concurrent requests. When the maximum is exceeded, the `Semaphore.acquire()` method blocks, but that is ok." error-prone: the check whose description reads "Object.wait() and Condition.await() must always be called in a loop"; `ThreadPriorityCheck` — "Relying on the thread scheduler is discouraged." | §11 | `Semaphore` has a worked example; `CountDownLatch`, `AtomicInteger` and `LongAdder` are named by none of the four sources |
| **G-13** `BlockingQueue` and backpressure | **partial** | dev.java virtual threads *Rate Limiting*: "With virtual threads, you should use alternative mechanisms for controlling access to limited resources. Instead of an overall limit on concurrent tasks, protect each resource in an appropriate way. For database connections, the connection pool may already do the right thing." | §11 | The principle "protect the resource, not the task count", and the connection-pool remark — but no `BlockingQueue` |
| **G-14** Parallel-stream hazards: `ForkJoinPool.commonPool` starvation and lost `ThreadLocal` context | **partial** | dev.java virtual threads: "They offer no benefit for CPU-intensive tasks. For such tasks, consider parallel streams or recursive fork-join tasks." error-prone `UnnecessaryAsync` — "Variables which are initialized and do not escape the current scope do not need to worry about concurrency. Using the non-concurrent type will reduce overhead and verbosity." | §5 (+1 in §11) | A measured statement that virtual threads buy nothing for CPU-bound work — the craft file can now say *when not to reach for parallelism* instead of only naming the hazard |
| **G-15** `Collectors.toMap` duplicate key; `groupingBy` null classifier | **no** | not present in any of the four sources | §5 | — |
| **G-16** `instanceof` pattern matching (Java 16); `case null` in a Java 21 `switch` | **no** | none of the four sources covers pattern matching; the Google guide has `4.8.4.4 Switch expressions` (formatting only) | §2 + §3 | — |
| **G-17** Generic wildcards (PECS) and invariance | **no** | none of the four sources | §2 | — |
| **G-18** `Objects.requireNonNull`; `Optional.orElse` evaluates eagerly; `Optional.isEmpty()` | **partial** | error-prone `OptionalMapUnusedValue` — "Optional.ifPresent is preferred over Optional.map when the return value is unused"; `OptionalEquality`; the null-hostility check whose text begins "DangerousLiteralNull This method is null-hostile:" | §2 | The eager-evaluation bug class in its `Optional.map`/`ifPresent` form (the gap report names `orElse`); no source names `requireNonNull` or `isEmpty` |
| **G-19** `Files.lines` / `Files.list` / `Files.walk` must be closed | **no** | not present in any of the four sources | §8 | — |
| **G-20** Regex: `String.split` is a regex and drops trailing empty fields; `String.matches` recompiles; `Matcher` is not thread-safe | **partial** | error-prone `BareDotMetacharacter` — "BareDotMetacharacter "." is rarely useful as a regex, as it matches any character. To match a literal '.' character, instead write "\."." dev.java index names *Managing Dates and Regular Expressions* (hub page only) | §4 | The unescaped-dot trap; no source covers `split` dropping trailing fields or `Matcher` thread-safety |
| **G-21** `Comparator` vs `Comparable`, consistency with `equals` | **no** | not present in any of the four sources | §4 | — |
| **G-22** `EnumMap` / `EnumSet` / `ArrayDeque` over `HashMap` / `Stack` / `LinkedList` | **no** | not present in any of the four sources | §4 | — |
| **G-23** `serialVersionUID` / `Serializable` compatibility | **no** | not present in any of the four sources | §3 | — |
| **G-24** JPMS: `module-info.java`, `--add-opens`, illegal reflective access | **yes** | dev.java *Modules*: *Strong Encapsulation (of JDK Internals)* — "It avoids (accidental) use of internal APIs, chiefly non-public types/members in `java.*` packages and much of `sun.*` and `com.sun.*`"; *Circumventing Strong Encapsulation with `--add-exports` and `--add-opens`*; *Extending the Module Graph with `--add-modules` and `--add-reads`*; *Code on the Class Path — the Unnamed Module*; *Decoupling Modules with Services* (`uses`/`provides`, ServiceLoader); *Building Modules on the Command Line* (`javac`, `jar`, `java`). Google guide §3.5 `Module declaration` and §3.3.1.1 "Module imports are not used ." error-prone's `--add-exports`/`--add-opens` flags | §1 + §16 | A whole named lesson set for JPMS — the strongest single gap closure available, plus the concrete "what `--add-opens` is for" and the classpath/unnamed-module distinction |
| **G-26** Static analysis and a formatter of record: Error Prone / NullAway / SpotBugs, Spotless | **partial** | error-prone's own home, installation and bug-pattern pages (§ above): *Bazel · Maven · Gradle · Ant · IntelliJ IDEA · Eclipse · Command Line*; the floor "Error Prone must be run on JDK 21 or newer"; the on-by-default vs experimental split of the catalogue | §16 | Error Prone is fully evidenced; **NullAway 0 hits, SpotBugs 0 hits, Spotless 0 hits** across every page fetched — those three names have no source here |
| **G-27** Gradle dependency locking / reproducible resolution; the Maven wrapper (`mvnw`) | **partial** | error-prone installation, *Gradle* (external plugin `tbroyer/gradle-errorprone-plugin`) and *Maven* sections; dev.java modules, *Building Modules on the Command Line* | §16 (+1 in §1) | A concrete Gradle and Maven integration recipe for a static analyzer — but nothing on dependency locking or `mvnw` |
| **G-28** JUnit 5: `assertAll`, `assertTimeout`, `@Nested`, mocking, Testcontainers | **partial** | Google guide §5.2.3: underscores may appear in JUnit test method names (the guide's only JUnit mention, 1 occurrence). error-prone has a check whose name begins `TestParametersNotInitialize…` (truncated in the fetched text) | §12 | Nothing about `assertAll`, `assertTimeout` or Testcontainers in any of the four sources |
| **G-29** Logging: `MDC` correlation id; `logger.isDebugEnabled()` guard; the logger as a `static final` field | **no** | not present in any of the four sources | §17 | — |
| **G-30** Security: TLS/hostname verification, `ObjectInputFilter`, Zip Slip, `char[]` for secrets | **partial** | dev.java *Fundamentals of Security using JDK Libraries*: *Java Encryption/Decryption*, *Digital Signatures and Certificates*, *Monitoring Application Security with JDK tools and JFR Events*, *Application Integrity Tools*; dev.java's reference list links the [Secure Coding Guidelines](https://www.oracle.com/java/technologies/javase/seccodeguide.html) | §18 | Named lesson sets for crypto/certificates/integrity — **no TLS-verification rule, no `ObjectInputFilter`, no Zip Slip, no `char[]`** in the fetched pages |
| **G-31** `DateTimeFormatter` (immutable, thread-safe) and `ResourceBundle` for i18n | **partial** | error-prone `ThreeLetterTimeZoneID` — "Three-letter time zone identifiers are deprecated"; the check whose text reads "TemporalAccessor.get() only works for certain values of ChronoField". dev.java index names *Managing Dates and Regular Expressions* (hub page only — its sub-lessons were not fetched) | §10 (+1 in §4) | A deprecated-time-zone-id check and a `TemporalAccessor.get()` trap; no `DateTimeFormatter`/`ResourceBundle` prose was read |

**Rows no source in this set touches:** G-05, G-07, G-08, G-15, G-16, G-17, G-19, G-21, G-22, G-23,
G-29 — eleven of the thirty rows. The four URLs are style/portal/tutorial/analyzer sources; they carry
**no idiomatic-API rows at all**.

---

## Cross-language topics these sources cover

The gap report's cross-language list (topics with zero hits in all five language craft files), answered
against these four sources only:

| Cross-language topic | Covered? | Source + passage |
|---|---|---|
| **rate limiting** | **yes** | dev.java virtual threads, *Rate Limiting*: "With virtual threads, you should use alternative mechanisms for controlling access to limited resources. Instead of an overall limit on concurrent tasks, protect each resource in an appropriate way. … When accessing a web service, you know your service, and can provide appropriate rate limiting." plus the `Semaphore` example |
| **structured concurrency** | **partial** | dev.java virtual threads — virtual threads, per-task executors, cancellation via `Thread.interrupt()`, "the thread code must check the `interrupted` flag or call a method that does"; **no `StructuredTaskScope`** |
| **integer overflow** | **partial** | error-prone `ConstantOverflow` — "Compile-time constant expression overflows" (compile-time only) |
| **deprecation policy** | **partial** | error-prone `SuppressWarningsDeprecated` — "Suppressing "deprecated" is probably a typo for "deprecation""; `ThreeLetterTimeZoneID` — "Three-letter time zone identifiers are deprecated"; dev.java modules *Optional Dependencies with `requires static`* (optional at compile time, absent at run time) |
| **metrics / observability** | **partial** | dev.java virtual threads *Pinning*: "record with JDK Flight Recorder, view with your favorite mission control viewer, and look for `VirtualThreadPinned` and `VirtualThreadSubmitFailed` events"; plus `jdk.traceVirtualThreadLocals`; the dev.java index also carries *Monitoring and Troubleshooting* under *The Core JDK Tools* |
| **graceful shutdown** | **partial** | dev.java virtual threads *Conclusion* ("Don't pool virtual threads"; "Check for pinning and mitigate if necessary"; "Minimize thread-local variables in virtual threads") and error-prone `LockNotBeforeTry` / the "must always be called in a loop" check. **No `ExecutorService.shutdown()` rule anywhere** |
| **unicode normalisation** | **no** | the Google guide §2.3.3 is about *source-file encoding* ("either the actual Unicode character (e.g. ∞ ) or the equivalent Unicode escape (e.g. \u221e ) is used"), not normalisation of runtime strings |
| **ReDoS** | **no** | error-prone `BareDotMetacharacter` is a regex-correctness check, not catastrophic backtracking |
| **timeout / deadline** | **no** | the only `timeout` occurrence in the error-prone catalogue is an Android-specific wakelock check ("On Android versions < P, a wakelock acquired with a timeout may be released by the system before calling `release`") |
| **backoff / retry** | **no** | the only `retry` occurrence in the error-prone catalogue is incidental prose, not a rule |
| **circuit breaker** | **no** | none |
| **error envelope** | **no** | none |
| **symlink / TOCTOU** | **no** | none |
| **TLS verification** | **no** | dev.java's security lessons cover encryption/decryption and certificates/signatures, not connection hostname verification; no source fetched states a TLS-verification rule |
| **feature flags** | **no** | none |
| **pagination** | **no** | none |
| **batching** | **no** | none |
| **SBOM / supply-chain** | **no** | none |
| **CVE scanning** | **no** | none |
| **semver** | **no** | the `version` hits in the error-prone catalogue (15) are about JDK/API versions, not a versioning policy |
| **API versioning** | **no** | none |
| **property-based testing** | **no** | none |
| **mutation testing** | **no** | none |

**Summary:** 6 of the 23 cross-language topics are touched (rate limiting, structured concurrency,
integer overflow, deprecation policy, metrics/observability, graceful shutdown) and all six only
*partially*; 17 are not touched at all.

---

## Tools these sources name

| Tool / feature asked about | Named by | Section |
|---|---|---|
| **Testcontainers** | **no source** | — |
| **error-prone** | error-prone itself | home page ("hooks into your standard build"); `/docs/installation` → *Installation*, *Bazel*, *Maven*, *Gradle*, *Ant*, *IntelliJ IDEA*, *Eclipse*, *Command Line*, *My build system isn't listed here*, *Using Error Prone together with other annotation processors*, *Running Error Prone on earlier JDK versions*; `/bugpatterns` |
| **spotbugs** | **no source** | — |
| **var** (local-variable type inference) | **no source states a rule for it** | the Google guide's only neighbouring rule is §5.2.9 `Unnamed variables` — "The _ syntax for unnamed variables and parameters is allowed wherever it is applicable." — which is a *different* feature (Java 22 preview / Java 25 final), not `var` |
| **text blocks** | the Google Java Style Guide | §4.8.9 `Text Blocks` (a formatting rule for them; its body text was not quoted here) |
| **module-info** | the Google Java Style Guide; dev.java; error-prone | Google §3.5 `Module declaration` and §3.3.1.1 `No module imports` ("Module imports are not used ."); dev.java *Modules* (12 lessons); error-prone's `--add-exports`/`--add-opens`/`--add-modules`/`--add-reads` flags |
| **checkstyle** | **no source** (the Google guide names no tool at all) | — |
| **PMD** | **no source** | — |
| (other tools named) | dev.java | `javac`, `jar`, `java` (*Building Modules on the Command Line*); JDK Flight Recorder and `jdk.virtualThreadScheduler.*` / `jdk.traceVirtualThreadLocals` VM options (virtual-threads lesson); JLink (index) |

---

## Java-specific gap rows

**Money / floating point (`BigDecimal`) — partially covered, by error-prone only.**
`BigDecimalEquals` — "BigDecimal#equals has surprising behavior: it also compares scale." and
`BigDecimalLiteralDouble` — "new BigDecimal(double) loses precision in this case."; `AttemptedNegativeZero`
— "-0 is the same as 0. For the floating-point negative zero, use -0.0." These are *checks*, not a
money rule: no source says "represent money in minor units". The Google guide has `BigDecimal` 0 times
and mentions only the literal suffix; dev.java's index has no money lesson; the Oracle portal has no
content at all. The gap report's G-01 headline ("never `double`") therefore **remains unclosed** — what
the sources add is two checkable, citable failure modes (scale-sensitive `equals`; `double` → `BigDecimal`
precision loss) to hang the rule on.

**Nullability — partially covered, by error-prone, and the weak-rule list in the gap report is still
right that no *rule* exists.**
The error-prone catalogue contains a type-use nullness check reading "Type-use nullability annotations
should annotate the inner class, not the outer class (e.g., write `A.@Nullable B` instead of
`@Nullable A.B`)." and a null-hostility check reading "DangerousLiteralNull This method is null-hostile:
pa…"; the page contains 116 occurrences of `null`. But **NullAway is named nowhere** (0 hits on the
installation and bug-pattern pages) and the Google guide carries `@Nullable` only as an *annotation
placement* example (§4.8.5.1) with no nullness rule at all — the guide's `4.8.5.1 Type-use annotations`
says an annotation "is a type-use annotation if it is meta-annotated with @Target(ElementType.TYPE_USE)".
The craft file's "no nullness in the type system" bullet can be corrected to point at JSpecify/NullAway
only if the lane cites them from another source; these four do not.

**Locale-sensitive formatting — partially covered.**
error-prone `StringCaseLocaleUsage` — "Specify a `Locale` when calling `String#to{Lower,Upper}Case`."
is exactly the Turkish-locale trap the gap report describes, and it is the strongest single sentence
any of the four sources offers on this row. The Google guide has `Locale` 0 times; dev.java names
*Managing Dates and Regular Expressions* as a lesson hub but its prose was not fetched; the Oracle
portal has no content. **`Locale.ROOT` is named by none of the four** — the craft file has to write it.

**Executor shutdown — not covered.**
No source states a `shutdown()`/`close()`/`awaitTermination` rule. The nearest evidence is dev.java's
"Don't pool virtual threads; use other mechanisms for rate limiting" and its per-task executor
(`Executors.newVirtualThreadPerTaskExecutor()`), plus error-prone's `LockNotBeforeTry` ("Calls to
Lock#lock should be immediately followed by a try block which releases the lock.") and the
"`Object.wait()` and `Condition.await()` must always be called in a loop" check. The gap report's
G-04 — "a pool that is never shut down keeps non-daemon threads alive so the JVM never exits" — is
**not closed** by any of the four.

**`CompletableFuture` / `CompletionException` — not covered.**
`CompletableFuture` appears 0 times in the Google guide body and 0 times in the error-prone bug-pattern
page; dev.java/learn has no CompletableFuture lesson (the index's *Mastering the API* list is
*Collections and Streams*, *Managing Out-of-Memory Data*, *Managing Dates and Regular Expressions*,
*Reflection and Method Handles*, *Virtual Threads*); the Oracle portal has no content. Neither
`CompletionException` nor `ExecutionException` is mentioned anywhere. G-05 **remains fully open**.

---

## Not verified

1. **The prose of dev.java's sub-lessons.** Only three dev.java sub-pages were fetched
   (`api/virtual-threads/`, `organizing/modules/`, `api/date-time-regex/`). The `date-time-regex` fetch
   returned a *hub* page (10,789 bytes, 974 chars of text, one heading), so no `DateTimeFormatter` or
   `ResourceBundle` sentence was read — G-31's "concrete passage" is the index heading only, and every
   other dev.java lesson named in the index (*Collections and Streams*, *Managing Out-of-Memory Data*,
   *Reflection and Method Handles*, *Fundamentals of Security using JDK Libraries*, *The Core JDK Tools*,
   *JLink*, *JFR / Monitoring / Troubleshooting*) is named, not read.
2. **The exact body sentences of the Google guide's use of `record`, `sealed`, `instanceof` and `var`.**
   The confirming fetch hung twice and was killed. The evidence used instead is the guide's own table of
   contents (`4.8.9 Text Blocks`, `4.8.4.4 Switch expressions`, `3.5 Module declaration`,
   `3.3.1.1 No module imports`, `5.2.9 Unnamed variables`) plus the §5.2.9 quote and the §4.8.5.1
   `@Nullable` example. The claim "the guide uses post-2018 features without stating a floor" therefore
   rests on the headings, not on read code.
3. **Whether the Google guide uses `var` as a type in its examples** — not established; the 24 `var`
   occurrences in the body are the English word, but the `var`-as-type question was not settled.
4. **A negative finding is only as good as the keyword list.** The sweep over the error-prone
   bug-pattern page covered `BigDecimal, money, Locale, Executor, CompletableFuture, ThreadLocal,
   Optional, null, ConcurrentModification, overflow, regex, Pattern, TLS, timeout, retry, rate limit,
   metric, structured concurrency, pagination, batching, Deprecated, semver, version, property-based,
   mutation, NullAway, JDK 8/11/17/21, Java 8/17/21, Maven, Gradle, Bazel, javac, add-exports,
   module-info`. It did **not** include `remove`, `Arrays`, `Collectors`, `Files.lines`, `Comparator`,
   `serialVersionUID`, `MDC`, `isDebugEnabled`, `BigInteger`, `float`, `Pattern` misuse. A check
   written with different wording could exist for G-07, G-08, G-15, G-19, G-21, G-22, G-23 or G-29.
   The same caveat applies to the Google guide sweep (no `Iterator`, `Comparator`, `Optional<`,
   `java.util.Optional`, `Files`, `MDC` terms were counted there).
5. **The error-prone catalogue was read as rendered text, not as its structured source.** The bug-pattern
   names quoted here are those whose descriptions appeared in the fetched text; the page is
   auto-generated, and the full name list was not extracted (the `/bugpatterns/<Name>` link pattern I
   tried did not match — the site links `/bugpattern/<Name>`, singular).
6. **Oracle's Secure Coding Guidelines** (linked from dev.java's reference list) were not fetched; it is
   a likely home for G-30's TLS and deserialization rows, but that is an inference, not a finding.
7. **Not fetched at all:** `https://docs.oracle.com/en/java/javase/27/` (the per-release documentation
   the dev.java footer links), `https://ops.java/`, and any JLS/JEP pages other than the ones quoted
   inside the virtual-threads lesson.
8. **No claim was made about the repo's own test gates**, except what the gap report already states:
   `test/method.test.mjs` pins java.md's section titles and order, so anything added must land inside
   the existing 19 numbered sections.

---

## Tool calls

- **Research reads / fetches: 19** (within the 20-call budget): 2 `read` (the gap report, `java.md`),
  3 `web_fetch` of the four given URLs + 3 of the dev.java sub-pages + 1 failed `web_fetch` of
  `errorprone.info` + 1 failed `web_fetch` of `date-time-regex`, 8 `pwsh` (measured keyword/heading
  sweeps and the two `Invoke-WebRequest` fetches that replaced the failed ones), 2 `grep` (the gap-row
  table, then G-01…G-06/G-25).
- **Coordination calls: 7** (5 × `job_output`, 2 × `job_kill`) — these monitored the error-prone
  `/bugpatterns` fetch that hung and was replaced with a timeout-bounded one.
- **Total tool calls issued: 26.**
- **Over budget and why:** the count of *research* calls stayed at 19, but three calls were spent on
  failures that the budget did not anticipate: the error-prone `/bugpatterns` fetch exceeded 120 s twice
  and had to be re-run with a 25 s timeout (1 background job launched, 1 killed, 2 `job_output` polls),
  and the Google-guide feature check had to be repeated once after a body-slicing bug in my own script
  (its second run hung and was killed; the run before it supplied the evidence).
- **Repository footprint:** exactly one file created — this report. One temporary file
  (`.agents/reports/_tmp_dtregex.html`, written by the `date-time-regex` fetch) was created and then
  deleted in the same run that verified its removal (`REMOVED True`). No file under `skills/`, `test/`,
  `README.md`, `package.json` or any other `.agents/` path was read-modified or written.
