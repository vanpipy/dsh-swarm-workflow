# G7 — The craft's worked-examples layer (lane report)

Round **G7** of `.agents/designs/plugin-global-design.md` (§4 G7, lines 494-512; §3.6,
lines 371-420). The requirement set of record is
`.agents/requirements/g7-worked-examples.md`; where it and the design disagree, the
requirement file wins. Host: DeepSeek Harness, Windows, Node only, the plugin ships
zero dependencies. While the round was built every change sat in the working tree,
as the Lead asked (m06737); the user lifted that constraint afterwards (m07687:
"thanks, commit and push pls") and the round is committed and pushed.

---

## 1. What was built, file by file

### `craft/parse-craft.mjs` (new, 280 lines)

The one parser the runtime and the gate share, so they cannot disagree about what a
fence is. Exports:

| export | shape |
| --- | --- |
| `EXAMPLE_LANGUAGES` | `['python', 'java', 'go', 'typescript', 'rust']` |
| `EXAMPLE_META` | `/^<!-- example: ([a-z]+)#(\d{1,2})#(\d{1,3}) floor:(\S+) source:(https:\/\/\S+) -->$/` — the one legal meta line, one space between the fields, one space after `<!--` and before `-->` |
| `parseFences(markdown)` | the fence blocks of a file |
| `parseExamples(markdown)` | `[{rule, language, section, ordinal, floor, source, tag, code[], meta, metaIndex, start, close}]` |
| `parseExampleAnomalies(markdown)` | the meta lines that are not in the legal form |
| `parseSections(markdown)` | `[{number, title, body, bullets:[{ordinal, text}], examples:[…]}]` |
| `stripExamples(markdown)` | the file without its example blocks |

Two decisions worth naming:

- **The fence rule is the toggle rule of the shipped splitter**
  (`test/method.test.mjs:919-941`): any line starting with ``` opens or closes a
  fence, the lines between are inside it, the opening fence line is not. A parser
  that closed a fence only on an empty info string would read the `python` tag as
  the end of the block.
- **The section body is the rule set.** `parseSections` removes each example block
  — the meta line, the fence and the code — together with the blank line that
  preceded it. So a card that carries §15 carries the four bullets and not the
  example; the example arrives only when it is asked for. The body of every other
  section is unchanged, byte for byte.

The bullet parser accepts the `*`, `-` and `+` markers; the ordinal is the 1-based
index of the bullet among its section's bullets, in file order, and a bullet that
runs onto a second line carries both lines.

### `craft/inject.mjs`

- `parseSections` is imported from `craft/parse-craft.mjs` and re-exported. The
  local copy and its `SECTION_HEADING` constant are gone. `index.js:29` imports
  `parseSections` from this module, so it keeps working untouched.
- `parseAddresses(text, map)` reads the caret. The pattern is
  `\b(python|java|go|typescript|rust)\s*#\s*(\d{1,2})(\^)?`; `example` is true when
  the third group is `^`. A plain address whose number runs into a word is skipped
  (`python#150` is not `python#15`); the caret is not a word character, so it ends
  the number. An example address is deduped as `python#15^`, a card address as
  `python#15`. The addresses are now `{language, number, example}`.
- `selectCards` gains an `examples` array. For every caret address it looks the
  section up, and for each example in that section it pushes
  `{address, rule, title, ordinal, floor, source, tag, code, ruleText}` — `ruleText`
  is the text of the bullet the rule id names. A caret address whose section is not
  in the shipped file is reported in `missing` as `python#15^`. The selection
  carries `examples`, and `details` **is** the selection (`index.js:412-431`), so
  the examples reach the message without a change to `index.js`.
- `renderCards` renders the examples after the cards and before the "Not in the
  shipped file" notice: the address and the rule id, the rule's text, the version
  floor, the source, and the code in a fenced block. The closing frame tag is
  escaped in the code, as it is in a card body.

**An example is not a card.** The card budget (`maxSections: 5`, `maxChars: 6000`)
is card-wide, so an example never spends it: the cards of a turn that asks for
`python#15^` are the cards of a turn that asks for `python#15`, and the example
rides beside them.

### `craft/craft-map.json`

A new top-level `examples` key between `limits` and `languages`, grouped per
language:

