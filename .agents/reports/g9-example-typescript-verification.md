# G9 — the six TypeScript descriptions, checked by execution

Requirement: **task-50** (source: `.agents/requirements/g9-example-descriptions.md`, **G9-10** and
**Amendment 4**). Corpus under test: `skills/swarm-engineering/languages/typescript.md`, written by
task-45 (`.agents/reports/g9-example-typescript.md`). This lane wrote no corpus file; the probes live
outside the repository, in `D:\project\g9\ts-probes\`.

**Result: six of six descriptions hold — no false claim, no unsupported claim.** Every claim below
was settled by running the behaviour, not by reading the documentation about it. The findings are
five shape observations (§6), none of which contradicts a description.

| Rule id | Description at | Verdict | Probe |
| --- | --- | --- | --- |
| `typescript#6#2` | `typescript.md:82` | **holds** | `node p06-parse-port.ts` |
| `typescript#7#1` (`Log`) | `typescript.md:105` | **holds** | `node p07-log-using.ts` |
| `typescript#7#1` (`write`) | `typescript.md:112` | **holds** | `node p07-log-using.ts` |
| `typescript#11#3` | `typescript.md:167` | **holds** | `node p11-refresh.ts` |
| `typescript#12#2` | `typescript.md:185` | **holds** | `node p12-mock-log.ts` (+ control) |
| `typescript#15#1` (`Port`) | `typescript.md:220` | **holds** (caveat, §5) | `node p15-in-range.ts` |
| `typescript#15#1` (`inRange`) | `typescript.md:222` | **holds** | `node p15-in-range.ts` |
| `typescript#18#3` | `typescript.md:266` | **holds** | `node p18-timing-safe-equal.ts` |

---

## 1. The environment, measured

```
PS> node --version
v26.13.1
PS> node -e "console.log(process.features.typescript)"
strip
```

Node runs the `.ts` probes natively with the types erased; no `tsc` and no `npm install` were used
or needed. `where.exe node` → `C:\Program Files\Volta\node.exe`. Every probe is run from
`D:\project\g9\ts-probes\`, each with `node <file>.ts`; `EXIT=` is the process exit code.

Two environment facts that bound the evidence:

* **Type stripping erases the annotations.** Every type-level statement in the examples is
  therefore unexecuted: `export type Port = …` has no runtime existence at all, and the compiler
  never sees the file. Only the *runtime* behaviour is under test here.
* **`using` is runtime syntax, not a type-only feature**, and it runs on this host — the
  `typescript#7#1` probe needs no `--experimental-transform-types`, because no `enum` and no
  `namespace` appears in any of the six examples.

---

## 2. `typescript#6#2` — `typescript.md:82`

**Description, verbatim:**

```typescript
/** Return the number in `raw`, which must be JSON text of a number; anything else throws. */
```

**Command:** `node p06-parse-port.ts` (the shipped example copied verbatim, then two loops over
inputs).

**Output:**

```
--- inputs that are JSON text of a number ---
parsePort("42") = 42  (typeof number)
parsePort("-1") = -1  (typeof number)
parsePort("0") = 0  (typeof number)
parsePort("42.5") = 42.5  (typeof number)
parsePort("1e3") = 1000  (typeof number)
--- inputs that are anything else ---
parsePort("\"42\"") threw Error: bad
parsePort("true") threw Error: bad
parsePort("null") threw Error: bad
parsePort("abc") threw SyntaxError: Unexpected token 'a', "abc" is not valid JSON
parsePort("") threw SyntaxError: Unexpected end of JSON input
parsePort("[1,2]") threw Error: bad
parsePort("{}") threw Error: bad
parsePort("NaN") threw SyntaxError: "NaN" is not valid JSON
EXIT=0
```

**Verdict: holds.** Both clauses are exercised: the five JSON-text-of-a-number inputs all return a
`number` (including the fractional and exponent forms), and all eight other inputs throw — a
`SyntaxError` when the text is not JSON at all, `Error: bad` when it is JSON but not a number.
Nothing returned instead of throwing.

---

## 3. `typescript#7#1` — `typescript.md:105` and `:112`

**Descriptions, verbatim:**

```typescript
/** A log buffer cleared when the scope that owns it ends. */
```

```typescript
/** Push a readiness line to `file`; the log is empty when the call returns. */
```

