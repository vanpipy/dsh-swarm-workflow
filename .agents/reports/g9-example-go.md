# G9 — the six Go worked examples describe their API

Lane: the Go lane of round G9. Board task: **`task-44`** (claimed at revision 1, completed at
revision 2). Requirement set of record: `.agents/requirements/g9-example-descriptions.md`
(G9-1, G9-2, G9-3, G9-4, G9-5, G9-6). Brief: `D:\project\g9\brief-go.md`.

Write set — two files, and only these two:

* `skills/swarm-engineering/languages/go.md` — **+8 lines, 0 removed** (`git diff --stat`:
  `1 file changed, 8 insertions(+)`).
* this report.

Nothing else in the repository was written. No git write command was run (no add, commit,
checkout, restore).

---

## 1. What you changed and why

One description per example, in Go's house form: a `//` doc comment directly above the item it
documents, starting with that item's name, a one-sentence summary and — only where the caller
genuinely needs one — one contract line. No type in prose, no doctest, no rule restatement, no
second example.

| rule id | the description now above the item | what the caller now knows that they did not know before |
| --- | --- | --- |
| `go#6#2` | `// parsePort returns the port number in text.`<br>`// A text that is not a number yields an error wrapping the conversion failure.` | what the call yields for a valid text, and that a text that is not a number comes back as an error that **carries the conversion cause** — so the caller can match the cause instead of comparing the message. Before, the signature alone said only that an error was possible. |
| `go#7#1` | `// fileSize returns the size in bytes of the named file.`<br>`// The file is closed on the way out; a missing or unreadable file returns an error.` | that the number is the file's size **in bytes**, that the file is already closed by the time the caller regains control (no leak to reason about), and that a missing or unreadable file arrives as an error rather than a zero. |
| `go#11#7` | `// runAll runs each task in its own goroutine and returns when they all finish.`<br>`// A panic in any task takes the whole process down.` | that the tasks run **concurrently** and that the call blocks until all of them finish, and — a failure mode the signature hides completely — that a panic inside any task takes the whole process down. |
| `go#12#4` | `// TestWrite writes a byte into a file in a temporary directory.`<br>`// The directory is removed when the test ends; a failed write fails the test.` | that the test writes into a directory it does not own, that **nothing is left behind** afterwards (the caller needs no cleanup), and that a failed write fails the test instead of passing quietly. |
| `go#15#3` | **unchanged** — already `// Config holds the settings read from the configuration file.` | — already in house form; left byte-identical. |
| `go#18#1` | **unchanged** — already `// NewToken returns a random token with at least 128 bits of randomness.` | — already in house form; left byte-identical. |

Nothing else moved: no example added, removed, moved or reordered; no rule id, floor, source or
meta line touched; no section text changed; the demonstrated code is byte-identical (the diff is
eight added comment lines and nothing else).

---

## 2. The baseline you gathered before you changed anything

### 2.1 The gate, before any edit

```
> node test/craft-examples.test.mjs
FAIL  the example describes its api: python#6#1
FAIL  the example describes its api: python#7#3
FAIL  the example describes its api: python#11#5
FAIL  the example describes its api: python#12#2
ok    the example describes its api: python#15#3
FAIL  the example describes its api: python#18#2
FAIL  the example describes its api: java#6#1
FAIL  the example describes its api: java#7#1
FAIL  the example describes its api: java#11#6
FAIL  the example describes its api: java#12#1
FAIL  the example describes its api: java#15#2
FAIL  the example describes its api: java#18#3
FAIL  the example describes its api: go#6#2
FAIL  the example describes its api: go#7#1
FAIL  the example describes its api: go#11#7
FAIL  the example describes its api: go#12#4
ok    the example describes its api: go#15#3
ok    the example describes its api: go#18#1
FAIL  the example describes its api: typescript#6#2
FAIL  the example describes its api: typescript#7#1
FAIL  the example describes its api: typescript#11#3
FAIL  the example describes its api: typescript#12#2
FAIL  the example describes its api: typescript#15#1
FAIL  the example describes its api: typescript#18#3
FAIL  the example describes its api: rust#6#2
FAIL  the example describes its api: rust#7#1
FAIL  the example describes its api: rust#11#2
FAIL  the example describes its api: rust#12#2
ok    the example describes its api: rust#15#3
FAIL  the example describes its api: rust#18#3
SUITE CHECKS: 601
FAILURES: 26

[exit code: 1]
```

