# Decision — the worked examples carry no url

Date: 2026-12-09
Work item: `craft-no-url`
Status: decided by the coordinator on the user's instruction; the change is landed and verified. G7-6 (a declared source must resolve and must be the smallest page that states the rule) is superseded by this decision.

## The question

The user (2026-12-09): "Remove the links in the skills/swarm-engineering/languages/*.md".

The five craft language files carried exactly thirty links — one per worked example, in the meta line that opens each example's fence:

```
<!-- example: python#6#1 floor:3.11 source:https://docs.python.org/3/tutorial/errors.html -->
```

Nothing else in those files was a link: there is no prose markdown link anywhere in the corpus, the `[Symbol.dispose]()` in `typescript.md:108` is TypeScript code, and the `golang.org/x/exp/maps` and `pathlib` mentions are package paths with no scheme.

## The decision

1. **The meta line loses the source field.** It now names the rule and the floor and nothing else: `<!-- example: python#6#1 floor:3.11 -->`. The thirty rule ids and the thirty floors are byte-identical to what they were.
2. **The format is strict, not permissive.** `EXAMPLE_META` in `craft/parse-craft.mjs` has no source group, so a url put back into a meta line does not parse: the line becomes a malformed meta line and the gate reports it as one. The parser no longer carries a `source` field at all, so there is no dead path that could hold a url.
3. **The card renders no source.** `craft/inject.mjs` no longer pushes a `Source:` line beside the worked example it delivers; the example rides with the rule it demonstrates and the version floor the code needs.
4. **The declarations lose the key.** `craft/craft-map.json`'s thirty entries carry no `source`; the map was regenerated with `.agents/tools/regenerate-examples.mjs --write`, never hand-edited.
5. **The gate grows a check that can fail.** `test/craft-examples.test.mjs` now asserts, for every craft file — nine of them, not five — that the file carries no outbound url, and it asserts that the meta line is exactly the rule and the floor. The delivery suite asserts that the message carries no url.

## What it costs, stated plainly

- **The examples lose their pointer to an authority.** The source was the one thing that let a reader check the rule the example demonstrates. The rule id and the version floor remain; the place where the rule is documented does not. A lane that receives `python#12^` now sees the rule, the floor and the code, and no link.
- **G7-6 is superseded.** That requirement demanded that every declared source resolve and be the smallest page that states the rule, and a whole round (r11) was spent making thirty links live and small. With no sources declared, it is vacuous; it is marked superseded rather than deleted, so the record of what it once demanded stays.
- **The corpus grows no more.** The thirty urls carried 1 893 bytes of the G9 round's growth. The five files now stand at 70 701 bytes against the G7 cap of 72 403 — inside it by 1 702 bytes, where before this change they were 191 bytes over. The G9 escalation ("the cap has to move by about 1 691 before G2's SOLID example lands") is resolved by this change rather than by a decision about the cap: G2's example needs about 1 500 bytes and 1 702 are free. That leaves about 200 bytes of headroom, which is nothing.
- **Bringing the sources back costs three edits** — the parser's regex and its field, the card renderer, and the map's generator — plus the gate's own check. The route exists; it is simply closed.

## What this decision does not do

- It does not touch the worked examples themselves: the code, the descriptions G9 added, the rule ids, the floors and the caps are unchanged. It removes a pointer, not content.
- It does not touch the canonical repository (`D:\project\lazible-jcode`), whose craft skills never carried example meta lines and therefore never carried these urls.
- It does not change the address space (`<language>#<section>^`), the card budget, or the delivery path.
- It does not claim that the rules the examples demonstrate are true. The gate proved well-formedness and binding; it never proved correctness, and removing the sources removes one of the two ways a reader could have checked it.

## The evidence

- `grep -rn "https\?://" skills/swarm-engineering/` → nothing.
- `node test/craft-examples.test.mjs` → exit 0, `SUITE CHECKS: 610`, 0 FAIL; the fifth check reads `ok the example describes its api` for all thirty rule ids. (601 → 610 is the one new per-file check across nine craft files.)
- `node test/run.mjs` → `ALL SUITES PASSED (15 suites, 1527 checks)`, exit 0.
- The gate was proved falsifiable on a copy of the tree outside the repository: a url put back into one meta line turns seventeen checks red (including the new one) and exits 1; a url added to a file's prose turns exactly one red and exits 1; restoring the file returns the copy to 610 checks, 0 FAIL.
