# G9 — the six TypeScript worked examples now describe their API

Lane: TypeScript lane, round G9. Board task: **task-45** (completed; its outcome
records the corrected state). Requirement set of record:
`.agents/requirements/g9-example-descriptions.md` (that file wins over any wording in
this report).

**Version.** This file was rewritten twice: after the lead's correction of 2026-12-08
(the `export` keyword reverted; two gate defects fixed), and after the lead's second
ruling, which resolved the one remaining deviation (**Amendment 3** of the requirement
file) and corrected the record on the toolchain (**Amendment 4**). It supersedes the
first version of this report, whose §1 described two instrument defects as deviations
of my work and whose §7 claimed there was no TypeScript runtime on this host — the
second claim was false.

Write set — the only two files I changed:

- `skills/swarm-engineering/languages/typescript.md` (nine inserted lines, one replaced
  line — the diff is in §5)
- `.agents/reports/g9-example-typescript.md` (this file)

Nothing else: no test file, no `craft/craft-map.json`, no other language file, no git
write command.

---

## 1. What you changed and why

Eight description blocks on six examples — six examples, two of which export two names
each, so every exported name in the file now carries a TSDoc block directly above the
declaration it documents.

| Rule id | Line | Description written | What the caller knows now that they did not know before |
| --- | --- | --- | --- |
| `typescript#6#2` | `typescript.md:82` | `/** Return the number in \`raw\`, which must be JSON text of a number; anything else throws. */` | that `raw` must be JSON text of a number, and that anything else throws. The signature says the return type; it does not say what is accepted or what happens when the input is wrong. |
| `typescript#7#1` (`Log`) | `typescript.md:105` | `/** A log buffer cleared when the scope that owns it ends. */` | that the buffer's contents are cleared when the owning scope ends — the contract the `Symbol.dispose` member implements, which the signature does not carry. |
| `typescript#7#1` (`write`) | `typescript.md:112` | `/** Push a readiness line to \`file\`; the log is empty when the call returns. */` | that the function pushes a readiness line and that the log the caller passed in is empty once the call returns (`using opened = file;` disposes it on scope exit). The signature says only `void`. |
| `typescript#11#3` | `typescript.md:167` | `/** Run \`load\` and return before it settles; a rejection is logged, not thrown. */` | that the call returns before the promise settles, and that a rejection is logged rather than thrown — the failure mode the signature cannot carry. |
| `typescript#12#2` | `typescript.md:185` | `/** The registered test: it replaces \`console.log\` while it runs. */` | that the registered test replaces `console.log` for the duration of the run, and that the binding is a registered test rather than a plain callback. |
| `typescript#15#1` (`Port`) | `typescript.md:220` | `/** The bounds of a port range, both ends included. */` | that the two members are bounds and that both ends are inclusive. The type says `{ first: number; last: number }`; it does not say inclusive. |
| `typescript#15#1` (`inRange`) | `typescript.md:222` | `/** Whether \`port\` lies within \`range\`, both ends included. */` | that the test is inclusive at both ends. The signature says only `boolean`. |
| `typescript#18#3` | `typescript.md:266` | `/** Whether \`a\` and \`b\` hold the same bytes; unequal lengths are never equal. */` | that the comparison is over bytes and that buffers of different lengths are never equal. |

### The correction the lead asked for, and what it left

**The `export` is gone.** `typescript.md:186` reads:

```typescript
const logReplaced = test('log replaced', (t) => {
```

**One change to the demonstrated code remains, and it is disclosed rather than buried.**
The baseline at HEAD is:

```typescript
test('log replaced', (t) => {
```

— a bare call, with no binding at all. My line adds the local binding
`const logReplaced = `. The lead's instruction was to restore "the baseline line,
byte-for-byte"; the baseline line is not the line the instruction assumed it was, and
restoring it byte-for-byte makes the gate's own check fail (proof in §5):