**26 corpus-wide failures, four of them mine** (`go#6#2`, `go#7#1`, `go#11#7`, `go#12#4`). The
four that pass corpus-wide are the reference models, as the requirement set says
(`.agents/requirements/g9-example-descriptions.md:23-26`).

### 2.2 The measured shape of my six examples, before any edit

Measured with the repository's own parser (`craft/parse-craft.mjs`, `parseExamples`) and the
gate's own `blockOf` (meta line + fence + code + fence), from a scratch script outside the
repository (`%TEMP%\g9-go-metrics.mjs`):

```
go#6#2  sec=6  codeLines=7   blockChars=293  docComment=false  firstCode="func parsePort(text string) (int, error) {"
go#7#1  sec=7  codeLines=12  blockChars=329  docComment=false  firstCode="func fileSize(name string) (int64, error) {"
go#11#7 sec=11 codeLines=12  blockChars=315  docComment=false  firstCode="func runAll(tasks []func()) {"
go#12#4 sec=12 codeLines=12  blockChars=360  docComment=false  firstCode="func TestWrite(t *testing.T) {"
go#15#3 sec=15 codeLines=4   blockChars=211  docComment=true   firstCode="// Config holds the settings read from the configuration file."
go#18#1 sec=18 codeLines=4   blockChars=212  docComment=true   firstCode="// NewToken returns a random token with at least 128 bits of randomness."
SUMMARY examples=6 described=2 fileChars=1720
```

The gate's caps, read from `test/craft-examples.test.mjs:65-70`: `perFile: 6`,
`perExampleLines: 14`, `perExampleChars: 1200`, `perFileChars: 2400`. The gate's own comment
(`:54-64`) records the two caps that moved on 2026-12-08: the per-file character cap
1800 → 2400 and the per-example **line cap 12 → 14**, the latter because "the three longest Go
examples (12 lines) plus a two-line doc comment both reach 14".

That comment is the fact that shaped everything below.

---

## 3. What you saw as risky or uncertain, and how that shaped the order of your work

**Risk 1 — the line cap decided the length of the prose before the prose existed.** Three of my
six examples (`go#7#1`, `go#11#7`, `go#12#4`) already stood at 12 code lines, and the gate
counts the doc comment inside the fence (`example.code`), so a **three-line** description would
make them 15 lines — over the cap of 14, and a FAIL on the check named
`the example stays inside the line cap`. So the measurement came first and the writing second:
I sized each description to the room the cap left (2 lines for the three long examples, room for
up to 3 in `go#6#2`), rather than writing prose and then trimming it. A description that had to
be cut to fit would have ended mid-thought; sizing first avoided that.

**Risk 2 — the documents disagree about the cap, and the machine won.** The board task's
description (`task-44`) says "twelve code lines and 1200 characters per example, 2400 characters
per file", and the requirement file says the same at G9-6
(`.agents/requirements/g9-example-descriptions.md:63-64`: "The per-example caps (12 lines, 1200
characters) and the six-per-file cap do not move"). The brief's A4 says 14, and the gate says
14. I followed the gate and the brief — the gate is the machine truth and the two documents are
stale on this one number. **This is reported, not silently resolved**: the requirement file and
the board task should be corrected to 14, or the gate's cap moved back to 12 and the three
longest Go examples left undescribed. Same for the description length: the board task says "at
most two lines", the brief's A2 and G9-4 say "at most three lines" — I wrote two lines, which
satisfies every reading.