```json
"examples": {
  "python": [
    { "file": "skills/swarm-engineering/languages/python.md",
      "section": 15, "rule": "python#15#3", "language": "python",
      "floor": "3.9", "source": "https://peps.python.org/pep-0257/" }
  ]
}
```

### `skills/swarm-engineering/languages/python.md`

§15 carries the seed. Nothing else in the file changed: a blank line, the meta
line, the fence, the nine code lines, the closing fence, then bullet 4. The block
plus the blank line before it is exactly removable, which is how the red run below
restores the file byte for byte.

### `test/method.test.mjs`

The parsers learn fences, as the design records ("the craft files' markdown
parsers must become fence-aware"): a new `fenced(lines)` helper (the toggle rule)
before `blocks`; `blocks`, `bullets` and `pieces` skip the lines inside a fence.
The section-order pin and the nineteen-section shape are untouched.

### `test/craft-examples.test.mjs` (new gate, 78 checks)

The gate. Per declaration: the file is a shipped craft file, the file exists, the
example is in it, the example is in it **byte-identically**, the declaration and
the meta line agree on language, rule, floor and source, the example sits in the
named section, the fence carries the language tag, the rule id resolves to a real
non-empty bullet in that same section, the code carries no forbidden shape (no
`- `, no `* `, no `## ` line) and no placeholder token, the floor is a version, the
source is an https URL, the line cap and the character cap hold. Per file: at most
six examples, at most 1800 characters of examples, the examples sit in different
sections and name different rules (one example per rule family), no undeclared
block, no malformed meta line. Over the corpus: every example is declared, every
declaration has an example, the corpus carries at least one worked example.

A check that reads the example reports its own failure, so one broken example does
not bury the reason it is broken under a dozen crashes.

### `test/craft-inject.test.mjs`

Six new checks: the caret address is read as an example address, a plain address
is not, `python#15^` delivers the example (code, the rule's text, floor `3.9`, the
https source), the example spends neither the section budget nor the character
budget, the card carries the rules and not the example while the message carries
both, and a wiring check that a turn asking for `python#15^` earns the example and
its version floor.

### `test/run.mjs` — a deviation, reported

The design's owned-list for G7 does not name `test/run.mjs`, but the runner's
suites are an explicit array, so a new gate file is not discovered. I added one
line — `'craft-examples.test.mjs'` after `'craft-truth.test.mjs'` — because a gate
nobody runs is not a gate, and the design's acceptance ("the suite is green with a
higher check count", "craft-examples fails when ...") is only provable inside the
runner. The consequence was one stale number in `README.md:469`; the Lead took it,
and accepted this deviation (§6.1 and §6.2).

---

## 2. The numbers, and the four red runs

**Before:** 14 suites, 910 checks.
**After:** 15 suites, **994 checks** executed.

Per suite: render-prompt 92, method 172, swarm-tools 107, swarm-graph 99, gating
110, verbatim 61, skill-stamp 104, encoding 5, capability-probe 22,
client-registration 10, craft-inject 31, craft-truth 22, **craft-examples 78**,
task-graph-cli 44, task-graph-build 37.

**The suite is green: `ALL SUITES PASSED (15 suites, 994 checks)`, exit 0.**

Registering the new gate made the README's suite count stale — `README.md:469`
stated `14 suites` — and the Lead took that consequence (the count now reads 15,
and the suite enumeration at `README.md:492` names `craft-examples.test.mjs`).
Every check in every suite passes, including the craft-truth gate (the rules are
untouched) and the nineteen-section pin.

### The four red runs

Each damage was applied by writing the saved bytes over the file, the gate was run,
and the file was restored by writing the saved bytes back. Both files were
verified restored by SHA-256 (`craft restored byte for byte: True`,
`map restored byte for byte: True`), and the gate was run again afterwards:
`SUITE CHECKS: 78`, exit 0. No git command was used to restore anything.

| # | what was broken | the failing check | the output line |
| --- | --- | --- | --- |
| 1 | the rule id resolves to nothing — the meta line and the declaration both changed to `python#15#9`; §15 has four bullets | `the rule the example names exists in its section` | `FAIL  the rule the example names exists in its section: python#15#9` (exit 1, and this is the only failing check) |
| 2 | the example is removed from its file — the block deleted from `python.md` | `the example the declaration names is in the file` | `FAIL  the example the declaration names is in the file: python#15#3` (exit 1; the eleven dependent checks and `every declaration has an example` fail with it) |
| 3 | a block is left undeclared — a second, well-formed block added to `python.md` and not declared | `the file carries no undeclared block` | `FAIL  the file carries no undeclared block: skills/swarm-engineering/languages/python.md` (exit 1; `the file's examples sit in different sections` and `every example in the corpus is declared` fail with it) |
| 4 | a placeholder token appears — `# TODO: check the range` in the code | `the code carries no placeholder token` | `FAIL  the code carries no placeholder token: python#15#3` (exit 1, and this is the only failing check) |

Red 1 is the one the requirement names twice ("a rule id that resolves to no
rule"), so the damage breaks the binding and nothing else: the declaration and the
meta line still agree with each other, and the gate fails on the binding itself.

---

## 3. The seed

| | |
| --- | --- |
| file | `skills/swarm-engineering/languages/python.md` |
| section | 15, "Style, naming and docstrings" |
| rule id | `python#15#3` |
| ordinal | 3 — the third bullet of §15, in file order |
| floor | `3.9` |
| source | `https://peps.python.org/pep-0257/` |
| language tag | `python` |

The bullet it demonstrates is §15's third: *"A module docstring says what the
module is for. A function docstring says what the caller must know — the
contract, not the type, which the signature already carries."* The example is the
plugin's own realisation of that rule: a function whose docstring says what the
caller must know — the contract (`Return the port number in text`) and the failure
(`Raises ValueError if text is not a port number`) — and whose signature carries
the type.

The code:

```python
def parse_port(text: str) -> int:
    """Return the port number in `text`.

    Raises ValueError if `text` is not a port number.
    """
    port = int(text)
    if not 1 <= port <= 65535:
        raise ValueError(f"port out of range: {port}")
    return port
```

**Correctness, re-verified against the source (a periodic verification, not a
CI).** PEP 257 asks for a one-line summary that ends in a period, a blank line
between the summary and the rest of the docstring, the closing quotes on a line of
their own, and the imperative mood for a function ("Return", not "Returns"). The
example does all four. The floor `3.9` is safe: the code uses nothing newer than
annotations (3.0) and f-strings (3.6).

**What this lane could not do:** execute the code. This host has no Python
runtime — `python` resolves to the Microsoft Store stub
(`C:\Users\leroy\AppData\Local\Microsoft\WindowsApps\python.exe`, which answers
"Python was not found"), and the plugin ships zero dependencies and runs on Node.
So the example was verified by reading it against PEP 257 and against §15's bullets,
not by running it.

---

## 4. What I verified, and what I did not

**Verified, with the evidence:**

- The whole suite runs and passes: `ALL SUITES PASSED (15 suites, 994 checks)`,
  exit 0 (§2).
- **Asking for an example does not change the card's rendered size.** The cards
  of a turn that asks for `python#15^` are the cards of a turn that asks for
  `python#15` — the same addresses, the same bodies, the same characters — and
  the example is rendered outside the card, inside the frame, after it. It spends
  neither the section budget nor the character budget. The card stays the rule
  set and stays inside the 6000-character budget; the example arrives only when a
  lane asks for the `^` address.
- The gate is green on the shipped corpus: 78 checks, exit 0.
- The four damages each make the gate red, with the failing check named, and each
  file restored byte for byte (§2).
- `python#15^` delivers the example — the code, the rule's text, the floor `3.9`
  and the https source — and the card's section and character budgets are
  unchanged by the delivery (the cards of `python#15^` and of `python#15` are
  identical; the example spends neither budget). The wiring check shows a real turn
  earning the example and its version floor.
- The card carries the rules and not the example: §15's card body holds the four
  bullets, and the example block is absent from it.
- The nineteen-section shape is unchanged; the section-order pin in
  `test/method.test.mjs` passes; the craft-truth gate passes.
- No example enters a card's 6000-character budget: the example is removed from the
  section body before the card is sized, so a card is smaller than it was, never
  larger.
- The corpus is still free of a stale count of characters or rules: adding the
  seed added no count to any file. (The one stale count the round produced is the
  README's suite count — §6.)
- The seed's code was re-verified against PEP 257 by reading (§3).

**Not verified:**

- **That the example runs.** No Python on this host (§3). A lane with a Python
  runtime should run it once and say so here.
- **That the example is good practice beyond the docstring rule.** The gate checks
  the shape, the binding, the caps and the placeholders; whether the function is
  the clearest possible example of §15 is a judgement a human or a language lane
  should make.
- **The other four language files.** They carry no example and the gate checks
  them as empty (≤6 examples, no undeclared block, no malformed meta line). The
  mechanism works for them, but no example was landed in them.
- **The card rendering inside a live host turn.** The wiring check exercises the
  plugin's own injection path through `test/lib/cordis-model.mjs`, not a live
  DeepSeek Harness session.

---

## 5. What the five content lanes must know

The format, exactly, and the gate will hold every lane to it:

1. **The meta line, immediately before the fence**, one space between the fields,
   one space after `<!--` and before `-->`:

   ```
   <!-- example: python#15#3 floor:3.9 source:https://peps.python.org/pep-0257/ -->
   ```

   The id is `<language>#<section>#<ordinal>`; the ordinal is the 1-based index of
   the demonstrated bullet among that section's bullets, in file order. The id must
   resolve to a real, non-empty bullet in that same section.

2. **The fence's info string is exactly the language tag** — `python`, `java`,
   `go`, `typescript`, `rust`. Nothing else.

3. **The block carries code only** — no meta line, no URL, no commentary. A code
   line starting with `- `, with `* ` or with `## ` is forbidden, so a
   fence-unaware reader cannot misread the block.

4. **Every example is declared** in `craft/craft-map.json`, under the `examples`
   key, grouped per language, one declaration per example:

   ```json
   { "file": "skills/swarm-engineering/languages/python.md",
     "section": 15, "rule": "python#15#3", "language": "python",
     "floor": "3.9", "source": "https://peps.python.org/pep-0257/" }
   ```

   The file path is relative to the bundle root, as the `languages` entries are
   without their `./` prefix. The declaration and the meta line must agree on the
   language, the rule, the floor and the source.

5. **The caps:** at most **6 examples per language file**; at most **12 code
   lines** per example; at most **1200 characters** per example; at most **1800
   characters of examples per file** in total; **one example per rule family** (in
   this implementation: the examples of a file sit in different sections and name
   different rules). The corpus grows by at most 20% (design §3.6).

6. **No placeholder token** anywhere in an example: `TODO`, `FIXME`, `your_`,
   `foo`, `bar`.

7. **What a lane must not do:** put an example inside a card (the address form
   `<language>#<number>^` is the only way an example is delivered, and it spends
   neither the section nor the character budget); change the card budget; change
   the nineteen-section shape; write a fenced block that is not an example (the
   gate reads every fenced block in every craft file, and an undeclared one is a
   failure); edit another language file; or edit the four language files other
   than the one it owns.

8. **Where the example rides.** The rule id's ordinal is counted over the
   section's bullets only — an example block adds no bullet, and the section's
   bullets keep their numbers. Adding an example between two bullets does not
   renumber them.

---

## 6. What the Lead or another lane must act on

1. **Settled by the Lead: the README's suite count.** Registering the new gate
   made `README.md:469` stale (it stated 14 suites); the Lead took that
   consequence — the count now reads 15 and the suite enumeration at
   `README.md:492` names `craft-examples.test.mjs`. The suite is green on the
   Lead's side and on this lane's: 15 suites, 994 checks, exit 0.

2. **Accepted by the Lead: `test/run.mjs` is outside the design's G7 owned-list.**
   The registration line is the one deviation of this round; the Lead accepted it
   because a gate nobody runs is not a gate.

3. **Any lane with a Python runtime: run the seed once** and record it in this
   file (§3, §4). This host has no Python; the plugin runs on Node.

4. **The other four language files (java, go, typescript, rust): the mechanism is
   ready, the examples are not written.** The design's G7 round description names
   a comment example for §15 of each language file and a
   consumer-owned-interface example beside the dependency-direction rule — the
   latter waits for `practices.md`, which does not exist on disk (G2 has not
   landed). Those are content work in another lane's files, not this lane's.

5. **The periodic re-verification** (the requirement's "what the gate cannot
   prove"): the gate cannot prove an example is correct. Correctness is a lane
   re-verifying each example against its language's own documentation and
   recording it here. This lane has done it once, for the seed, in §3.