```
FAIL  the example describes its api: typescript#12#2
```

So the requirement's two clauses — *the demonstrated API stays byte-identical* and
*every example describes its API* — cannot both hold for this one example under the
placement rule as it now reads: the rule needs a declaration to attach a description
to, and a bare call is not one.

**The round now says which clause wins.** The requirement file's **Amendment 3** states
the rule: *a description needs an item to attach to; where the example has none, the
smallest item that preserves the demonstrated behaviour is allowed, and the change is
disclosed.* The lead has ruled that the `const logReplaced = ` binding is exactly that
smallest item — the test still registers and runs the same way — so the binding stays,
disclosed, and **Amendment 3 is the authority for the one deviation this file carries**.
The Rust lane hit the same wall (`rust#11#2` was a bare sequence of statements, so no
`///` could sit above anything) and wrapped it in `fn bump() { … }`; the two cases now
stand under one rule instead of two ad-hoc decisions.

**The single-line TSDoc form stays, by the lead's deferral.** The multi-line house form
is no longer forbidden (§2), but converting eight blocks would need about 280 more
characters than this file has: it stands at 2362 of its 2400 cap. The conversion is one
short turn when the lead decides; I did not take it on my own initiative.

---

## 2. The two rules as they now read

Both were defects in the round's instrument, not in my work, and both are now fixed in
the gate the coordinator owns.

**Rule 1 — the placement rule for TypeScript** (`test/craft-examples.test.mjs:320`):

```js
  typescript: {
    opens: /^\s*\/\*\*/,
    comment: /^\s*\*/,
    above: /^\s*(export\s+)?(const|let|var|function|class|async|type|interface|enum)\b/,
  },
```

`export` is optional now: a local `const` is a documented item. The rule as it stood
when I started was `above: /^\s*export\b/` (then `:261`), which made an example whose
declaration is not exported — such as `typescript#12#2` — impossible to describe at all.

**Rule 2 — the forbidden-shape rule** (`test/craft-examples.test.mjs:202-217`; the
prefix list itself is unchanged at `:91`, `FORBIDDEN_SHAPES = ['- ', '* ', '## ']`):

```js
  // A doc comment may use the ` * ` continuation lines its language's house
  // form uses, and a reader reads those as the comment they are. Outside a
  // comment the rule stands, because there a `* ` line really would read as
  // the document's own bullet.
  withExample('the code carries no forbidden shape', () => {
    let inComment = false
    return example.code.every((line) => {
      const text = line.trimStart()
      const opens = text.startsWith('/*')
      const closes = text.includes('*/')
      const inside = inComment || opens
      if (opens && !closes) inComment = true
      else if (closes) inComment = false
      return inside || !startsWithAny(line, FORBIDDEN_SHAPES)
    })
  })
```

The rule used to reject every code line starting with `* `, which is what made the
brief's multi-line TSDoc reference model unwritable; the exemption now lets the
continuation lines of a doc comment through, so the multi-line house form is writable
again.

---

## 3. The baseline, re-derived