**Command:** `node p07-log-using.ts` (the shipped example copied verbatim).

**Output:**

```
--- write(file) ---
before write(file): lines = []
after  write(file): lines = []
CLAIM "the log is empty when the call returns": true
CLAIM "push a readiness line": pushes recorded = ["ready"]  length of the buffer at the push = [0]
--- a scope that owns the log ---
inside the owning scope:  lines = ["one"]
after the owning scope ends: lines = []
CLAIM "cleared when the scope that owns it ends": true
EXIT=0
```

**Verdict: holds.** Three clauses, three observations:

* *"the log is empty when the call returns"* — `file.lines` is `[]` after `write(file)` returns
  (`length === 0` → `true`). The `using` disposal runs at the end of the function's own block,
  before the return.
* *"push a readiness line"* — the push is observed (`pushes recorded = ["ready"]`), and the buffer
  held one element at the moment of the push (`length of the buffer at the push = [0]` is the length
  *before* the push is applied; the element is then pushed). **Note that the pushed line is not
  observable after the call returns** — the disposal clears the buffer — so the push is only
  visible from inside the scope or through instrumentation. The description says both things and
  both are true; §6 records it as a shape observation, not a defect.
* *"cleared when the scope that owns it ends"* — inside the owning scope the buffer holds
  `["one"]`; after the scope ends it is `[]`.

---

## 4. `typescript#11#3` — `typescript.md:167`

**Description, verbatim:**

```typescript
/** Run `load` and return before it settles; a rejection is logged, not thrown. */
```

**Command:** `node p11-refresh.ts` (the shipped example copied verbatim).

**Output:**

```
--- claim 1: returns before the promise settles ---
order at the moment refresh() returned: ["refresh() returned"]
settled when refresh() returned: false
--- claim 2: a rejection is logged, not thrown ---
refresh() threw synchronously: null
order after the timers ran: ["refresh() returned","load settled"]
console.error calls made: 1
logged value: Error: boom
logged value is the Error: true
unhandled rejections seen: 0
--- boundary: a synchronous throw inside load is not a rejection ---
refresh() propagated the synchronous throw: sync boom
EXIT=0
```

**Verdict: holds.** Both clauses are exercised:

* *"return before it settles"* — at the moment `refresh()` returned, the order log held only
  `["refresh() returned"]` and `settled` was `false`; the load settled later
  (`["refresh() returned","load settled"]`).
* *"a rejection is logged, not thrown"* — `refresh()` did not throw (`threw synchronously: null`),
  exactly one `console.error` call was made, and its argument is the `Error: boom` itself
  (`logged value is the Error: true`). No unhandled rejection was raised (`unhandled rejections
  seen: 0`), so the rejection did not escape by another route either.
* The boundary line is a limit of the *claim*, not a contradiction of it: a **synchronous** throw
  inside `load` propagates out of `refresh` (measured: `sync boom`). The description speaks of a
  *rejection*, which is the promise path, and that path is the one measured above.

---

## 5. `typescript#12#2` — `typescript.md:185`

**Description, verbatim:**

```typescript
/** The registered test: it replaces `console.log` while it runs. */
```

