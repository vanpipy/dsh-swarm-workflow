# R-33 report — the shipped prompt says it once, and says it shorter

Date: 2026-12-15
Requirement of record: `.agents/requirements/prompt-compression-round.md`

## What was wrong

Two failures, both measured before anything was edited.

**The suite was red on its own budget.** `test/prompt-dedup.test.mjs` holds the
shipped prompt to a byte budget. The four files it tracked measured 87 819
bytes against a budget of 87 817, and the briefing measured 8 059 against a
budget of 8 057. Two bytes — and real: the prompt had grown and the budget had
not. R-27's fix (one home per rule, a pointer elsewhere) had made the
arrangement stable; it had not made the prompt shorter.

**The same evidence was stated many times.** The corpus measurements — 334
sessions, 1 953 sufficiency declarations, 774 tool calls after the last file
write, 43 % of 7 269 read-tool calls, 14 tool calls after the last mutation —
appeared three times in the overlay and three times in the method skill, and
the two files' copies were byte-identical. The measurements are evidence for a
rule, not the rule. A rule that says "a budget bounds deliberation" stands
without the arithmetic.

The port at `D:\project\lazible-jcode` had been compressed in an earlier round
with no rule lost. The plugin's own surface had had no such round.

## What the round did

Four lanes, one file each. The overlay lane owned `prompt-overlay.md`, the
brief lane owned `swarm-prompt.md`, the skill lane owned
`skills/swarm-engineering/swarm-engineering.md`, and the craft lane owned the
four craft files. The mirror regions were owned by nobody: a lane could
compress the prose around them, never the mirrored sentences themselves.

What a lane could cut: padding in a sentence that keeps its rule; a
restatement of a rule in the same file; a corpus measurement its file already
states once; a pointer longer than the rule it replaces.

What a lane could not cut: a rule, a marker the suite's table owns, a literal a
suite asserts, a heading, the eight frozen mirror sentences, the nine frozen
craft sentences.

## The measurement

Sizes are `git cat-file -s HEAD:<path>` on the left and the file's length on
the right, both raw bytes, LF only.

| file | HEAD | now | delta | % |
| --- | --- | --- | --- | --- |
| `prompt-overlay.md` | 33 948 | 29 323 | −4 625 | −13.6 % |
| `swarm-prompt.md` | 8 142 | 7 377 | −765 | −9.4 % |
| `skills/swarm-engineering/swarm-engineering.md` | 37 863 | 34 490 | −3 373 | −8.9 % |
| `skills/swarm-engineering/developer.md` | 7 920 | 7 264 | −656 | −8.3 % |
| `skills/swarm-engineering/reviewer.md` | 5 858 | 5 376 | −482 | −8.2 % |
| `skills/swarm-engineering/tester.md` | 7 012 | 6 419 | −593 | −8.5 % |
| `skills/swarm-engineering/shared.md` | 15 054 | 13 787 | −1 267 | −8.4 % |
| **the four the suite tracked** | **87 873** | **78 454** | **−9 419** | **−10.7 %** |
| **all seven shipped files** | **115 797** | **104 036** | **−11 761** | **−10.2 %** |

The byte budget now covers all seven files, not only the four the suite
tracked: `SIZE_BUDGET` = {overlay 29 323, brief 7 377, skill 34 490, developer
7 264, reviewer 5 376, tester 6 419, shared 13 787}, `TOTAL_BUDGET` = 78 454,
`TOTAL_BEFORE` = 87 873. The total is held below the size the round started
at, so the next round is measured against this one.

## What the evidence says

**The evidence is stated once.** `334 sessions`, `774 tool calls`, `78 %` and
`77 %` each appear once in the overlay and once in the method skill, and
nowhere else. The triplicated `43 % of 7 269`, `14 tool calls` and `1 953` are
gone from the prose, except the two numbers the suite's own registry names.

**The mirror is intact.** All eight frozen mirror sentences are byte-identical
between `prompt-overlay.md` §2.2 and `skills/swarm-engineering/swarm-engineering.md`
§2.3. `node .agents/mirror-frozen-check.mjs` reports all eight as BOTH-EXACT.