**Risk 3 — three of my wordings are judgement calls, and I state them rather than hide them.**
* `go#7#1` says "the size **in bytes**". G9-2 forbids the type in prose; "int64" is the type
  and it is not written; "bytes" is the unit the number counts, which the signature cannot carry.
  If the round's reading is stricter than mine, that word is the one to cut.
* `go#7#1` says "The file is closed on the way out". §7's rule is about *where to place* the
  defer; my line states what the caller can rely on afterwards, not where to put the defer.
* `go#6#2` says "an error wrapping the conversion failure". §6's rule is the `fmt.Errorf(...%w)`
  chain; my line states what the caller gets (an error that carries the cause), and it does not
  name `errors.Is`/`errors.As`, which §6's third bullet owns.

  **Ruled on by the coordinator: all three stand exactly as written — no change.** The rulings
  and their reasons are recorded in §9.

**Risk 4 — the full suite rewrites craft files temporarily.** `test/skill-stamp.test.mjs` prints
"the re-registered craft file is the edited file body, byte for byte", i.e. it edits the craft
files while it runs. I re-measured `go.md` **after** `node test/run.mjs` finished, and the
metrics and the diff were exactly what I had left (8 insertions, no other change) — so the
stamp test restored the file and my edit survived it.

---

## 4. How you organised the work

1. **Read the contract first**: the brief in full, then the requirement set of record, then the
   board task — three descriptions of the same requirement, and they do not agree on every
   number (see Risk 2). I took the brief and the gate as the binding pair and reported the
   disagreement.
2. **Read the target list only**: `go.md` in full (the six examples, §15's rule, the two
   reference models), `shared.md` §3.12 via grep (`shared.md:237-241`: "A comment explains why;
   the code says what." / "A docstring says what the caller must know: the contract, the
   arguments, the return value, the failure modes."), the gate in full (the fifth check and the
   caps), the requirement set. The frozen target list was read; nothing outside it was read.
3. **Measured before writing** (the script above) so the prose length was decided by the cap.
4. **Wrote the four missing descriptions, one edit per example, sequentially** — the file is
   shared with four other lanes, and one edit per call keeps each write anchored on a known
   file version rather than on a parallel batch.
5. **Left `go#15#3` and `go#18#1` byte-identical.** They are already house form; G9-1 asks for
   a description, not for a rewrite.
6. **Measured again, ran the gate, ran the whole suite, re-measured once more** so the numbers
   in §6 are measured rather than asserted.

---

## 5. How you verified

### 5.1 The gate — my six rule ids, all green

```
> node test/craft-examples.test.mjs
...
ok    the example describes its api: go#6#2
ok    the example describes its api: go#7#1
ok    the example describes its api: go#11#7
ok    the example describes its api: go#12#4
ok    the example describes its api: go#15#3
ok    the example describes its api: go#18#1
...
SUITE CHECKS: 601
FAILURES: 22

[exit code: 1]
```

**All six of my rule ids print `ok` and no FAIL line names `go.md`.** The suite still exits 1
because the other four language lanes' 22 examples have not landed yet — expected, and not mine
to fix (26 → 22 failures; exactly my four disappeared).

### 5.2 The measured shape after the edit

```
go#6#2  sec=6  codeLines=9   blockChars=419  docComment=true
go#7#1  sec=7  codeLines=14  blockChars=471  docComment=true
go#11#7 sec=11 codeLines=14  blockChars=448  docComment=true
go#12#4 sec=12 codeLines=14  blockChars=504  docComment=true
go#15#3 sec=15 codeLines=4   blockChars=211  docComment=true
go#18#1 sec=18 codeLines=4   blockChars=212  docComment=true
SUMMARY examples=6 described=6 fileChars=2265
```

### 5.3 The whole suite