**Command:** `node p12-mock-log.ts` (the shipped example copied verbatim, plus two marker lines and
one extra test, both of which are the probe's own additions — see §7), and the control
`node p12-control-no-mock.ts` (the same file with the mock line removed).

**Output:**

```
=== node p12-mock-log.ts ===
MARKER-BEFORE: console.log works outside the test
MARKER-AFTER-REGISTRATION: console.log works outside the test
typeof logReplaced: object
logReplaced is a Promise (the value node:test test() returns): true
MARKER-AFTER-TEST: console.log works again
console.log is the original after the test: true
✔ log replaced (1.2293ms)
✔ the mock was scoped to the test (0.4195ms)
ℹ tests 2
ℹ suites 0
ℹ pass 2
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 8.8532

occurrences of the string 'hidden' in the output: 0
EXIT=0

=== node p12-control-no-mock.ts (control: the mock line removed) ===
MARKER-BEFORE: console.log works outside the test
MARKER-AFTER-REGISTRATION: console.log works outside the test
typeof logReplaced: object
logReplaced is a Promise (the value node:test test() returns): true
hidden
MARKER-AFTER-TEST: console.log works again
✔ log replaced (0.8985ms)
✔ the mock was scoped to the test (0.1887ms)
ℹ tests 2
ℹ suites 0
ℹ pass 2
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 8.6357

occurrences of the string 'hidden' in the output: 1
EXIT=0
```

**Verdict: holds.** *"The registered test"* — the binding is the value `node:test`'s `test()`
returns (`typeof logReplaced: object`, `instanceof Promise: true`), and the test is registered and
runs: the reporter prints `✔ log replaced`. *"it replaces `console.log` while it runs"* — the
string `hidden` occurs **0** times in the probe's output, and **1** time in the control's output,
where the same call is made without the mock. The absence is therefore caused by the mock, not by
the call never happening. The two `MARKER-` lines show `console.log` working *outside* the test,
and `console.log is the original after the test: true` shows the replacement was scoped to the
test's run.

---

## 6. `typescript#15#1` — `typescript.md:220` and `:222`

**Descriptions, verbatim:**

```typescript
/** The bounds of a port range, both ends included. */
```

```typescript
/** Whether `port` lies within `range`, both ends included. */
```

**Command:** `node p15-in-range.ts` (the shipped example copied verbatim).

**Output:**

```
range = {"first":1,"last":5}
inRange(1, {first:1,last:5}) = true  expected true  MATCH
inRange(5, {first:1,last:5}) = true  expected true  MATCH
inRange(3, {first:1,last:5}) = true  expected true  MATCH
inRange(3.5, {first:1,last:5}) = true  expected true  MATCH
inRange(0, {first:1,last:5}) = false  expected false  MATCH
inRange(6, {first:1,last:5}) = false  expected false  MATCH
inRange(-1, {first:1,last:5}) = false  expected false  MATCH
CLAIM "first end included": true
CLAIM "last end included": true
CLAIM "lies within range": true
EXIT=0
```

**Verdict: holds.** *"lies within range"* — `inRange(3, range)` is `true` and `inRange(6, range)`
is `false`. *"both ends included"* — the first end (`inRange(1, range) === true`) and the last end
(`inRange(5, range) === true`) are both inside.

**Caveat on the `Port` description, stated because it is a limit of what execution can show.**
`export type Port = { first: number; last: number }` is erased by the type stripper, so the type
declaration has **no runtime existence**: no probe can execute it, and none was claimed to. The
description's only behavioural clause — *"both ends included"* — is a property of the *pair* (the
type plus the function that implements it), and it is exercised by `inRange` above
(`CLAIM "first end included": true`, `CLAIM "last end included": true`). The naming clause ("the
bounds of a port range") is not a behavioural claim and is not executed; it is a restatement of the
member names the type already carries, which is what §6 of the corpus rule allows for a type.

---

## 7. `typescript#18#3` — `typescript.md:266`

**Description, verbatim:**

```typescript
/** Whether `a` and `b` hold the same bytes; unequal lengths are never equal. */
```

**Command:** `node p18-timing-safe-equal.ts` (the shipped example copied verbatim).

**Output:**

```
same bytes, two different buffers: equal() = true
different bytes, same length: equal() = false
different length: equal() = false
empty and empty: equal() = true
binary bytes: equal() = true
binary bytes, one bit apart: equal() = false
--- the length guard is load-bearing: timingSafeEqual itself throws on unequal lengths ---
timingSafeEqual on unequal lengths threw RangeError: Input buffers must have the same byte length
EXIT=0
```

**Verdict: holds.** *"hold the same bytes"* — two distinct buffers with the same bytes compare
`true`; different bytes compare `false`; a single differing bit compares `false`. *"unequal lengths
are never equal"* — the unequal-length pair returns `false` **without throwing**, which is
load-bearing: the last line shows `timingSafeEqual` itself raises
`RangeError: Input buffers must have the same byte length` on unequal lengths, so the
`a.length === b.length &&` guard is what keeps the function from throwing.

---

## 8. The stand-ins, named

No example calls a helper the corpus does not define — none of the six needs `readFile`, a
`fetch`-shaped helper, or `randomBytes`. The corpus's own concern about fragments calling
undefined helpers does not arise for this file. What *was* added, and why:

| Stand-in | Where | What it is | The caveat |
| --- | --- | --- | --- |
| `package.json` — `{"type":"module"}` | `D:\project\g9\ts-probes\` | makes the `.ts` probes ESM deterministically instead of relying on Node's syntax detection | a module-system setting of the probe directory, nothing more; no corpus behaviour depends on it |
| a wrapped `push` on the `lines` array instance | `p07-log-using.ts` | observes the push the example performs, which is otherwise invisible because the disposal clears the buffer before `write` returns | the wrapping is on the *instance*, the code under test is the shipped code unchanged; it instruments observation only |
| a `console.error` interceptor | `p11-refresh.ts` | captures what the example logs | installed before the rejection is raised and restored after it settles; the real `console.error` is used outside that window |
| two `MARKER-` lines and one extra test | `p12-mock-log.ts` | show that `console.log` works *outside* the test, so the absence of `hidden` is discriminating | the probe's own additions, outside the copied example; the control file `p12-control-no-mock.ts` is the same probe with the mock removed |

## 9. The claims that rest on the cited guide alone

**No claim in any of the six descriptions rests on the guide.** Every clause of every description
was settled by running the behaviour (§2–§7). What rests on the cited guide alone is the
**version floor in each meta line** — `floor:4.0` (`typescript#6#2`), `floor:5.2`
(`typescript#7#1`), `floor:3.0` (`typescript#11#3`), `floor:18.13` (`typescript#12#2`),
`floor:1.8` (`typescript#15#1`), `floor:14.18` (`typescript#18#3`) — and the reason is structural:
a *minimum* version cannot be falsified on a single host, and this host runs one version
(`v26.13.1`). Specifically:

* The **compiler-level** floors (TypeScript 5.2 for `using`, and the rest) rest on the cited
  release notes. This host has no `tsc`, and Node's stripper erases the annotations without
  checking them, so *nothing* about the type-level content of the examples was verified here.
* The **lint-level** citation for `typescript#11#3` (`no-floating-promises`) is a lint claim about a
  tool this host does not have. The runtime behaviour the description states was executed; the
  claim that a linter *would* flag the floating promise was not run.
* The **runtime** floors for the Node surfaces the examples use (`Symbol.dispose`,
  `t.mock.method`, `timingSafeEqual`) were exercised on this host, but only at version 26.13.1 —
  the floor itself is still the guide's word.

I could not re-verify the floors against an online guide from this host: the search surface
returned

```
Error: DeepSeek search has no API key for "DEEPSEEK_API_KEY"; store it through the credentials service (the web Models page writes it), export it in the launching environment, or set a literal "apiKey" in the web-search-deepseek config; a conversation using a DeepSeek Account model searches with the account sign-in instead
```

so the floors are reported as the guide's word, unre-checked.

## 10. Shape observations (not verdicts)

1. **`typescript#7#1` (`write`)** — the description says *"Push a readiness line to `file`; the log
   is empty when the call returns."* Both clauses are true, but the first is not observable by a
   caller: the `using` disposal empties the buffer before the call returns, so the pushed line is
   gone by the time anyone can look. If the example is meant to demonstrate a readiness line that
   the caller can read, the two clauses pull against each other.
2. **`typescript#7#1` (`Log`)** — the disposal **replaces** the array (`this.lines = []`) rather
   than truncating it, so a caller holding a reference to the old array keeps the old contents.
   The description says "cleared"; the observable `file.lines` is cleared.
3. **`typescript#12#2`** — `logReplaced` is the `Promise` that `test()` returns, not the test
   object; "The registered test" names the registration, which is what the example demonstrates.
   Also, `t.mock.method(console, 'log', …)` replaces the method on the shared `console` object
   for the whole process for the duration of the test, not only for the test's own frame.
4. **`typescript#15#1` (`Port`)** — the type is erased at runtime; see the caveat in §6.
5. **`typescript#11#3`** — the description covers a rejection; a synchronous throw inside `load`
   propagates (§4).

## 11. The corpus was not touched

`git status --porcelain` in `D:\project\dsh-plugins\dsh-swarm-workflow`, captured **after** this
lane wrote its report:

```
 M .agents/ledger.md
 M skills/swarm-engineering/languages/go.md
 M skills/swarm-engineering/languages/python.md
 M skills/swarm-engineering/languages/rust.md
 M skills/swarm-engineering/languages/typescript.md
 M test/craft-examples.test.mjs
?? .agents/reports/g8-code-health-effectiveness.md
?? .agents/reports/g8-lane-p.md
?? .agents/reports/g8-lane-q.md
?? .agents/reports/g8-oracle.md
?? .agents/reports/g9-example-descriptions.md
?? .agents/reports/g9-example-go.md
?? .agents/reports/g9-example-python.md
?? .agents/reports/g9-example-rust.md
?? .agents/reports/g9-example-typescript-verification.md
?? .agents/reports/g9-example-typescript.md
?? .agents/reports/g9-sample-arm.md
?? .agents/requirements/g8-code-health-effectiveness.md
?? .agents/requirements/g9-example-descriptions.md
```

The only entry this lane adds is `?? .agents/reports/g9-example-typescript-verification.md` — this
file, inside the untracked `.agents/` tree. The modified `skills/swarm-engineering/languages/*.md`
and `test/craft-examples.test.mjs` entries are **other lanes'** work (task-45's descriptions, the
Python/Go/Rust lanes' descriptions, and the coordinator's gate change); this lane edited none of
them. `git diff --numstat -- skills/swarm-engineering/languages/typescript.md` reads `9  1`, which
is exactly the diff task-45 recorded in its own report §5 — the language file is in task-45's
state, not mine.

