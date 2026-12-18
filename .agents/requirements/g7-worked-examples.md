# G7 — The craft's worked-examples layer

The requirement set of record for the implementation round G7 of
`.agents/designs/plugin-global-design.md`. The user's pick: **option C**, the
worked-examples layer (m06724).

## G7-1 The corpus can carry a worked example

A worked example is a fenced code block inside a numbered section of a language
craft file, placed immediately after the bullet it demonstrates. The corpus
ships **zero** fenced code blocks today (design §3.6), so this is the first.

**check:** `skills/swarm-engineering/languages/*.md` contain example blocks in
the fixed format below, each bound to a rule in its own section.

## G7-2 The example is bound to a rule, and the binding is checked

Every example carries a rule id of the form `<language>#<section>#<ordinal>`,
where the ordinal is the 1-based index of the demonstrated bullet among the
section's bullets. The id must resolve to a real, non-empty bullet in that same
section.

**check:** the `craft-examples` gate fails when a rule id resolves to nothing
(proved by doing it, and the file restored).

## G7-3 The example is declared once, and nothing is undeclared

`craft/craft-map.json` carries the declarations, one per example, grouped per
language. Every declaration names the file, the section, the rule id, the
language tag, the version floor and the source URL.

**check:** the gate fails when an example is removed from its file and when a
block is left undeclared (each proved by doing it, and the file restored).

## G7-4 An example is delivered on request and never enters a card

The address space stays `<language>#<number>`; an example is addressed
`<language>#<number>^`. The card budget (`maxSections: 5`, `maxChars: 6000`) is
card-wide, so an example must never be part of a card — the card stays the rule
set and the example arrives when the lane asks for it.

**check:** `python#15^` delivers the example — its code, the rule's text, the
version floor and the source URL — and the card's section and character budgets
are unchanged by the delivery.

## G7-5 The example cannot be a placeholder, and it cannot run away

No example carries `TODO`, `FIXME`, `your_`, `foo` or `bar`. The caps: at most
six examples per language file, at most twelve code lines each, at most 1200
characters each, at most 1800 characters per file in total, one example per
rule family.

**check:** the gate fails when a placeholder token appears (proved by doing it),
and a count over the corpus reports every cap within its bound.

## G7-6 A declared source is alive, and it is cheap enough to fetch

**SUPERSEDED (2026-12-09).** The user asked for the links to be removed ("Remove
the links in the skills/swarm-engineering/languages/*.md"), so no example
declares a source any more and this requirement has nothing left to hold. See
`.agents/decisions/2026-12-09-the-examples-carry-no-url.md`. The text below is
the requirement as it stood when the round ran.

The `source` is the authority for the rule the example demonstrates, so it has
to be that authority and nothing else — and it has to be affordable to fetch.
Two rules follow, and both are checkable:

- **Alive.** A source that does not resolve is not an authority. Every declared
  source is fetched; a 404 is a defect, not a citation.
- **The smallest page that states the rule.** A whole specification chapter, a
  module index, or a dump of an API surface is not acceptable: the reader pays
  for the whole page to read one sentence of it. Where the publisher offers no
  smaller page for the rule — one page per package, per module or per
  specification is often the whole authority — the heavy page stays, and its
  size is reported rather than swapped for a page that is merely about the
  topic.

The user's ruling (m07542): a link like
`https://docs.oracle.com/javase/specs/jls/se17/html/jls-14.html` is "costly and
not security" — a heavy specification chapter, in a rule that no security
property depends on.

**check:** every declared source resolves; the fetched size of every declared
source is measured and the total is reported; every source over the budget is
named with its size and the reason it stays.

## The format (the interface every lane codes to)

**AMENDED (2026-12-09).** The meta line carries no source any more — the
user's instruction removed the links and the format followed. The exact form is
now:

```
<!-- example: python#15#3 floor:3.6 -->
```

The examples below are the format the round ran with; the one above is the
format the corpus carries now.

A meta line immediately before the fence, exactly:

```
<!-- example: python#15#3 floor:3.6 source:https://peps.python.org/pep-0257/ -->
```

then the fence, whose info string is exactly the language tag
(`` ```python ``, `` ```java ``, `` ```go ``, `` ```typescript ``, `` ```rust ``):

````
<!-- example: python#15#3 floor:3.6 source:https://peps.python.org/pep-0257/ -->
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
````

One space between the meta fields; one space after `<!--` and before `-->`.
The block carries code only — no meta, no URL, no commentary lines. A code line
starting with `- `, `* ` or `## ` inside a block is forbidden, so a
fence-unaware reader cannot misread the block.

The `floor` is the minimum version the code needs — not the version of the page
it was read from, and not a safe upper bound. The `source` is the authority for
the rule the example demonstrates, not merely a page about the topic, and it is
the smallest page that states that rule (G7-6).

The declaration mirrors the meta line:

```json
{ "file": "skills/swarm-engineering/languages/python.md",
  "section": 15, "rule": "python#15#3", "language": "python",
  "floor": "3.9", "source": "https://peps.python.org/pep-0257/" }
```

## Sources

- `.agents/designs/plugin-global-design.md` §3.6 (lines 371-420): the shape, the
  caps, the delivery address form, the gate and what the gate cannot prove.
- `.agents/designs/plugin-global-design.md` §4 G7 (lines 494-512): the round, the
  files it owns, its acceptance and its order (it follows G1 and G2, and touches
  the same language files as G1).
- The user's pick of option C, m06724, recorded in
  `.agents/reports/good-implementation-definitions.md` §7.1.

## Constraints

**This round's changes stay uncommitted — while the round is built.** The user asked for it (m06737: "Take C first, not committing please"). No lane may run `git add`, `git commit`, `git stash`, `git push`, `git checkout --` or `git restore`; every change stays in the working tree and the Lead decides about commits. A file damaged to prove a red check is restored by writing the exact bytes back, never with a git command.

**SUPERSEDED (m07687).** The user asked for the commit and the push once the round was done ("thanks, commit and push pls"), so the constraint above held while the round was built and no longer holds for the Lead's own commit. The rule that survives it: a lane still does not touch git; the Lead stages, commits and pushes, and the records say which commit carries what.

## Out of scope

- The dependency-direction (SOLID) example: it waits for `practices.md`, which
  does not exist on disk (G2 has not landed).
- Any new registered family, any new skill, any new numbered section: no pin of
  the design's §1.6 moves.
- The card budget: `maxSections` and `maxChars` are unchanged.

## What the gate cannot prove

That an example is **correct**. The plugin ships zero dependencies and runs on
Node, so Python, Java, Go and Rust cannot be executed here. Correctness is a
lane re-verifying the examples against each language's own documentation,
recorded in the lane report: a periodic verification, not a CI.