```
> node test/run.mjs
...
  craft-examples.test.mjs   601 checks
  15 test suites, 1518 checks executed

1 of 15 SUITE(S) FAILED (1518 checks executed)
[exit code: 1]
```

The one failing suite is `craft-examples.test.mjs`, and its 22 remaining failures are all
`the example describes its api` for **other languages** (python ×5, java ×6, typescript ×6,
rust ×5). No other suite failed, and no failure names `go.md`.

### 5.4 The diff — the whole change, and the working tree

```
> git diff --stat -- skills/swarm-engineering/languages/go.md
 skills/swarm-engineering/languages/go.md | 8 ++++++++
 1 file changed, 8 insertions(+)

> git diff -U0 -- skills/swarm-engineering/languages/go.md
@@ -84,0 +85,2 @@
+// parsePort returns the port number in text.
+// A text that is not a number yields an error wrapping the conversion failure.
@@ -105,0 +108,2 @@
+// fileSize returns the size in bytes of the named file.
+// The file is closed on the way out; a missing or unreadable file returns an error.
@@ -179,0 +184,2 @@
+// runAll runs each task in its own goroutine and returns when they all finish.
+// A panic in any task takes the whole process down.
@@ -204,0 +211,2 @@
+// TestWrite writes a byte into a file in a temporary directory.
+// The directory is removed when the test ends; a failed write fails the test.

> git status --porcelain
 M .agents/ledger.md
 M skills/swarm-engineering/languages/go.md
 M test/craft-examples.test.mjs
?? .agents/reports/g8-code-health-effectiveness.md
?? .agents/reports/g8-lane-p.md
?? .agents/reports/g8-lane-q.md
?? .agents/reports/g8-oracle.md
?? .agents/reports/g9-example-descriptions.md
?? .agents/requirements/g8-code-health-effectiveness.md
?? .agents/requirements/g9-example-descriptions.md
```

`go.md` is the only craft file in that list: `test/craft-examples.test.mjs` is the coordinator's,
`.agents/ledger.md` is the round's, and the untracked `.agents/` artefacts are other lanes' and the
round's. `craft/craft-map.json` is **not** modified — the map's `examples` key is unchanged, as
G9-5 requires.

---

## 6. A before/after comparison with numbers

| measure | before | after | cap |
| --- | --- | --- | --- |
| examples in `go.md` | 6 | **6** | 6 (`perFile`) |
| examples that describe their API | **2** | **6** | 6 wanted (G9-1) |
| `go.md` example characters (meta + fence + code) | **1 720** | **2 265** (+545) | 2 400 — **135 left, 94.4 % used** |
| corpus-wide `the example describes its api` failures | 26 | **22** | — |
| suite checks | 601 | 601 | — |

Per example:

| rule id | code lines before → after | block chars before → after | description added |
| --- | --- | --- | --- |
| `go#6#2` | 7 → **9** | 293 → **419** | 2 lines |
| `go#7#1` | 12 → **14** | 329 → **471** | 2 lines |
| `go#11#7` | 12 → **14** | 315 → **448** | 2 lines |
| `go#12#4` | 12 → **14** | 360 → **504** | 2 lines |
| `go#15#3` | 4 → **4** | 211 → **211** | none — already house form |
| `go#18#1` | 4 → **4** | 212 → **212** | none — already house form |

The three long examples land on **exactly 14 lines** — the cap, not over it. Every example is
far inside the 1 200-character per-example cap (the largest is 504).

---

## 7. What you deliberately did not do, and what you could not verify

**Deliberately not done**

* Did not touch `go#15#3` or `go#18#1`: already house form, so a change would be churn.
* Did not edit `craft/craft-map.json`, `test/craft-examples.test.mjs`, `craft/inject.mjs`, the
  ledger, the requirement set, or any other language file. Four lanes are editing the other
  language files in this tree at the same time.