No git write command was run: no commit, no add, no checkout, no stash, no reset. The probes were
written to `D:\project\g9\ts-probes\`, outside the repository, and appear nowhere in `git status`.

## 12. Failures and corrections, with the exact messages

* **The first run of `p11-refresh.ts` measured nothing useful.** It printed
  `console.error calls made: 0` and `logged value: undefined`, while the rejection was printed to
  stderr by the *real* `console.error`:

  ```
  [stderr]
  Error: boom
      at file:///D:/project/g9/ts-probes/p11-refresh.ts:31:32
  ```

  The cause was in the probe, not in the example: the interceptor was restored before the
  rejection had settled, so it never captured the call. The probe was corrected to keep the
  interceptor installed until the rejection settles, and the corrected run is the one quoted in §4.
* **The web search failed** with the message quoted in §9. No floor was re-verified against an
  online guide.
* Nothing else failed. All six probes exit 0.

## 13. What was not covered

* **The type-level content of the examples** — the annotations, the `export type`, and the type
  errors the examples might carry. Node's stripper erases them and this host has no `tsc`, so a
  type-level claim in any of these examples would be unverified. No description in this file makes
  one, so no verdict here depends on it.
* **The version floors** in the meta lines (§9) — the guide's word, un-re-verified (search failed).
* **The lint-level claim** behind `typescript#11#3`'s citation (`no-floating-promises`) — no
  eslint on this host.