**No rule is lost.** `node .agents/check-must-keep.mjs` reports every pinned
literal named in its must-keep list: 20 in the overlay, 4 in the briefing, 17
in the skill, 7 in the developer's craft, 1 in the reviewer's, 3 in the shared
core, 0 unnamed. The suite's own registry resolves every rule by id and by
text: `node .agents/check-anchors.mjs .` reports ALL 31 ANCHORS RESOLVE.

**The suite is green.** `node test/run.mjs` → 31 test suites, 2 339 checks
executed, ALL SUITES PASSED, exit 0. Every compiler arm ran: python (the
host's own interpreter), java (OpenJDK 17), go (the machine's toolchain),
typescript 5.9.3 (the plugin's own copy), host (the installed asar).

## Two defects this round found in the tree

**The craft lane's rewording moved the style tool's anchors.** The craft lane
reworded twelve bullets in `shared.md` §3 and removed three. The style tool's
rule table pins five rules by ordinal (`shared#3#63`…`#67`), and the removal
shifted every ordinal after it: the tool resolved the wrong rule text, and
`test/style-check.test.mjs` and `test/style-report.test.mjs` went red with
"the rule it cites does not say what it says".

The fix was not to put the words back. The five anchored rules are still in
`shared.md` §3 — they moved, and their text did not change. The anchors were
renumbered in one pass (`shared#3#63`→`60`, `#64`→`61`, `#65`→`62`, `#66`→`63`,
`#67`→`64`) across the three files that carry those ids: `tools/code-style/rules.mjs`,
`tools/code-style/semantic.mjs` and `test/style-check.test.mjs`. 25 insertions,
25 deletions, id rewrites only. `node .agents/check-anchors.mjs .` then reported
ALL 31 ANCHORS RESOLVE, and both suites went green (295 and 23 checks).

**The overlay's roles table carried another round's edit.** `prompt-overlay.md`
carries a `| Reviewer | Assess the change; record the verdicts in `swarm_review` |`
row from the in-flight review-queue round (99 bytes). It survived the
compression untouched — it is a row the round did not own — and it is reported
here so that the number above is read correctly: the overlay's own compression
is 4 625 bytes less than the diff shows, by that row's length.

## The goal rule

`swarm-prompt.md` reads: "**Close the goal.** Whether to open one is the
agent's decision, not the prompt's. An open goal keeps this session working
across the host's continuation rounds: close it with `update_goal` when its
objective is met, and name the condition when it is blocked. Never report the
work finished with a goal open."

The prompt does not open a goal for the agent. It states what an open goal
costs and what closes it, and leaves the decision to open one where the
decision belongs. The only other mention of the goal tools is the
coordination-call list in `prompt-overlay.md` §2.2.2, which names `create_goal`,
`get_goal` and `update_goal` as calls that do not consume the read budget.

## What this round does not cover

- The language craft files under `skills/swarm-engineering/languages/`. Their
  worked examples are bound byte for byte to `craft/craft-map.json`, and
  `test/craft-examples.test.mjs` reads them out of the map and compares them
  to the files. The prose around those examples is compressible; that is a
  separate round.
- The plugin's code, its client, and the settings surface. The review-queue
  round has them.
- The port at `D:\project\lazible-jcode`. It is a separate repository with its
  own contract, and it was compressed in its own round.

## The tree

Uncommitted, and deliberately so. The tree carries an in-flight review-queue
round (README.md, client.js, index.js, package.json, package-lock.json,
`test/client-registration.test.mjs`, `test/fixtures/health-baseline.json`,
`test/gating.test.mjs`, `test/run.mjs`, `test/swarm-tools.test.mjs`,
`tools/review/`) that this round must not touch and must not commit with.

This round's files: the seven shipped prompt files, `test/prompt-dedup.test.mjs`
(the budgets), `tools/code-style/rules.mjs`, `tools/code-style/semantic.mjs`
and `test/style-check.test.mjs` (the renumbered anchors), this report, the
requirement of record, and the probes under `.agents/`.

All thirteen touched files carry LF only (CR = 0), including the ones
`.gitattributes` marks `-text`. `core.autocrlf = true` comes from the global
`C:/Program Files/Git/etc/gitconfig`; git warns that LF will be replaced by
CRLF for the three style-tool files, which are not in `.gitattributes`. The
content is unaffected — only the checkout form would change.