* Did not run `.agents/tools/regenerate-examples.mjs` — it writes a coordinator-owned file. The
  map carries no code (`test/craft-examples.test.mjs:156-197` compares the map's
  rule/section/language/floor/source/file against the meta line; the code block is parsed from
  the file itself), so adding comment lines cannot change the `examples` key, and `git status`
  shows the map unmodified.
* Did not run a git write command of any kind.
* Did not fix the other 22 corpus failures — they belong to the four other language lanes.

**Could not verify**

* **There is no Go runtime on this host.** The code in the examples is not executed here, so
  nothing proves the samples compile or behave as described. My change is prose added above
  untouched code: the demonstrated API, the binding, the behaviour and the meta lines are
  byte-identical (the diff in §5.4 is the proof). The correctness of the *descriptions* rests
  on the cited sources — `shared.md` §3.12, `go.md` §15, and the brief's reference model — and
  on the reader.
* The gate proves shape, binding and caps. It cannot prove that a description is *true* or that
  it is not a rule restatement; the fifth check asks only that a `//` comment sits above the
  declaration (`test/craft-examples.test.mjs:256-279`). My judgement calls are listed in §3
  Risk 3 for a reviewer to rule on.
* I did not load the craft skills (`swarm-craft-go`, `swarm-craft-developer`). `swarm-craft-go`
  is registered from `go.md` itself, which I read in full — the skill delivers the same text —
  and the brief names the governing rules as `go.md` §15 and `shared.md` §3.12, both of which I
  read. The frozen target list did not include them and no rule I applied is outside what those
  two files say.
* I did not check the other lanes' examples, the round ledger, the injection path (G9-7), or the
  corpus growth cap (G9-9) — the round's, not this lane's.

---

## 8. The statement about your own prompt

**Yes.** My own prompt carried a section headed **"Code Health and Change Risk Policy"**, with
this text under it:

> "Code health informs implementation strategy, delegation, verification, and acceptance.
> It does not replace the task's functional requirements or justify unrelated refactoring."

and, further down, the same section's subsections — "7.1 Two Distinct Assessments", "7.2
Assessment Scope", "7.3 Baseline and Evidence", "7.4 Change Risk Assessment", "7.5 Strategy
Adaptation", "7.6 Post-Change Comparison", "7.7 Acceptance Principle" — plus the standing rule
that "**Code Health informs acceptance but does not replace the original acceptance
criteria.**"

How it applied here: the change is one file, eight added comment lines, no public interface, no
dependency, no shared state, no side effect; the change risk is **Low** and the code health of
the target is good (the file is a flat, uniform set of nineteen sections whose examples follow
one shape). The assessment therefore argued for a focused change with the project's own gate as
the verification, with no parallel work and no unrelated refactoring — which is what happened.
The one risk it made me look at hardest was the **behavioural safety** dimension: the three
examples at 12 lines sit one line under the cap, so a description of the wrong length turns a
green gate red. That is why the measurement came before the prose.

---

## 9. The lead's ruling on the three flagged wordings

§3 Risk 3 flagged three wordings and asked the coordinator to rule rather than let a lane guess.
The ruling came back: **all three stand exactly as they are written — change nothing.** The
question was asked and answered, not silently dropped, so it is recorded here in the report it
belongs to.

1. **"in bytes" (`go#7#1`) — allowed, kept.** The prohibition is on repeating the *declared
   type*; a unit is not a type name, and the unit of a returned number is part of the contract
   the caller must know.
2. **"The file is closed on the way out" (`go#7#1`) — allowed, kept.** It states a guarantee the
   caller may rely on (on Windows a still-open file cannot be removed), not where to place the
   `defer`; the placement is §7's rule, and the guarantee is this description's.
3. **"wrapping the conversion failure" (`go#6#2`) — allowed, kept — and the restraint is the
   right call.** It states the cause the caller gets; §6 owns the mechanism (`errors.Is`,
   `errors.As`, the sentinel). A description that named the mechanism would be a rule restatement
   — the thing this round exists to stop.