* **The other five languages' descriptions.** The Python lane's `TaskGroup` claim was falsified by
  a probe; this lane says nothing about the Java, Go, Rust or Python descriptions, and the
  "no toolchain" correction of Amendment 2 does not by itself mean the other languages are
  correct — it means only that their claims are unverified until someone runs them.
* **The `typescript#12#2` deviation** — the local `const logReplaced =` binding task-45 declared.
  This lane verified the *behaviour* the description states; it did not re-litigate whether the
  binding should be there, and it did not run the gate (`test/craft-examples.test.mjs`), which
  belongs to the coordinator.
* **Concurrency semantics of the mock** — whether a concurrently running test would see the
  replaced `console.log` was not probed (the probes run one test at a time).
* **The rest of `D:\project`** — untouched.

## Conclusion

The six TypeScript descriptions are **true on this host**: `typescript#6#2`, both `typescript#7#1`
descriptions, `typescript#11#3`, `typescript#12#2`, both `typescript#15#1` descriptions and
`typescript#18#3` all hold, each settled by a probe that ran the behaviour on Node v26.13.1 with
`process.features.typescript = strip`. No description was falsified, and none was passed on the
strength of a document. The round's standing claim — *"a description that is never executed is a
description nobody checked"* — cuts the other way for this file: these six were executed, and they
survived. The five items in §10 are shape observations for task-45 and for the lead, not defects.
The corpus was not edited, no git write command was run, and the only file this lane wrote inside
the repository is this report.