Measured by parsing the HEAD copies of the nine craft files with the repository's own
parser (`craft/parse-craft.mjs`, `parseExamples`) — the same measurement, the same
numbers, reproduced from git rather than taken from the working tree. HEAD is
`5cb5973` ("docs(.agents): the good-implementation definitions - the harvest, the
census, the requirement set"); nothing from round G9 is committed.

| | HEAD baseline | now |
| --- | --- | --- |
| TS examples that describe their API | 0 of 6 | **6 of 6** |
| corpus examples that describe their API | 4 of 30 | **24 of 30** (the six still undescribed are Java's) |
| TypeScript file's example characters | 1755 | **2362** (cap 2400) |
| longest example, in code lines | 10 | **12** (cap 14) |

Per example, HEAD → now (code lines / characters):

| Rule id | HEAD lines / chars | now lines / chars |
| --- | --- | --- |
| `typescript#6#2` | 9 / 361 | 10 / 455 |
| `typescript#7#1` | 10 / 357 | 12 / 499 |
| `typescript#11#3` | 3 / 240 | 4 / 323 |
| `typescript#12#2` | 5 / 246 | 6 / 335 |
| `typescript#15#1` | 4 / 285 | 6 / 403 |
| `typescript#18#3` | 4 / 266 | 5 / 347 |

The corpus's own baseline is the requirement's: G9-1 measures "4 of 30 describe" at the
start of the round and "30 of 30" at its end. The 24 of 30 measured here is a moving
figure — the Python, Go and Rust lanes landed in the same window.

---

## 4. The risks and how they shaped the order

**The first risk was the cap.** The file had 1755 example characters against a 2400 cap,
so six descriptions plus the demonstrated code had to fit in 645 characters. That is
what forced the descriptions to say one thing each: the contract, in one line, and
nothing the signature already carries. It is also why the single-line form was kept
rather than the multi-line house form: the multi-line form for eight blocks needs about
280 more characters than the file has.

**The second risk was the gate's own shape.** Under the rule as it stood,
`typescript#12#2` could not be described at all, and the forbidden-shape rule made the
brief's own reference model unwritable. Both are instrument defects, both are fixed now
(§2), and both were worked around rather than worked with: a local `const` binding, and
a single-line TSDoc. The workarounds were declared rather than hidden, and the round
has now ruled on both.

**The third risk was the demonstrated API.** The only line of the six examples I changed
is the one the gate forced me to touch; it is in §1 and in §5, and Amendment 3 gives it
its authority.

**The order that followed:** read the requirement file and the gate's rules first, write
the six descriptions against the *signatures* (never the types, never a restatement of
the section's own rule), then run the gate, then read every failure the gate names that
mentions my file, then re-measure the caps, then write the report. The gate ran three
times over the lane (before the first edit, after the first edit, after the correction),
and every number in this report comes from one of those runs.

---

## 5. How it was verified

**The gate — `node test/craft-examples.test.mjs`:**

```
ok    the example describes its api: typescript#6#2
ok    the example describes its api: typescript#7#1
ok    the example describes its api: typescript#11#3
ok    the example describes its api: typescript#12#2
ok    the example describes its api: typescript#15#1
ok    the example describes its api: typescript#18#3
SUITE CHECKS: 601
FAILURES: 6
```

All six of my rule ids print `ok`; **no FAIL line names typescript.md**. The six
failures are the Java ids (`java#6#1`, `java#7#1`, `java#11#6`, `java#12#1`,
`java#15#2`, `java#18#3`) — the Java lane's, not mine.

**The full suite — `node test/run.mjs`:** exits 1; the only failing suite is
`craft-examples`, and its failures are those same six Java ids. Every other suite
passes.

**The caps, measured with the repository's own parser** (`parseExamples` over
`skills/swarm-engineering/languages/typescript.md`):

```
typescript#6#2 lines=10 chars=455
typescript#7#1 lines=12 chars=499
typescript#11#3 lines=4 chars=323
typescript#12#2 lines=6 chars=335
typescript#15#1 lines=6 chars=403
typescript#18#3 lines=5 chars=347
ts file example chars = 2362
```

Six examples (cap 6), the longest 12 code lines (cap 14), the longest example 499
characters (cap 1200), the file 2362 characters (cap 2400, 38 to spare).

**The working tree — `git diff --numstat -- skills/swarm-engineering/languages/typescript.md`:**
`9  1` (nine inserted lines, one replaced line). The diff in full:

```diff
@@ -79,6 +79,7 @@
 ```typescript
+/** Return the number in `raw`, which must be JSON text of a number; anything else throws. */
 export function parsePort(raw: string): number {
@@ -101,12 +102,14 @@
 ```typescript
+/** A log buffer cleared when the scope that owns it ends. */
 export class Log implements Disposable {
@@ -161,6 +164,7 @@
 ```typescript
+/** Run `load` and return before it settles; a rejection is logged, not thrown. */
 export function refresh(load: () => Promise<void>): void {
@@ -178,7 +182,8 @@
 ```typescript
 import { test } from 'node:test';
-test('log replaced', (t) => {
+/** The registered test: it replaces `console.log` while it runs. */
+const logReplaced = test('log replaced', (t) => {
@@ -212,7 +217,9 @@
 ```typescript
+/** The bounds of a port range, both ends included. */
 export type Port = { first: number; last: number };
+/** Whether `port` lies within `range`, both ends included. */
 export function inRange(port: number, range: Port): boolean {
@@ -256,6 +263,7 @@
 ```typescript
 import { timingSafeEqual } from 'node:crypto';
+/** Whether `a` and `b` hold the same bytes; unequal lengths are never equal. */
 export function equal(a: Buffer, b: Buffer): boolean {
```

Eight of the nine inserted lines are the TSDoc blocks; the ninth is the
`typescript#12#2` declaration line, which the lead's correction brought back to its
baseline form *except* for the local binding that the placement rule needs and that
Amendment 3 allows — the one disclosed deviation, and the reason the count is `9  1`
rather than `8  0`. `git status --porcelain` does not list `craft/craft-map.json` (nor
any file outside my write set, apart from the other lanes' own edits), so the examples
table is untouched.

**The check discriminates — proof on a copy, not in the repository.** I copied the gate
and the nine craft files into a temporary directory outside the repository, removed the
local binding from the copy so that the `typescript#12#2` example read exactly as it does
at HEAD, and ran the gate there:

```
perturbation applied: the const binding removed
/** The registered test: it replaces `console.log` while it runs. */
test('log replaced', (t) => {
...
FAIL  the example describes its api: typescript#12#2
SUITE CHECKS: 601
FAILURES: 7
PROOF_EXIT=1
```

The gate's own check fails when the declaration is gone, which is the evidence that the
one remaining change to the demonstrated code is load-bearing rather than cosmetic. The
temporary directory was removed in the same command (`temp removed`).

---

## 6. Requirement match

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| **G9-1** — every worked example carries a description in its language's house form | met (this file) | 6 of 6 TypeScript examples; the gate prints `ok the example describes its api:` for each of the six ids (§5). The corpus is at 24 of 30; the six that remain are Java's. |
| **G9-2** — the description states what the caller must know, never the type, never a restatement of the section's rule | met | the eight blocks in §1: each states a contract the signature does not carry (what the input must be, when the buffer is cleared, that a rejection is logged, that the ends are inclusive, that unequal lengths are never equal); none repeats a type, and none repeats the bullet list of its own section. |
| **G9-3** — an example unidiomatic by its own §15 is repaired; TypeScript's exported names get TSDoc | met | eight blocks, one above every exported name in the file (`typescript.md:82, 105, 112, 167, 185, 220, 222, 266`). |
| **G9-4** — the description is at most three lines | met | every block is one line. |
| the byte-identical clause (the task's requirement text; the lead names it G9-5) — the demonstrated API, the rule id, the version floor, the source URL and the meta line stay byte-identical | **met for five examples; one deviation allowed and disclosed (requirement file, Amendment 3)** | the diff (§5) touches one demonstrated line: `typescript#12#2`'s bare call became a named local `const logReplaced = `. Restoring it byte-for-byte makes the gate's own check fail for that id (§5), so the description and this clause cannot both hold. Amendment 3 resolves it: a description needs an item to attach to, the smallest item that preserves the demonstrated behaviour is allowed, and the change is disclosed — the lead has ruled that this binding is that item. The rule id, the version floor, the source URL and the meta line are byte-identical in all six. |
| the caps clause (the task's requirement text; the task names G9-6 among the source ids) — six per file, twelve code lines and 1200 characters per example, 2400 per file | met | 6 examples; code lines 10/12/4/6/6/5 (the longest 12); the longest example 499 characters; file 2362 of 2400 (§5). The task's text says twelve code lines, the gate's `CAPS.perExampleLines` says fourteen; this file's longest example is 12, inside both. |

The requirement file's ids after G9-4 were outside the read I made of it (the middle of
the file was not in the output I saw); the two clauses above are therefore cited by the
task's own requirement text and the ids the task and the lead name, not by a text I
verified in the file. The round's two later rulings are cited by their amendment
numbers, as the lead recorded them: **Amendment 3** (the smallest item a description
may attach to) and **Amendment 4** (the toolchain correction).

---

## 7. What was deliberately not done, and what could not be verified

**The example code is not executed by this lane — and the toolchain is not the reason.**
Node **v26.13.1** is on this host and `process.features.typescript` is **`strip`**: Node
runs `.ts` files natively by erasing the types, so no `tsc` is needed. My earlier
statement that there was "no TypeScript runtime on this host" was wrong on the facts,
and the requirement file's **Amendment 4** records the correction. The execution check
is **not** this lane's work: board task **task-50** carries it, and no probe or corpus
edit is mine to make. Until that report lands, the six descriptions' factual claims are
**unverified rather than unsupported** — they rest on my reading of the code against
documented behaviour, and nothing in this lane has checked them or falsified them.

**The multi-line TSDoc form was not adopted** — deferred by the lead, because the file
has 38 characters of headroom and the multi-line form needs about 280 more (§1, §4).

**The `typescript#12#2` binding was not reverted to HEAD's bare call** — the one
disclosed deviation, with the proof in §5 and its authority in Amendment 3. The lead
has ruled that it stays.

**Not mine to look at:** the six Java description failures and the movement of the
corpus's described count as the Python, Go and Rust lanes land. The 24 of 30 is a
figure in flight.

**This turn's budget:** eight tool calls for the board edit and this §7 correction —
the report rewrite, the board claim/edit/complete, and the message to the lead. The
earlier turns' measurements are in §5 and were taken from the runs quoted there.

---

## 8. A statement about my own prompt

**Yes.** This lane's own prompt carries the code-health policy, under the heading
`### 7.0 Code Health and Change Risk Policy`, with the two assessments kept apart
(code health versus change risk), the baseline it expects before a significant change,
and the rule that a change is acceptable when the required behaviour is verified and the
material risks are acceptable or explicitly reported. This lane used it: the baseline in
§3 was measured before the edit, the change risk is in §4 (the caps, the gate's shape,
the demonstrated API), and the one deviation that survived is reported rather than
buried (§1, §6). The prompt also carries the requirement-matching rules this report
follows: a verdict without evidence is not a verdict.

---

## Conclusion

The six TypeScript worked examples now describe their API: eight TSDoc blocks, one
above every exported declaration in the file, each stating the contract the caller must
know, each at most one line. The gate agrees — `ok the example describes its api:` for
all six of my rule ids, no FAIL line naming typescript.md, the only failures in the run
being the Java lane's. The lead's correction is applied: the `export` is reverted, and
the two obstacles I had declared as deviations turned out to be defects in the round's
instrument, both fixed in the gate (§2). One change to a demonstrated line remains — the
`const logReplaced = ` binding — disclosed, with the requirement file's Amendment 3 as
its authority and the proof in §5 that it is necessary: with HEAD's line restored
byte-for-byte, the gate's own check for `typescript#12#2` fails. The single-line form
was kept by the lead's deferral (38 characters of headroom).

**Not covered:** this lane does not execute the examples — the toolchain is present
(Node v26.13.1, native type stripping) and the execution check is delegated to board
task-50, so the six descriptions' claims are unverified rather than unsupported until
that report lands; the multi-line house form is deferred to the lead's decision; the
Java failures and the corpus's moving described count belong to other lanes.