**Nothing in `go.md` changed as a result of the ruling.** The file is exactly as §5.4 shows —
`git diff --stat` = `1 file changed, 8 insertions(+)` — and the gate, re-run after the ruling,
still prints `ok` for all six of my rule ids:

```
ok    the example describes its api: go#6#2
ok    the example describes its api: go#7#1
ok    the example describes its api: go#11#7
ok    the example describes its api: go#12#4
ok    the example describes its api: go#15#3
ok    the example describes its api: go#18#1
SUITE CHECKS: 601
FAILURES: 6
[exit code: 1]
```

The corpus count has moved on since §5.1 was measured — 26 → 22 → 11 → **6** — because the other
language lanes have landed their examples; the check was run with an explicit scan and **no FAIL
line names `go.md`**, and the six remaining failures are the other languages' examples. The exit
code stays 1 for them, not for this lane.

**The stale cap number is closed at every copy, and the record says how.** The requirement file
`.agents/requirements/g9-example-descriptions.md:64` now carries the move ("per-example **line**
cap 12 → 14 (`test/craft-examples.test.mjs:65-70`, the measured reason at …)"), and a new section
"## The amendments to this file" (`:107`) records the correction, that this lane found it, and the
lesson; `Amendment 1 (after dispatch, on the Go lane's finding)` is at `:109`. That file is not in
this lane's write set, so the correction was the coordinator's to make and it has been made.

**The board task's own copy is closed too.** `task-44` at revision 4 reads "fourteen code lines
and 1200 characters per example, 2400 characters per file", and carries this lane's outcome
block, the lead's ruling on the three wordings and the amendment note. This lane read the board
copy at revision 3 — one revision before that edit landed — reported the still-open copy rather
than assuming it away, and the correction closed it. The gate says 14, the brief says 14, and
the file is inside the gate's caps, so the lane's work never depended on which copy was right.

---

## Verdict against the acceptance criteria

| criterion | verdict | evidence |
| --- | --- | --- |
| **A1** — all six describe their API in Go's house form, directly above the item, stating what the caller must know | **met** | §1; the gate prints `ok … go#6#2 / go#7#1 / go#11#7 / go#12#4 / go#15#3 / go#18#1`; the diff shows each comment immediately above its declaration. |
| **A2** — at most three lines; no doctest, no test output, no rule restatement, no type in prose | **met** (one judgement flagged) | every added description is exactly 2 lines; none contains a doctest or output; the type never appears in prose; the three borderline wordings are listed in §3 Risk 3 rather than hidden. |
| **A3** — the demonstrated API and the binding untouched; the meta line byte-identical | **met** | the diff (§5.4) is 8 inserted comment lines and nothing else; the gate's own meta-line checks (`the declaration and the meta line agree on the language / rule / floor / source`) pass for all six. |
| **A4** — inside the caps | **met** | 6 examples; longest 14 code lines (cap 14); longest example 504 chars (cap 1 200); file 2 265 chars (cap 2 400). |
| **A5** — the gate agrees | **met** | §5.1: six `ok` lines for my rule ids, no FAIL line names `go.md`. The suite's exit code is still 1 from the other lanes' 22 failures, as the brief anticipates. |
| **A6** — the report carries the eight elements | **met** | §§1-8 above. |

**Requirements cited:** `task-44` / G9-1, G9-2, G9-3, G9-4, G9-5, G9-6 — all **met** with the
evidence above.

**Not covered:** the other four language lanes' examples (6 remaining corpus failures at the last
run); the injection path (G9-7); the measurement arm (G9-8); the corpus growth cap (G9-9); the
runtime behaviour of the Go samples, which cannot be executed on this host. The stale "12 code
lines" wording (§3 Risk 2) is no longer open: it was reported to the coordinator and is now
corrected in both copies — the requirement file and the board task's own requirement line at
revision 4 (§9).
